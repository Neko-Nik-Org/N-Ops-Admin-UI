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

/** Server policy helpers: presets, counts and the checks a policy passes before it's saved. */

import { POLICY_MODULES, POLICY_PRESETS, type PolicyModule, type PresetKey } from '@/constants/serverPolicy'
import type { Command } from '@/types/command'
import type { ActionState, ServerPolicyModules, ServerPolicySettings, ServerPolicySummary } from '@/types/serverPolicy'

/** Module actions for a preset: view actions allowed, change actions as the preset says. */
export const presetActions = (key: PresetKey): Record<string, ActionState> => {
  const changes = POLICY_PRESETS.find((p) => p.key === key)!.changes
  return Object.fromEntries(
    POLICY_MODULES.flatMap((m) => m.actions.map((a) => [`${m.key}.${a.key}`, a.view ? 'allowed' : changes] as const)),
  )
}

/**
 * Applies a preset. With `commands` (a new policy) it also sets the command mode, keeping the
 * ticked commands but dropping every command approval for "Full"; without, commands are untouched.
 */
export const applyPreset = <T extends ServerPolicyModules & Partial<ServerPolicySettings>>(
  s: T,
  key: PresetKey,
  { commands = true }: { commands?: boolean } = {},
): T => {
  const p = POLICY_PRESETS.find((x) => x.key === key)!
  const modules = { ...s, actions: presetActions(key), ssh: p.ssh, sshApproval: p.sshApproval, metrics: true }
  if (!commands || !s.commands) return modules
  return {
    ...modules,
    commandMode: p.commandMode,
    commands:
      key === 'full'
        ? Object.fromEntries(Object.entries(s.commands).map(([id, r]) => [id, { ...r, approval: false }]))
        : s.commands,
  }
}

/** The preset the settings match exactly, or null for a custom mix. Without `commandMode`, commands aren't compared. */
export const currentPreset = (s: ServerPolicyModules & Partial<ServerPolicySettings>): PresetKey | null => {
  for (const p of POLICY_PRESETS) {
    const acts = presetActions(p.key)
    const sameActs = Object.keys(acts).every((k) => (s.actions[k] ?? 'off') === acts[k])
    const sameSsh = s.ssh === p.ssh && (!s.ssh || s.sshApproval === p.sshApproval)
    const cmdApprovals = Object.values(s.commands ?? {}).some((r) => r.allow && r.approval)
    const sameCommands = !s.commandMode || (s.commandMode === p.commandMode && !(p.key === 'full' && cmdApprovals))
    if (sameActs && sameSsh && s.metrics && sameCommands) return p.key
  }
  return null
}

export const presetName = (key: PresetKey | null) => POLICY_PRESETS.find((p) => p.key === key)?.name ?? 'Custom'

/** State of one action; unknown keys are off. */
export const actionState = (s: Pick<ServerPolicyModules, 'actions'>, m: PolicyModule, actionKey: string): ActionState =>
  s.actions[`${m.key}.${actionKey}`] ?? 'off'

/** How many actions are allowed / need approval / are off, in one module or all of them. */
export const countActions = (s: Pick<ServerPolicyModules, 'actions'>, modules: readonly PolicyModule[] = POLICY_MODULES) => {
  const counts = { allowed: 0, approval: 0, off: 0 }
  for (const m of modules) for (const a of m.actions) counts[actionState(s, m, a.key)]++
  return counts
}

/** Whether a library command may run under the policy. */
export const commandAllowed = (s: Pick<ServerPolicySettings, 'commandMode' | 'commands'>, c: Command) =>
  s.commandMode === 'all' || (s.commandMode === 'selected' && !!s.commands[c.commandId]?.allow)

/** Whether an allowed command needs approval first. Only "Selected" keeps per-command rules, as in the API. */
export const commandNeedsApproval = (s: Pick<ServerPolicySettings, 'commandMode' | 'commands'>, c: Command) =>
  s.commandMode === 'selected' && commandAllowed(s, c) && !!s.commands[c.commandId]?.approval

/**
 * The per-command rules the API stores (`server_access_policy_commands`): the ticked commands under
 * "Selected", sorted by id; none otherwise, since the API drops them for the other modes.
 */
export const commandRules = (s: Pick<ServerPolicySettings, 'commandMode' | 'commands'>) =>
  s.commandMode !== 'selected'
    ? []
    : Object.entries(s.commands)
        .filter(([, r]) => r.allow)
        .map(([id, r]) => ({ commandId: Number(id), approval: r.approval }))
        .sort((a, b) => a.commandId - b.commandId)

type CommandSettings = Pick<ServerPolicySettings, 'commandMode' | 'commands'>

/** Whether two command settings store the same in the API (mode and rules). */
export const sameCommands = (a: CommandSettings, b: CommandSettings) =>
  a.commandMode === b.commandMode && JSON.stringify(commandRules(a)) === JSON.stringify(commandRules(b))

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
/** Longest policy description. */
export const POLICY_DESCRIPTION_MAX_LENGTH = 1000

/** Why `raw` can't be a policy name, or '' when it can. `others` are the other policies. */
export const checkPolicyName = (
  raw: string,
  others: readonly Pick<ServerPolicySummary, 'policyId' | 'name'>[],
  selfId?: number,
) => {
  const name = raw.trim()
  if (!name) return 'Enter a name.'
  if (name.length > POLICY_NAME_MAX_LENGTH) return `Too long: ${POLICY_NAME_MAX_LENGTH} characters at most.`
  if (!/^[A-Za-z0-9][A-Za-z0-9 ._-]*$/.test(name))
    return 'Use letters, numbers, spaces and . _ - only, starting with a letter or number.'
  if (others.some((p) => p.policyId !== selfId && p.name.trim().toLowerCase() === name.toLowerCase()))
    return `A policy called "${name}" already exists.`
  return ''
}

/** Why `raw` can't be a policy description, or '' when it can. It's optional. */
export const checkPolicyDescription = (raw: string) =>
  raw.trim().length > POLICY_DESCRIPTION_MAX_LENGTH ? `Too long: ${POLICY_DESCRIPTION_MAX_LENGTH} characters at most.` : ''

/** A problem that blocks saving a policy, and the field it belongs to. */
export interface PolicyIssue {
  field: 'folders' | 'logPaths'
  message: string
}

/** Everything that blocks saving these settings; empty when they can be saved. */
export const policyIssues = (s: ServerPolicyModules): PolicyIssue[] => {
  const issues: PolicyIssue[] = []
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
