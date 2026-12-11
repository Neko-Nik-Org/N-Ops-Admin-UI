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

/** Server policy modules, their actions and the presets. */

import { Boxes, Clock, FileText, Folder, KeyRound, ListTree, Network, Server, type LucideIcon } from 'lucide-react'
import type { ActionState, CommandMode } from '@/types/serverPolicy'

/** One action of a module. `key` is the API's field name; `view` actions only read. */
export interface PolicyAction {
  key: string
  label: string
  view: boolean
}

/** A module: a group of related actions with its own always-on safety rules. */
export interface PolicyModule {
  key: string
  name: string
  description: string
  icon: LucideIcon
  /** The policy's JSON column for this module. */
  field: string
  /** The module's `PATCH /policy/server-access/update/{slug}/{id}`. */
  slug: string
  actions: readonly PolicyAction[]
  /** Set by N-Ops, can't be turned off. */
  safety: readonly string[]
}

const a = (key: string, label: string, view = false): PolicyAction => ({ key, label, view })

export const POLICY_MODULES: readonly PolicyModule[] = [
  {
    key: 'files',
    name: 'Files',
    description: 'Browse and change files inside the allowed folders.',
    icon: Folder,
    field: 'file_system_access_policy',
    slug: 'file-system-access',
    actions: [
      a('browse_folders', 'Browse folders', true),
      a('read_files', 'Read files', true),
      a('download_files', 'Download', true),
      a('upload_files', 'Upload'),
      a('create_folders_or_files', 'Create files and folders'),
      a('edit_files', 'Edit files'),
      a('move_or_rename_files', 'Rename or move'),
      a('delete_files', 'Delete'),
      a('copy_to_another_server', 'Copy to another server'),
    ],
    safety: [
      'Secrets are always blocked: /etc/shadow, ~/.ssh, private keys.',
      'Uploads, downloads and copies are limited to 128 MB per file.',
      'Copies only go to servers that share a tag and whose policy allows upload.',
    ],
  },
  {
    key: 'logs',
    name: 'Logs',
    description:
      'Read, live tail with a grep filter, grep search and search across multiple files. journald and log files, read-only.',
    icon: FileText,
    field: 'server_logs_access_policy',
    slug: 'server-logs',
    actions: [a('read_logs', 'Read logs', true)],
    safety: [
      'Logs can never be changed or deleted from N-Ops.',
      'Search never leaves the allowed log paths, and symlinks pointing outside them are skipped.',
    ],
  },
  {
    key: 'processes',
    name: 'Processes',
    description: 'Live process list and tree, like htop.',
    icon: ListTree,
    field: 'server_process_management_policy',
    slug: 'server-process',
    actions: [a('list_processes', 'List and tree view', true), a('kill_processes', 'Kill a process')],
    safety: ['PID 1 and the N-Ops agent can never be killed.'],
  },
  {
    key: 'services',
    name: 'Services',
    description: 'systemd services.',
    icon: Server,
    field: 'system_service_management_policy',
    slug: 'system-service',
    actions: [
      a('list_services', 'List and status', true),
      a('start_services', 'Start'),
      a('stop_services', 'Stop'),
      a('restart_services', 'Restart'),
      a('enable_or_disable_services', 'Enable or disable at boot'),
    ],
    safety: ['sshd and the N-Ops agent can never be stopped.'],
  },
  {
    key: 'cron',
    name: 'Cron jobs',
    description: "Every user's crontab, /etc/cron.d and systemd timers.",
    icon: Clock,
    field: 'cron_job_management_policy',
    slug: 'cron-job',
    actions: [
      a('list_cron_jobs', 'List jobs', true),
      a('add_cron_jobs', 'Add a job'),
      a('edit_cron_jobs', 'Edit a job'),
      a('delete_cron_jobs', 'Delete a job'),
    ],
    safety: ['Schedule syntax is checked before anything is saved.'],
  },
  {
    key: 'firewall',
    name: 'Firewall',
    description: 'nftables, iptables, ufw or firewalld, detected per server.',
    icon: Network,
    field: 'firewall_management_policy',
    slug: 'firewall',
    actions: [
      a('list_firewall_rules', 'List rules', true),
      a('add_firewall_rules', 'Add a rule'),
      a('edit_firewall_rules', 'Edit a rule'),
      a('delete_firewall_rules', 'Delete a rule'),
    ],
    safety: [
      'Every change rolls back after 60 seconds unless someone confirms it.',
      "The N-Ops agent's own connection can never be blocked.",
    ],
  },
  {
    key: 'sshkeys',
    name: 'SSH keys',
    description: 'authorized_keys for each OS user.',
    icon: KeyRound,
    field: 'ssh_key_management_policy',
    slug: 'ssh-key',
    actions: [a('list_ssh_keys', 'List keys', true), a('add_ssh_keys', 'Add a key'), a('delete_ssh_keys', 'Remove a key')],
    safety: ["Shows each key's fingerprint and who added it."],
  },
  {
    key: 'containers',
    name: 'Containers',
    description:
      'Docker or Podman: containers, compose stacks, images, networks and volumes. Shows only on servers where the agent finds them.',
    icon: Boxes,
    field: 'container_management_policy',
    slug: 'container',
    actions: [
      a('list_resources', 'List containers, images, networks, volumes', true),
      a('live_resource_metrics', 'Live stats (CPU, memory, network)', true),
      a('container_logs', 'Container logs (live, like docker logs -f)', true),
      a('inspect_resources', 'Inspect details (ports, mounts, env vars)', true),
      a('start_resources', 'Start'),
      a('stop_resources', 'Stop'),
      a('restart_resources', 'Restart'),
      a('remove_resources', 'Remove containers, volumes and more'),
      a('exec_into_container', 'Exec into a container (shell)'),
      a('copy_from_container', 'Copy files out (docker cp)'),
      a('copy_to_container', 'Copy files in (docker cp)'),
      a('compose_stack_management', 'Compose stacks: up, down, pull, restart'),
    ],
    safety: [
      'Env var values are masked in Inspect. Revealing one is logged.',
      'Exec and copy are logged. Exec is recorded, like SSH.',
      'Exec or copy into a privileged container also needs SSH access, because it is root on the server.',
      'Creating containers from scratch (docker run) is not offered. Use a compose stack or SSH.',
      'The N-Ops agent container can never be stopped or removed.',
    ],
  },
]

