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

/**
 * Server access policies (`/policy/server-access/*`). Viewing needs `policy:sa:view`; creating,
 * editing and deleting also need `policy:sa:create`, `:edit` and `:delete`.
 *
 * A policy's settings are saved one part at a time (its name and description, its commands, SSH,
 * metrics and each module), so saving sends only the parts that changed. Per-command rules are kept
 * only under "Selected": the API drops them for the other command modes.
 */

import { apiClient } from '@/api/client'
import { fetchAllPages, PAGE_SIZE } from '@/api/paging'
import { POLICY_MODULES } from '@/constants/serverPolicy'
import type {
  ActionState,
  CommandMode,
  PolicyCommandRule,
  ServerPolicy,
  ServerPolicyInfo,
  ServerPolicyInput,
  ServerPolicyModules,
  ServerPolicySettings,
  ServerPolicySummary,
} from '@/types/serverPolicy'
import { ApiError, errorCode, errorStatus } from '@/utils/apiError'
import { checkPolicyDescription, checkPolicyName, commandRules, policyIssues, sameCommands } from '@/utils/serverPolicy'

const BASE = '/policy/server-access'

type ApiMode = 'ALLOWED' | 'DENIED' | 'NEEDS_APPROVAL'
/** The API's `CommandExecutionMode`. Reading also takes the older AllowAll… spelling. */
type ApiCommandMode = 'ALLOW_ALL' | 'BLOCK_ALL' | 'SELECTIVE'
type Json = Record<string, unknown>

/** A policy as the list returns it (`PartialPolicyInfo`). */
interface RawSummary {
  policy_id: number
  policy_name: string
  policy_description: string | null
  created_at: string
  updated_at: string
}

/** A whole policy (`MainPolicyInfo`): each module is a JSON object. */
interface RawPolicy extends RawSummary {
  command_execution_policy_mode: ApiCommandMode
  interactive_shell_policy: Json | null
  server_metrics_policy: Json | null
  file_system_access_policy: Json | null
  server_logs_access_policy: Json | null
  server_process_management_policy: Json | null
  system_service_management_policy: Json | null
  cron_job_management_policy: Json | null
  firewall_management_policy: Json | null
  ssh_key_management_policy: Json | null
  container_management_policy: Json | null
}

/** One row of `server_access_policy_commands`. */
interface RawAssociation {
  server_access_policy_id: number
  command_id: number
  requires_approval: boolean
}

const FROM_MODE: Record<ApiMode, ActionState> = { ALLOWED: 'allowed', DENIED: 'off', NEEDS_APPROVAL: 'approval' }
const TO_MODE: Record<ActionState, ApiMode> = { allowed: 'ALLOWED', off: 'DENIED', approval: 'NEEDS_APPROVAL' }
const FROM_COMMAND_MODE: Record<string, CommandMode> = {
  AllowAll: 'all',
  BlockAll: 'block',
  Selective: 'selected',
  ALLOW_ALL: 'all',
  BLOCK_ALL: 'block',
  SELECTIVE: 'selected',
}
const TO_COMMAND_MODE: Record<CommandMode, ApiCommandMode> = { all: 'ALLOW_ALL', block: 'BLOCK_ALL', selected: 'SELECTIVE' }

/** An unknown or missing value reads as off, so a policy never shows more access than it gives. */
const modeOf = (v: unknown): ActionState => FROM_MODE[v as ApiMode] ?? 'off'
const pathsOf = (v: unknown): string[] => (Array.isArray(v) ? v.filter((p): p is string => typeof p === 'string') : [])
const objectOf = (v: unknown): Json => (v && typeof v === 'object' ? (v as Json) : {})

const toSummary = (p: RawSummary): ServerPolicySummary => ({
  policyId: p.policy_id,
  name: p.policy_name,
  description: p.policy_description ?? '',
  createdAt: p.created_at,
  updatedAt: p.updated_at,
})

