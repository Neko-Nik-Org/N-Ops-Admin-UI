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
 * A small in-memory `/policy/server-access/*` backend for page tests, on top of the mocked
 * apiClient. Call it after `serveLiveReads()`: requests it doesn't know fall through to what was set
 * before. It behaves the way the Main API means to: create answers 201 with the id, get answers 404
 * for an unknown id, associations answer 404 when a policy has none, each module is replaced by its
 * own PATCH, the commands by PUT (rules kept only under SELECTIVE), and deleting a policy that
 * servers use fails with a bare E112.
 */

import type { AxiosRequestConfig } from 'axios'
import { ApiError } from '@/utils/apiError'
import { api } from './testUtils'

type Json = Record<string, unknown>
type Mode = 'ALLOWED' | 'DENIED' | 'NEEDS_APPROVAL'

export interface FakePolicy {
  policy_id: number
  policy_name: string
  policy_description: string
  command_execution_policy_mode: 'ALLOW_ALL' | 'BLOCK_ALL' | 'SELECTIVE'
  interactive_shell_policy: Json
  server_metrics_policy: Json
  file_system_access_policy: Json
  server_logs_access_policy: Json
  server_process_management_policy: Json
  system_service_management_policy: Json
  cron_job_management_policy: Json
  firewall_management_policy: Json
  ssh_key_management_policy: Json
  container_management_policy: Json
  created_at: string
  updated_at: string
  /** Not in the API's response: the rows of `server_access_policy_commands`. */
  commands: Array<{ command_id: number; requires_approval: boolean }>
  /** Not in the API's response: how many servers use it. */
  servers: number
}

const T = '2026-12-01T00:00:00Z'

const modes = (keys: string[], view: string[], changes: Mode) =>
  Object.fromEntries(keys.map((k) => [k, view.includes(k) ? 'ALLOWED' : changes]))

/** The module columns with view actions allowed and every change action set to `changes`. */
export const fakeModules = (changes: Mode, folders = ['/var/www', '/srv'], logs = ['/var/log']) => ({
  file_system_access_policy: {
    ...modes(
      [
        'browse_folders',
        'read_files',
        'download_files',
        'upload_files',
        'create_folders_or_files',
        'edit_files',
        'move_or_rename_files',
        'delete_files',
        'copy_to_another_server',
      ],
      ['browse_folders', 'read_files', 'download_files'],
      changes,
    ),
    allowed_folder_paths: folders,
  },
  server_logs_access_policy: { read_logs: 'ALLOWED', allowed_folder_paths: logs },
  server_process_management_policy: modes(['list_processes', 'kill_processes'], ['list_processes'], changes),
  system_service_management_policy: modes(
    ['list_services', 'start_services', 'stop_services', 'restart_services', 'enable_or_disable_services'],
    ['list_services'],
    changes,
  ),
  cron_job_management_policy: modes(
    ['list_cron_jobs', 'add_cron_jobs', 'edit_cron_jobs', 'delete_cron_jobs'],
    ['list_cron_jobs'],
    changes,
  ),
  firewall_management_policy: modes(
    ['list_firewall_rules', 'add_firewall_rules', 'edit_firewall_rules', 'delete_firewall_rules'],
    ['list_firewall_rules'],
    changes,
  ),
  ssh_key_management_policy: modes(['list_ssh_keys', 'add_ssh_keys', 'delete_ssh_keys'], ['list_ssh_keys'], changes),
  container_management_policy: modes(
    [
      'live_resource_metrics',
      'container_logs',
      'list_resources',
      'inspect_resources',
      'start_resources',
      'stop_resources',
      'restart_resources',
      'remove_resources',
      'exec_into_container',
      'copy_from_container',
      'copy_to_container',
      'compose_stack_management',
    ],
    ['live_resource_metrics', 'container_logs', 'list_resources', 'inspect_resources'],
    changes,
  ),
})

/** Two policies: prod-strict ("Standard", selected commands, 3 servers) and staging-open ("Full"). */
export const samplePolicies = (): FakePolicy[] => [
  {
    policy_id: 1,
    policy_name: 'prod-strict',
    policy_description: 'Production: changes need approval',
    command_execution_policy_mode: 'SELECTIVE',
    interactive_shell_policy: { interactive_shell_access: 'NEEDS_APPROVAL' },
    server_metrics_policy: { allow_metrics_collection: true },
    ...fakeModules('NEEDS_APPROVAL', ['/var/www', '/srv', '/home', '/var/log']),
    created_at: T,
    updated_at: T,
    commands: [
      { command_id: 2, requires_approval: false },
      { command_id: 3, requires_approval: false },
      { command_id: 8, requires_approval: true },
    ],
    servers: 3,
  },
  {
    policy_id: 2,
    policy_name: 'staging-open',
    policy_description: '',
    command_execution_policy_mode: 'ALLOW_ALL',
    interactive_shell_policy: { interactive_shell_access: 'ALLOWED' },
    server_metrics_policy: { allow_metrics_collection: true },
    ...fakeModules('ALLOWED'),
    created_at: T,
    updated_at: T,
    commands: [],
    servers: 0,
  },
]