/** Label per action state, in column order. */
export const ACTION_STATES: ReadonlyArray<{ value: ActionState; label: string }> = [
  { value: 'off', label: 'Off' },
  { value: 'allowed', label: 'Allowed' },
  { value: 'approval', label: 'Needs approval' },
]

export type PresetKey = 'readonly' | 'standard' | 'full'

/** A starting point for a policy. */
export interface PolicyPreset {
  key: PresetKey
  name: string
  description: string
  chips: readonly [string, string]
  /** What every change action is set to (view actions are always allowed). */
  changes: ActionState
  commandMode: CommandMode
  ssh: boolean
  sshApproval: boolean
}

export const POLICY_PRESETS: readonly PolicyPreset[] = [
  {
    key: 'readonly',
    name: 'Read-only',
    description: "Look, don't touch. Every change is off.",
    chips: ['No commands', 'No SSH'],
    changes: 'off',
    commandMode: 'block',
    ssh: false,
    sshApproval: false,
  },
  {
    key: 'standard',
    name: 'Standard',
    description: 'Looking is allowed. Every change waits for approval.',
    chips: ['Selected commands', 'SSH with approval'],
    changes: 'approval',
    commandMode: 'selected',
    ssh: true,
    sshApproval: true,
  },
  {
    key: 'full',
    name: 'Full',
    description: 'Everything allowed, no approvals. For trusted staging servers.',
    chips: ['All commands', 'SSH'],
    changes: 'allowed',
    commandMode: 'all',
    ssh: true,
    sshApproval: false,
  },
]

export const COMMAND_MODES: ReadonlyArray<{ value: CommandMode; label: string; help: string }> = [
  { value: 'block', label: 'Block all', help: 'No commands can run on these servers.' },
  { value: 'selected', label: 'Selected', help: 'Only the ticked commands can run. Switch on approval for the risky ones.' },
  {
    value: 'all',
    label: 'Allow all',
    help: 'Every command in the library can run, including ones added later, with no approval.',
  },
]
