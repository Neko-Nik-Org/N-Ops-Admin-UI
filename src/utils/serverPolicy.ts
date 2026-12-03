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
import type { ActionState, PolicyRoleProfile, ServerPolicy, ServerPolicySettings } from '@/types/serverPolicy'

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

/** Longest allowed path, and most entries in one allowed list. */
export const ALLOWED_PATH_MAX_LENGTH = 4096
export const ALLOWED_PATHS_MAX = 50

/** Folders that are never allowed: kernel and device files, not real files. */
const BLOCKED_PATHS = ['/proc', '/sys', '/dev']
/** Folders allowed only after a warning: system config, keys and programs. */
const SENSITIVE_PATHS = ['/etc', '/root', '/boot', '/usr', '/bin', '/sbin', '/lib', '/lib64']

/** Whether `path` is `parent` or inside it. */
const within = (path: string, parent: string) => parent === '/' || path === parent || path.startsWith(`${parent}/`)

/** Result of checking a path before it's added to an allowed list. */
export interface AllowedPathCheck {
  /** The cleaned path: no repeated slashes, `.` segments or trailing slash. */
  path: string
  /** Blocks adding it; '' when it can be added. */
  error: string
  /** Needs a confirmation before adding; '' when none. */
  warning: string
  /** Entries already in the list that it covers, which it replaces. */
  replaces: string[]
}

/** Checks `raw` before it's added to `existing` (an allowed-folder or log-path list). */
export const checkAllowedPath = (raw: string, existing: readonly string[], example: string): AllowedPathCheck => {
  const res = (path: string, error = '', warning = '', replaces: string[] = []) => ({ path, error, warning, replaces })
  const input = raw.trim()
  if (!input) return res('', 'Enter a path.')
  if (!input.startsWith('/')) return res(input, `Use an absolute path starting with /, like ${example}.`)
  const bad = /[^A-Za-z0-9._/-]/.exec(input)
  if (bad) return res(input, `"${bad[0] === ' ' ? 'space' : bad[0]}" isn't allowed. Use letters, numbers and . _ - / only.`)
  const segs = input.split('/').filter((seg) => seg && seg !== '.')
  if (segs.includes('..')) return res(input, `".." is blocked, so a path can't climb out of where it points.`)
  const path = `/${segs.join('/')}`
  if (path === '/') return res(path, `The whole disk can't be allowed. Pick a folder, like ${example}.`)
  if (path.length > ALLOWED_PATH_MAX_LENGTH) return res(path, `Too long: ${ALLOWED_PATH_MAX_LENGTH} characters at most.`)
  if (segs.some((seg) => seg.length > 255)) return res(path, 'A folder name in it is longer than 255 characters.')
  const blocked = BLOCKED_PATHS.find((b) => within(path, b))
  if (blocked) return res(path, `${blocked} holds kernel and device files, not real files, so it can't be allowed.`)
  if (existing.includes(path)) return res(path, `${path} is already allowed.`)
  const parent = existing.find((e) => within(path, e))
  if (parent) return res(path, `Already covered: ${parent} is allowed, and that includes ${path}.`)
  if (existing.length >= ALLOWED_PATHS_MAX)
    return res(path, `At most ${ALLOWED_PATHS_MAX} entries. Allow a parent folder instead.`)
  // every sensitive folder sits at the top level, and "/" itself is refused above, so only "inside" can happen
  const sensitive = SENSITIVE_PATHS.find((p) => within(path, p))
  const warning = sensitive
    ? `${path === sensitive ? sensitive : `${path} is inside ${sensitive}, which`} holds system config, keys or programs. Anyone allowed here could read or change them.`
    : ''
  return res(
    path,
    '',
    warning,
    existing.filter((e) => within(e, path)),
  )
}

/** Longest policy name. */
export const POLICY_NAME_MAX_LENGTH = 64

/** Why `raw` can't be a policy name, or '' when it can. `others` are the other policies. */
export const checkPolicyName = (raw: string, others: readonly Pick<ServerPolicy, 'policyId' | 'name'>[], selfId?: number) => {
  const name = raw.trim()
  if (!name) return 'Enter a name.'
  if (name.length > POLICY_NAME_MAX_LENGTH) return `Too long: ${POLICY_NAME_MAX_LENGTH} characters at most.`
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/.test(name))
    return 'Use letters, numbers, spaces and . _ - only, starting with a letter or number.'
  if (others.some((p) => p.policyId !== selfId && p.name.trim().toLowerCase() === name.toLowerCase()))
    return `A policy called "${name}" already exists.`
  return ''
}

/** Why `raw` can't be the OS user file actions run as, or '' when it can (Linux user name rules). */
export const checkFileUser = (raw: string) => {
  const user = raw.trim()
  if (!user) return 'Set the OS user file actions run as.'
  if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(user))
    return 'Use a Linux user name: lowercase letters, numbers, _ and -, starting with a letter or _ (up to 32).'
  return ''
}

/** A caution about the OS user file actions run as (allowed, but risky), or ''. */
export const fileUserWarning = (raw: string) =>
  raw.trim() === 'root'
    ? 'File actions will run as root: they can read and change every file in the allowed folders, keys included. Prefer a service user.'
    : ''

/** A problem that blocks saving a policy, and the field it belongs to. */
export interface PolicyIssue {
  field: 'fileUser' | 'folders' | 'logPaths'
  message: string
}

/** Everything that blocks saving these settings; empty when they can be saved. */
export const policyIssues = (s: ServerPolicySettings): PolicyIssue[] => {
  const issues: PolicyIssue[] = []
  const userError = checkFileUser(s.fileUser)
  if (userError) issues.push({ field: 'fileUser', message: userError })
  const files = POLICY_MODULES.find((m) => m.key === 'files')
  const filesOn = !!files && files.actions.some((a) => actionState(s, files, a.key) !== 'off')
  if (filesOn && !s.folders.length)
    issues.push({ field: 'folders', message: 'Add at least one allowed folder, or turn every Files action off.' })
  const badFolder = s.folders.find((f) => checkAllowedPath(f, [], '/opt/app').error)
  if (badFolder) issues.push({ field: 'folders', message: `"${badFolder}" isn't a valid allowed folder.` })
  const badLog = s.logPaths.find((f) => checkAllowedPath(f, [], '/var/log').error)
  if (badLog) issues.push({ field: 'logPaths', message: `"${badLog}" isn't a valid log path.` })
  return issues
}