const COLUMN: Record<string, string> = {
  'interactive-shell': 'interactive_shell_policy',
  'server-metrics': 'server_metrics_policy',
  'file-system-access': 'file_system_access_policy',
  'server-logs': 'server_logs_access_policy',
  'server-process': 'server_process_management_policy',
  'system-service': 'system_service_management_policy',
  'cron-job': 'cron_job_management_policy',
  firewall: 'firewall_management_policy',
  'ssh-key': 'ssh_key_management_policy',
  container: 'container_management_policy',
}

const strip = ({ commands: _c, servers: _s, ...p }: FakePolicy) => p

/** Serves the server-access-policy endpoints from `initial`, and returns that store. */
export const serveServerPolicies = (initial: FakePolicy[] = samplePolicies()): FakePolicy[] => {
  const policies = initial
  let nextId = 100
  const byId = (id: number) => policies.find((p) => p.policy_id === id)
  const idOf = (url: string) => Number(url.split('/').at(-1))

  const get = api.get.getMockImplementation()
  api.get.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
    if (url === '/policy/server-access/list') {
      const p = (config?.params ?? {}) as { limit: number; offset: number; policy_name?: string }
      const rows = policies.filter((x) => !p.policy_name || x.policy_name.includes(p.policy_name))
      return {
        data: rows.slice(p.offset, p.offset + p.limit).map((x) => ({
          policy_id: x.policy_id,
          policy_name: x.policy_name,
          policy_description: x.policy_description,
          created_at: x.created_at,
          updated_at: x.updated_at,
        })),
      }
    }
    if (url.startsWith('/policy/server-access/get/policy/')) {
      const p = byId(idOf(url))
      if (!p) throw new ApiError('Not Found', 404)
      return { data: strip(p) }
    }
    if (url.startsWith('/policy/server-access/get/associations/')) {
      const p = byId(idOf(url))
      if (!p?.commands.length) throw new ApiError('Not Found', 404)
      return { data: p.commands.map((c) => ({ server_access_policy_id: p.policy_id, ...c })) }
    }
    return get?.(url, config)
  })

  const post = api.post.getMockImplementation()
  api.post.mockImplementation(async (url: string, data?: unknown, config?: AxiosRequestConfig) => {
    if (url !== '/policy/server-access/create') return post?.(url, data, config)
    const { command_template_associations, ...b } = data as FakePolicy & {
      command_template_associations: Array<{ command_id: number; requires_approval: boolean }>
    }
    const policy_id = nextId++
    policies.push({
      ...b,
      policy_id,
      created_at: T,
      updated_at: T,
      commands: command_template_associations.map(({ command_id, requires_approval }) => ({ command_id, requires_approval })),
      servers: 0,
    })
    return { data: policy_id }
  })

  const patch = api.patch.getMockImplementation()
  api.patch.mockImplementation(async (url: string, data?: unknown, config?: AxiosRequestConfig) => {
    const m = /^\/policy\/server-access\/update\/([a-z-]+)\/(\d+)$/.exec(url)
    if (!m) return patch?.(url, data, config)
    const p = byId(Number(m[2]))
    if (!p) throw new ApiError('Failed to update policy', 406)
    if (m[1] === 'info') {
      const b = data as { policy_name: string; description: string }
      Object.assign(p, { policy_name: b.policy_name, policy_description: b.description })
    } else (p as unknown as Json)[COLUMN[m[1]!]!] = data
    p.updated_at = new Date().toISOString()
    return { data: undefined }
  })

  const put = api.put.getMockImplementation()
  api.put.mockImplementation(async (url: string, data?: unknown, config?: AxiosRequestConfig) => {
    if (!url.startsWith('/policy/server-access/update/associations/')) return put?.(url, data, config)
    const p = byId(idOf(url))
    if (!p) throw new ApiError('SQL Database error', 417, 'E112')
    const b = data as {
      command_execution_policy_mode: FakePolicy['command_execution_policy_mode']
      command_template_associations: Array<{ command_id: number; requires_approval: boolean }>
    }
    p.command_execution_policy_mode = b.command_execution_policy_mode
    p.commands =
      b.command_execution_policy_mode === 'SELECTIVE'
        ? b.command_template_associations.map(({ command_id, requires_approval }) => ({ command_id, requires_approval }))
        : []
    p.updated_at = new Date().toISOString()
    return { data: undefined }
  })

  const del = api.delete.getMockImplementation()
  api.delete.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
    if (!url.startsWith('/policy/server-access/delete/')) return del?.(url, config)
    const i = policies.findIndex((p) => p.policy_id === idOf(url))
    if (i >= 0 && policies[i]!.servers) throw new ApiError('SQL Database error', 417, 'E112')
    if (i >= 0) policies.splice(i, 1)
    return { data: undefined }
  })

  return policies
}