const toPolicy = (p: RawPolicy): ServerPolicy => {
  const raw = p as unknown as Record<string, unknown>
  const actions: Record<string, ActionState> = {}
  for (const m of POLICY_MODULES) {
    const values = objectOf(raw[m.field])
    for (const a of m.actions) actions[`${m.key}.${a.key}`] = modeOf(values[a.key])
  }
  const shell = modeOf(objectOf(p.interactive_shell_policy).interactive_shell_access)
  return {
    ...toSummary(p),
    commandMode: FROM_COMMAND_MODE[p.command_execution_policy_mode] ?? 'block',
    actions,
    ssh: shell !== 'off',
    sshApproval: shell === 'approval',
    metrics: objectOf(p.server_metrics_policy).allow_metrics_collection === true,
    folders: pathsOf(objectOf(p.file_system_access_policy).allowed_folder_paths),
    logPaths: pathsOf(objectOf(p.server_logs_access_policy).allowed_folder_paths),
  }
}

/** Each part of the settings as the API stores it, keyed by its update endpoint's slug. */
const partsOf = (s: ServerPolicyModules): Record<string, { field: string; body: Json }> => {
  const parts: Record<string, { field: string; body: Json }> = {
    'interactive-shell': {
      field: 'interactive_shell_policy',
      body: { interactive_shell_access: TO_MODE[!s.ssh ? 'off' : s.sshApproval ? 'approval' : 'allowed'] },
    },
    'server-metrics': { field: 'server_metrics_policy', body: { allow_metrics_collection: s.metrics } },
  }
  for (const m of POLICY_MODULES) {
    const body: Json = Object.fromEntries(m.actions.map((a) => [a.key, TO_MODE[s.actions[`${m.key}.${a.key}`] ?? 'off']]))
    if (m.key === 'files') body.allowed_folder_paths = s.folders
    if (m.key === 'logs') body.allowed_folder_paths = s.logPaths
    parts[m.slug] = { field: m.field, body }
  }
  return parts
}

/** The command mode and rules as create and `PUT /update/associations` take them (`UpdatePolicyCADto`). */
const commandsBody = (s: Pick<ServerPolicySettings, 'commandMode' | 'commands'>) => ({
  command_execution_policy_mode: TO_COMMAND_MODE[s.commandMode],
  // the API reads the policy id from the URL (or the new row), but each item still needs the field
  command_template_associations: commandRules(s).map((r) => ({
    server_access_policy_id: 0,
    command_id: r.commandId,
    requires_approval: r.approval,
  })),
})

type Action = 'view' | 'create' | 'edit' | 'delete'

/** Words a 403 and the API's bare errors for people. */
const explain = (error: unknown, action: Action): never => {
  if (errorStatus(error) === 403)
    throw new ApiError(
      `Your role can't ${action} server policies. It needs the policy:sa:${action} permission.`,
      403,
      errorCode(error),
    )
  if (action === 'delete' && errorCode(error) === 'E112')
    throw new ApiError(
      "Couldn't delete it: servers still use this policy. Move them to another policy first. (E112)",
      errorStatus(error),
      'E112',
    )
  if (errorStatus(error) === 406) throw new ApiError('The policy was not found. It may have been deleted.', 406, errorCode(error))
  throw error
}

const notFound = () => new ApiError('That policy no longer exists.', 404)

/** Checks what the forms check, so a request never fails on it. */
const checkInfo = (info: ServerPolicyInfo, others: readonly ServerPolicySummary[], selfId?: number) => {
  const error = checkPolicyName(info.name, others, selfId) || checkPolicyDescription(info.description)
  if (error) throw new Error(error)
}

/** `GET /policy/server-access/list` — every policy, sorted by name. */
export const listServerPolicies = async (): Promise<ServerPolicySummary[]> => {
  try {
    const rows = await fetchAllPages(async (offset) => {
      const { data } = await apiClient.get<RawSummary[]>(`${BASE}/list`, { params: { limit: PAGE_SIZE, offset } })
      return Array.isArray(data) ? data : []
    })
    return rows.map(toSummary).sort((a, b) => a.name.localeCompare(b.name))
  } catch (error) {
    return explain(error, 'view')
  }
}

/** `GET /policy/server-access/get/policy/{id}` — 404 with no body when it doesn't exist. */
export const getServerPolicy = async (policyId: number): Promise<ServerPolicy> => {
  try {
    const { data } = await apiClient.get<RawPolicy | null>(`${BASE}/get/policy/${policyId}`)
    if (!data) throw notFound()
    return toPolicy(data)
  } catch (error) {
    if (errorStatus(error) === 404) throw notFound()
    return explain(error, 'view')
  }
}

