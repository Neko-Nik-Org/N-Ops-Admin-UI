/*
 * Copyright (C) 2026 Neko Nik <nikhil@nekonik.com>
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3
 * as published by the Free Software Foundation.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * version 3 along with this program. If not, see
 * <https://www.gnu.org/licenses/>.
 */

/** Server policy helpers: presets, counts, and what a role ends up with under a policy. */

import { POLICY_MODULES, POLICY_PRESETS, type PolicyModule, type PresetKey } from '@/constants/serverPolicy'
import type { Command } from '@/types/command'
import type { ActionState, PolicyRoleProfile, ServerPolicySettings } from '@/types/serverPolicy'

/** Module actions for a preset: view actions allowed, change actions as the preset says. */
export const presetActions = (key: PresetKey): Record<string, ActionState> => {
  const changes = POLICY_PRESETS.find((p) => p.key === key)!.changes
  return Object.fromEntries(
    POLICY_MODULES.flatMap((m) => m.actions.map((a) => [`${m.key}.${a.key}`, a.view ? 'allowed' : changes] as const)),
  )
}

/** Applies a preset; keeps the ticked commands, but "Full" drops every command approval. */
export const applyPreset = (s: ServerPolicySettings, key: PresetKey): ServerPolicySettings => {
  const p = POLICY_PRESETS.find((x) => x.key === key)!
  const commands =
    key === 'full' ? Object.fromEntries(Object.entries(s.commands).map(([id, r]) => [id, { ...r, approval: false }])) : s.commands
  return {
    ...s,
    actions: presetActions(key),
    commandMode: p.commandMode,
    ssh: p.ssh,
    sshApproval: p.sshApproval,
    metrics: true,
    commands,
  }
}

/** The preset the settings match exactly, or null for a custom mix. */
export const currentPreset = (s: ServerPolicySettings): PresetKey | null => {
  for (const p of POLICY_PRESETS) {
    const acts = presetActions(p.key)
    const sameActs = Object.keys(acts).every((k) => (s.actions[k] ?? 'off') === acts[k])
    const sameSsh = s.ssh === p.ssh && (!s.ssh || s.sshApproval === p.sshApproval)
    const cmdApprovals = Object.values(s.commands).some((r) => r.allow && r.approval)
    if (sameActs && sameSsh && s.metrics && s.commandMode === p.commandMode && !(p.key === 'full' && cmdApprovals)) return p.key
  }
  return null
}

export const presetName = (key: PresetKey | null) => POLICY_PRESETS.find((p) => p.key === key)?.name ?? 'Custom'

/** State of one action; unknown keys are off. */
export const actionState = (s: ServerPolicySettings, m: PolicyModule, actionKey: string): ActionState =>
  s.actions[`${m.key}.${actionKey}`] ?? 'off'

/** How many actions are allowed / need approval / are off, in one module or all of them. */
export const countActions = (s: ServerPolicySettings, modules: readonly PolicyModule[] = POLICY_MODULES) => {
  const counts = { allowed: 0, approval: 0, off: 0 }
  for (const m of modules) for (const a of m.actions) counts[actionState(s, m, a.key)]++
  return counts
}

/** Whether a library command may run under the policy. */
export const commandAllowed = (s: ServerPolicySettings, c: Command) =>
  !c.archived && (s.commandMode === 'all' || (s.commandMode === 'selected' && !!s.commands[c.commandId]?.allow))

/** Whether an allowed command needs approval first. */
export const commandNeedsApproval = (s: ServerPolicySettings, c: Command) =>
  commandAllowed(s, c) && !!s.commands[c.commandId]?.approval

/** One line of "Preview as a role". */
export interface PreviewLine {
  name: string
  can?: string
  approval?: string
  none?: string
}

const lower = (t: string) => t.charAt(0).toLowerCase() + t.slice(1)

/** What someone with `role` gets on the policy's servers, area by area. */
export const rolePreview = (
  s: ServerPolicySettings,
  role: PolicyRoleProfile,
  commands: readonly Command[],
  policyTagId: number,
  tagName: (id: number) => string,
): PreviewLine[] => {
  if (role.tagIds.length && !role.tagIds.includes(policyTagId))
    return [
      {
        name: 'Every module',
        none: `No access. ${role.name} only covers ${role.tagIds.map(tagName).join(', ')}, and this policy is on ${tagName(policyTagId)}.`,
      },
    ]
  const level = (k: string) => role.levels[k] ?? 'none'
  const lines: PreviewLine[] = []
  const active = commands.filter((c) => !c.archived)
  const ok = active.filter((c) => commandAllowed(s, c))
  const appr = ok.filter((c) => commandNeedsApproval(s, c))
  if (level('commands') === 'none') lines.push({ name: 'Commands', none: 'No access for this role' })
  else if (s.commandMode === 'block') lines.push({ name: 'Commands', none: 'Blocked by this policy' })
  else if (!ok.length) lines.push({ name: 'Commands', none: 'No commands ticked' })
  else
    lines.push({
      name: 'Commands',
      can: ok.length > appr.length ? `${ok.length - appr.length} commands` : undefined,
      approval: appr.length ? `${appr.length} commands` : undefined,
    })

  const session = `a session as ${role.linuxUsers.join(' or ')}`
  if (level('ssh') === 'none') lines.push({ name: 'SSH', none: 'No access for this role' })
  else if (!s.ssh) lines.push({ name: 'SSH', none: 'Off in this policy' })
  else lines.push(s.sshApproval ? { name: 'SSH', approval: session } : { name: 'SSH', can: session })

  if (!s.metrics) lines.push({ name: 'Metrics', none: 'Off in this policy' })
  else if (level('metrics') === 'none') lines.push({ name: 'Metrics', none: 'No access for this role' })
  else lines.push({ name: 'Metrics', can: 'All metrics' })

  for (const m of POLICY_MODULES) {
    const lvl = level(m.key)
    const can: string[] = []
    const needs: string[] = []
    for (const a of m.actions) {
      const st = actionState(s, m, a.key)
      if (st === 'off' || !(a.view ? lvl !== 'none' : lvl === 'manage')) continue
      let label = lower(a.label)
      if (m.key === 'containers' && (a.key === 'exec' || a.key === 'copy') && (level('ssh') === 'none' || !s.ssh))
        label += ' (not privileged ones)'
      ;(st === 'allowed' ? can : needs).push(label)
    }
    const line: PreviewLine = { name: m.name }
    if (!can.length && !needs.length) line.none = lvl === 'none' ? 'No access for this role' : 'Nothing allowed'
    else if (m.key === 'files' && !role.linuxUsers.includes(s.fileUser))
      line.none = `Blocked: file actions run as ${s.fileUser || '(not set)'}, which this role can't use`
    else if (m.key === 'logs') {
      const t = `Read, tail and search in journald and ${s.logPaths.join(', ') || 'nothing else'}`
      if (can.length) line.can = t
      else line.approval = t
    } else {
      if (can.length) line.can = can.join(', ')
      if (needs.length) line.approval = needs.join(', ')
    }
    lines.push(line)
  }
  return lines
}

/** Why `path` can't be added to an allowed-folder list, or '' when it can. Returns the cleaned path too. */
export const checkAllowedPath = (raw: string, existing: readonly string[], example: string) => {
  const path = raw.trim().replace(/\/+$/, '')
  if (!/^\/[A-Za-z0-9._/-]+$/.test(path) || path.includes('..'))
    return { path, error: `Use an absolute path like ${example} (letters, numbers, . _ - /, no ..).` }
  if (existing.includes(path)) return { path, error: `${path} is already allowed.` }
  return { path, error: '' }
}
