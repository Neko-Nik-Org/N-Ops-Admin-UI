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

/** One action of a module. `view` actions only read; the rest change the server. */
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
    actions: [
      a('browse', 'Browse folders', true),
      a('read', 'Read files', true),
      a('download', 'Download', true),
      a('upload', 'Upload'),
      a('create', 'Create files and folders'),
      a('edit', 'Edit files'),
      a('move', 'Rename or move'),
      a('delete', 'Delete'),
      a('copy', 'Copy to another server'),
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
    actions: [a('read', 'Read logs', true)],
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
    actions: [a('view', 'List and tree view', true), a('kill', 'Kill a process')],
    safety: ['PID 1 and the N-Ops agent can never be killed.'],
  },
  {
    key: 'services',
    name: 'Services',
    description: 'systemd services.',
    icon: Server,
    actions: [
      a('view', 'List and status', true),
      a('start', 'Start'),
      a('stop', 'Stop'),
      a('restart', 'Restart'),
      a('enable', 'Enable or disable at boot'),
    ],
    safety: ['sshd and the N-Ops agent can never be stopped.'],
  },
  {
    key: 'cron',
    name: 'Cron jobs',
    description: "Every user's crontab, /etc/cron.d and systemd timers.",
    icon: Clock,
    actions: [a('view', 'List jobs', true), a('add', 'Add a job'), a('edit', 'Edit a job'), a('delete', 'Delete a job')],
    safety: ['Schedule syntax is checked before anything is saved.'],
  },
  {
    key: 'firewall',
    name: 'Firewall',
    description: 'nftables, iptables, ufw or firewalld, detected per server.',
    icon: Network,
    actions: [a('view', 'List rules', true), a('add', 'Add a rule'), a('edit', 'Edit a rule'), a('delete', 'Delete a rule')],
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
    actions: [a('view', 'List keys', true), a('add', 'Add a key'), a('remove', 'Remove a key')],
    safety: ["Shows each key's fingerprint and who added it."],
  },
  {
    key: 'containers',
    name: 'Containers',
    description:
      'Docker or Podman: containers, compose stacks, images, networks and volumes. Shows only on servers where the agent finds them.',
    icon: Boxes,
    actions: [
      a('list', 'List containers, images, networks, volumes', true),
      a('stats', 'Live stats (CPU, memory, network)', true),
      a('logs', 'Container logs (live, like docker logs -f)', true),
      a('inspect', 'Inspect details (ports, mounts, env vars)', true),
      a('start', 'Start'),
      a('stop', 'Stop'),
      a('restart', 'Restart'),
      a('remove', 'Remove a container'),
      a('exec', 'Exec into a container (shell)'),
      a('copy', 'Copy files in or out (docker cp)'),
      a('pull', 'Pull or update images'),
      a('compose', 'Compose stacks: up, down, pull, restart'),
      a('cleanup', 'Clean up unused images, stopped containers, networks, build cache'),
      a('volumes', 'Remove volumes (deletes data)'),
    ],
    safety: [
      'Env var values are masked in Inspect. Revealing one is logged.',
      'Exec and copy are logged. Exec is recorded, like SSH.',
      'Exec or copy into a privileged container also needs SSH access, because it is root on the server.',
      'Creating containers from scratch (docker run) is not offered. Use a compose stack or SSH.',
      'Clean up never touches volumes. Removing volumes is its own action.',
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
  { value: 'all', label: 'Allow all', help: 'Every command in the library can run, including ones added later.' },
]
