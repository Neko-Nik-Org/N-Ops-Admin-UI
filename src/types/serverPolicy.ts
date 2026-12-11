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
 * Server access policies (`/policy/server-access/*`, the `server_access_policy` and
 * `server_access_policy_commands` tables): what people may do on the servers a policy is attached
 * to. Someone can act only when their role and the policy both allow it.
 */

/** How one action is set in a policy: the API's DENIED / ALLOWED / NEEDS_APPROVAL. */
export type ActionState = 'off' | 'allowed' | 'approval'

/** Which library commands a policy lets run: the API's BLOCK_ALL / SELECTIVE / ALLOW_ALL. */
export type CommandMode = 'block' | 'selected' | 'all'

/** One library command's setting in a policy (a row of `server_access_policy_commands`). */
export interface PolicyCommandRule {
  allow: boolean
  approval: boolean
}

/** Everything a policy sets apart from its commands: each can be saved on its own. */
export interface ServerPolicyModules {
  /** Module actions keyed `module.action`, e.g. `files.upload_files`. */
  actions: Record<string, ActionState>
  ssh: boolean
  sshApproval: boolean
  metrics: boolean
  /** Folders file actions may reach (absolute paths). */
  folders: string[]
  /** Folders or files the Logs module may read (absolute paths). */
  logPaths: string[]
}

/** Every setting of a policy. Its commands can only be chosen when it's created. */
export interface ServerPolicySettings extends ServerPolicyModules {
  commandMode: CommandMode
  /** Keyed by command id. */
  commands: Record<number, PolicyCommandRule>
}

/** A policy as the list returns it. */
export interface ServerPolicySummary {
  policyId: number
  name: string
  description: string
  createdAt: string
  updatedAt: string
}

/** A whole policy, without its commands (they're read separately). */
export interface ServerPolicy extends ServerPolicySummary, ServerPolicyModules {
  commandMode: CommandMode
}

/** A policy's name and description, edited apart from its settings. */
export interface ServerPolicyInfo {
  name: string
  description: string
}

/** What creating a policy sends. */
export interface ServerPolicyInput extends ServerPolicyInfo {
  settings: ServerPolicySettings
}

/** Module access a role has (Roles › server access). */
export type RoleModuleLevel = 'none' | 'view' | 'manage'
