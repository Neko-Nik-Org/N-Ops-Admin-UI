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
 * Server policies: what people may do on the servers a policy is attached to (the `server_policy`
 * and `server_policy_command` tables). Someone can act only when their role and the policy both
 * allow it.
 */

/** How one module action is set in a policy. */
export type ActionState = 'off' | 'allowed' | 'approval'

/** Which library commands a policy lets run. */
export type CommandMode = 'block' | 'selected' | 'all'

/** One library command's setting in a policy (used when the mode is "selected"). */
export interface PolicyCommandRule {
  allow: boolean
  approval: boolean
}

/** The editable part of a policy. */
export interface ServerPolicySettings {
  /** Module actions keyed `module.action`, e.g. `files.upload`. */
  actions: Record<string, ActionState>
  commandMode: CommandMode
  /** Keyed by command id. */
  commands: Record<number, PolicyCommandRule>
  ssh: boolean
  sshApproval: boolean
  metrics: boolean
  /** The one OS user every file action runs as. */
  fileUser: string
  /** Folders file actions may reach. */
  folders: string[]
  /** Folders or files the Logs module may read (journald is always included). */
  logPaths: string[]
}

/** A server policy. */
export interface ServerPolicy extends ServerPolicySettings {
  policyId: number
  name: string
  /** The resource tag the policy is attached to. */
  tagId: number
  /** Servers the policy applies to (the Servers section has no API yet). */
  servers: string[]
  updatedAt: string
  updatedBy: string
}

/** A policy's name and tag, edited apart from its settings. */
export interface ServerPolicyBasics {
  name: string
  tagId: number
}

/** What the New policy dialog sends. */
export interface ServerPolicyInput {
  name: string
  tagId: number
  /** The preset the new policy starts from. */
  preset: 'readonly' | 'standard' | 'full'
  fileUser: string
}

/** Module access a role has, for "Preview as a role". */
export type RoleModuleLevel = 'none' | 'view' | 'manage'

/** A role as the policy preview needs it (mock until roles carry server permissions). */
export interface PolicyRoleProfile {
  roleId: number
  name: string
  /** Tag ids the role covers; empty for every tag. */
  tagIds: number[]
  /** OS users the role may act as. */
  linuxUsers: string[]
  /** Level per area: `commands`, `ssh`, `metrics` and each module key. */
  levels: Record<string, RoleModuleLevel>
}