/** `GET /policy/server-access/get/associations/{id}` — the per-command rules (older APIs answered 404 for none). */
export const getServerPolicyCommands = async (policyId: number): Promise<Record<number, PolicyCommandRule>> => {
  try {
    const { data } = await apiClient.get<RawAssociation[]>(`${BASE}/get/associations/${policyId}`)
    const rows = Array.isArray(data) ? data : []
    return Object.fromEntries(rows.map((r) => [r.command_id, { allow: true, approval: r.requires_approval === true }]))
  } catch (error) {
    if (errorStatus(error) === 404) return {}
    return explain(error, 'view')
  }
}

/** `POST /policy/server-access/create` — answers 201 with the new policy's id. */
export const createServerPolicy = async (input: ServerPolicyInput, others: readonly ServerPolicySummary[]): Promise<number> => {
  checkInfo(input, others)
  const { settings: s } = input
  const issue = policyIssues(s)[0]
  if (issue) throw new Error(issue.message)
  const body: Json = {
    policy_name: input.name.trim(),
    policy_description: input.description.trim(),
    ...commandsBody(s),
  }
  for (const { field, body: part } of Object.values(partsOf(s))) body[field] = part
  try {
    const { data } = await apiClient.post<number>(`${BASE}/create`, body)
    const id = Number(data)
    if (!Number.isInteger(id) || id <= 0)
      throw new Error('The policy was created, but the API did not say its id. Refresh the list.')
    return id
  } catch (error) {
    return explain(error, 'create')
  }
}

/** `PATCH /policy/server-access/update/info/{id}` — name and description. */
export const updateServerPolicyInfo = async (
  policyId: number,
  info: ServerPolicyInfo,
  others: readonly ServerPolicySummary[],
): Promise<void> => {
  checkInfo(info, others, policyId)
  try {
    await apiClient.patch(`${BASE}/update/info/${policyId}`, {
      policy_name: info.name.trim(),
      description: info.description.trim(),
    })
  } catch (error) {
    explain(error, 'edit')
  }
}

/**
 * Saves the parts that differ from `saved`: the commands with `PUT /update/associations/{id}`, every
 * other part with its own `PATCH /policy/server-access/update/{part}/{id}`. Without `commands`
 * (they couldn't be read), the commands are left alone. Stops at the first failure and says which
 * parts were saved before it.
 */
export const saveServerPolicy = async (
  policyId: number,
  saved: ServerPolicyModules & Partial<ServerPolicySettings>,
  draft: ServerPolicyModules & Partial<ServerPolicySettings>,
) => {
  const issue = policyIssues(draft)[0]
  if (issue) throw new Error(issue.message)
  const before = partsOf(saved)
  const requests: Array<[string, () => Promise<unknown>]> = []
  if (saved.commands && draft.commands && draft.commandMode && saved.commandMode) {
    const next = { commandMode: draft.commandMode, commands: draft.commands }
    if (!sameCommands({ commandMode: saved.commandMode, commands: saved.commands }, next))
      requests.push(['commands', () => apiClient.put(`${BASE}/update/associations/${policyId}`, commandsBody(next))])
  }
  for (const [slug, { body }] of Object.entries(partsOf(draft)))
    if (JSON.stringify(body) !== JSON.stringify(before[slug]!.body))
      requests.push([slug, () => apiClient.patch(`${BASE}/update/${slug}/${policyId}`, body)])
  const done: string[] = []
  for (const [name, send] of requests) {
    try {
      await send()
      done.push(name)
    } catch (error) {
      try {
        explain(error, 'edit')
      } catch (e) {
        const err = e as Error
        if (done.length) err.message = `${err.message} (Saved before it failed: ${done.join(', ')}.)`
        throw err
      }
    }
  }
  return requests.length
}

/** `DELETE /policy/server-access/delete/{id}` — refused (E112) while servers use it. */
export const deleteServerPolicy = async (policyId: number): Promise<void> => {
  try {
    await apiClient.delete(`${BASE}/delete/${policyId}`)
  } catch (error) {
    explain(error, 'delete')
  }
}
