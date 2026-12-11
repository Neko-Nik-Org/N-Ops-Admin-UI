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
 * Every permission a role can grant, grouped for the role editor, plus the audit log's
 * action types. The tag:*, user:*, user:invite:*, user:role:*, policy:ar:*, vault:project:* and vault:keys:* permissions exist in the API
 * today (API_PERMISSIONS, docs/Permissions.md); the rest are the planned ones from the admin modules and the
 * Command & SSH Access Rules (server access, server policies, command library).
 */

/** A group of related permissions shown together in the role editor. */
export interface PermissionGroup {
  label: string
  permissions: ReadonlyArray<{ key: string; label: string }>
}

/** The server modules a role gets None / View / Manage on, saved as `<id>:read` and `<id>:write`. */
export const SERVER_MODULES: ReadonlyArray<{ id: string; label: string; hint: string }> = [
  { id: 'files', label: 'Files', hint: 'Browse, upload and edit files' },
  { id: 'logs', label: 'Logs', hint: 'Read journald and log files' },
  { id: 'processes', label: 'Processes', hint: 'List and signal processes' },
  { id: 'services', label: 'Services', hint: 'Start, stop and restart services' },
  { id: 'cron', label: 'Cron jobs', hint: 'See and change scheduled jobs' },
  { id: 'firewall', label: 'Firewall', hint: 'See and change firewall rules' },
  { id: 'sshkeys', label: 'SSH keys', hint: 'See and change authorized keys' },
  { id: 'containers', label: 'Containers', hint: 'List and control containers' },
]

/** Server access switches shown above the module levels in the role editor. */
export const SERVER_ACCESS_SWITCHES: ReadonlyArray<{ key: string; label: string; hint: string }> = [
  { key: 'commands:run', label: 'Run library commands', hint: "Run commands the server's policy allows." },
  { key: 'ssh:connect', label: 'Open SSH sessions', hint: "Open a terminal, as one of the role's Linux users." },
  { key: 'metrics:read', label: 'See server metrics', hint: 'CPU, memory, disk and network charts.' },
]

/** Every server access key: the switches plus each module's read and write. */
export const SERVER_ACCESS_KEYS: readonly string[] = [
  ...SERVER_ACCESS_SWITCHES.map((s) => s.key),
  ...SERVER_MODULES.flatMap((m) => [`${m.id}:read`, `${m.id}:write`]),
]

/**
 * The permissions the Main API hands out today (`ALL_AVAILABLE_PERMISSIONS` in src/utils/initial.rs).
 * An org owner holds all of them. Everything else here is planned.
 */
export const API_PERMISSIONS: readonly string[] = [
  'tag:create',
  'tag:edit',
  'tag:delete',
  'user:role:view',
  'user:role:create',
  'user:role:edit',
  'user:role:delete',
  'vault:project:view',
  'vault:project:create',
  'vault:project:edit',
  'vault:project:delete',
  'user:view',
  'user:create',
  'user:edit',
  'user:delete',
  'policy:ar:view',
  'policy:ar:create',
  'policy:ar:edit',
  'policy:ar:delete',
  'user:invite:view',
  'user:invite:create',
  'user:invite:delete',
  'vault:keys:view',
  'vault:keys:create',
  'vault:keys:edit',
  'vault:keys:delete',
]

/**
 * Permissions in display order. Keys match the Main API (docs/Permissions.md and the
 * `has_all_permissions` checks in src/routes). Listing tags needs no permission, so there is no `tag:view`.
 */
export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  {
    label: 'Organization',
    permissions: [
      { key: 'org:view', label: 'View organization' },
      { key: 'org:edit', label: 'Edit organization' },
    ],
  },
  {
    label: 'Users',
    permissions: [
      { key: 'user:view', label: 'View users' },
      { key: 'user:create', label: 'Create users' },
      { key: 'user:edit', label: 'Edit users' },
      { key: 'user:delete', label: 'Delete users' },
    ],
  },
  {
    label: 'Invitations',
    permissions: [
      { key: 'user:invite:view', label: 'View invitations' },
      { key: 'user:invite:create', label: 'Send invitations' },
      { key: 'user:invite:delete', label: 'Revoke invitations' },
    ],
  },
  {
    label: 'Roles',
    permissions: [
      { key: 'user:role:view', label: 'View roles' },
      { key: 'user:role:create', label: 'Create roles' },
      { key: 'user:role:edit', label: 'Edit roles' },
      { key: 'user:role:delete', label: 'Delete roles' },
    ],
  },
  {
    label: 'Access policies',
    permissions: [
      { key: 'policy:ar:view', label: 'View access policies' },
      { key: 'policy:ar:create', label: 'Create access policies' },
      { key: 'policy:ar:edit', label: 'Edit access policies' },
      { key: 'policy:ar:delete', label: 'Delete access policies' },
    ],
  },
  {
    label: 'API keys',
    permissions: [
      { key: 'api_key:view', label: 'View API keys' },
      { key: 'api_key:create', label: 'Create API keys' },
      { key: 'api_key:edit', label: 'Edit API keys' },
      { key: 'api_key:delete', label: 'Delete API keys' },
    ],
  },
  {
    label: 'Tags',
    permissions: [
      { key: 'tag:create', label: 'Create tags' },
      { key: 'tag:edit', label: 'Edit tags' },
      { key: 'tag:delete', label: 'Delete tags' },
    ],
  },
  {
    label: 'Audit logs',
    permissions: [
      { key: 'audit:view', label: 'View audit logs' },
      { key: 'audit:export', label: 'Export audit logs' },
    ],
  },
  {
    label: 'Servers',
    permissions: [
      { key: 'server:view', label: 'View servers' },
      { key: 'server:manage', label: 'Add, edit and remove servers' },
    ],
  },
  {
    label: 'Server access',
    permissions: [
      { key: 'commands:run', label: 'Run library commands' },
      { key: 'ssh:connect', label: 'Open SSH sessions' },
      { key: 'metrics:read', label: 'See server metrics' },
      ...SERVER_MODULES.flatMap((m) => [
        { key: `${m.id}:read`, label: `View ${m.label.toLowerCase()}` },
        { key: `${m.id}:write`, label: `Manage ${m.label.toLowerCase()}` },
      ]),
    ],
  },
  {
    label: 'Server policies and commands',
    permissions: [
      { key: 'policy:sa:view', label: 'View server policies' },
      { key: 'policy:sa:create', label: 'Create server policies' },
      { key: 'policy:sa:edit', label: 'Edit server policies' },
      { key: 'policy:sa:delete', label: 'Delete server policies' },
      { key: 'command_template:create', label: 'Add library commands' },
      { key: 'command_template:edit', label: 'Edit library commands' },
      { key: 'command_template:delete', label: 'Delete library commands' },
    ],
  },
  {
    label: 'Vault',
    permissions: [
      { key: 'vault:project:view', label: 'View vault projects' },
      { key: 'vault:project:create', label: 'Create vault projects' },
      { key: 'vault:project:edit', label: 'Rename vault projects' },
      { key: 'vault:project:delete', label: 'Delete vault projects' },
      { key: 'vault:keys:view', label: 'View secret keys' },
      { key: 'vault:keys:create', label: 'Create secret keys' },
      { key: 'vault:keys:edit', label: 'Edit secret keys' },
      { key: 'vault:keys:delete', label: 'Delete secret keys' },
      { key: 'vault:notes:view', label: 'View secure notes' },
      { key: 'vault:notes:edit', label: 'Edit secure notes' },
      { key: 'vault:config:view', label: 'View config files' },
      { key: 'vault:config:edit', label: 'Edit config files' },
    ],
  },
  {
    label: 'Workflows',
    permissions: [
      { key: 'workflow:view', label: 'View workflows' },
      { key: 'workflow:edit', label: 'Build and edit workflows' },
      { key: 'workflow:run', label: 'Run workflows' },
    ],
  },
]

/** The four columns of the role editor's permission matrix. */
export const MATRIX_ACTIONS = ['view', 'create', 'edit', 'delete'] as const
export type MatrixAction = (typeof MATRIX_ACTIONS)[number]

/** One row of the matrix: a module, its permission per column (absent = "—") and any others. */
export interface PermissionRow {
  label: string
  actions: Partial<Record<MatrixAction, string>>
  /** Permissions that don't fit View / Create / Edit / Delete, shown in the "More" column. */
  more?: ReadonlyArray<{ key: string; label: string }>
}

export interface PermissionSection {
  label: string
  rows: readonly PermissionRow[]
}

/**
 * The permissions laid out as the role editor's matrix. Covers every key in PERMISSION_GROUPS
 * except the server access ones (SERVER_ACCESS_KEYS), which have their own None / View / Manage card.
 */
export const PERMISSION_MATRIX: readonly PermissionSection[] = [
  {
    label: 'Admin management',
    rows: [
      { label: 'Organization', actions: { view: 'org:view', edit: 'org:edit' } },
      { label: 'Users', actions: { view: 'user:view', create: 'user:create', edit: 'user:edit', delete: 'user:delete' } },
      {
        label: 'Invitations',
        actions: { view: 'user:invite:view', create: 'user:invite:create', delete: 'user:invite:delete' },
      },
      {
        label: 'Roles',
        actions: { view: 'user:role:view', create: 'user:role:create', edit: 'user:role:edit', delete: 'user:role:delete' },
      },
      {
        label: 'Access policies',
        actions: { view: 'policy:ar:view', create: 'policy:ar:create', edit: 'policy:ar:edit', delete: 'policy:ar:delete' },
      },
      {
        label: 'API keys',
        actions: { view: 'api_key:view', create: 'api_key:create', edit: 'api_key:edit', delete: 'api_key:delete' },
      },
      { label: 'Audit logs', actions: { view: 'audit:view' }, more: [{ key: 'audit:export', label: 'Export' }] },
    ],
  },
  {
    label: 'Infrastructure',
    rows: [
      // everyone can list tags, so there is no tag:view
      { label: 'Tags', actions: { create: 'tag:create', edit: 'tag:edit', delete: 'tag:delete' } },
      {
        label: 'Servers',
        actions: { view: 'server:view' },
        more: [{ key: 'server:manage', label: 'Manage' }],
      },
    ],
  },
  {
    label: 'Server access rules',
    rows: [
      {
        label: 'Server policies',
        actions: { view: 'policy:sa:view', create: 'policy:sa:create', edit: 'policy:sa:edit', delete: 'policy:sa:delete' },
      },
      // listing commands needs no permission, so there is no view
      {
        label: 'Command library',
        actions: { create: 'command_template:create', edit: 'command_template:edit', delete: 'command_template:delete' },
      },
    ],
  },
  {
    label: 'Vault',
    rows: [
      {
        label: 'Projects',
        actions: {
          view: 'vault:project:view',
          create: 'vault:project:create',
          edit: 'vault:project:edit',
          delete: 'vault:project:delete',
        },
      },
      {
        label: 'Secret keys',
        actions: { view: 'vault:keys:view', create: 'vault:keys:create', edit: 'vault:keys:edit', delete: 'vault:keys:delete' },
      },
      { label: 'Secure notes', actions: { view: 'vault:notes:view', edit: 'vault:notes:edit' } },
      { label: 'Config files', actions: { view: 'vault:config:view', edit: 'vault:config:edit' } },
    ],
  },
  {
    label: 'Automation',
    rows: [
      {
        label: 'Workflows',
        actions: { view: 'workflow:view', edit: 'workflow:edit' },
        more: [{ key: 'workflow:run', label: 'Run' }],
      },
    ],
  },
]

/** Every permission key in a matrix row. */
export const rowKeys = (row: PermissionRow): string[] => [
  ...MATRIX_ACTIONS.flatMap((a) => (row.actions[a] ? [row.actions[a]] : [])),
  ...(row.more ?? []).map((m) => m.key),
]

/** A permission's human label, e.g. "Create tags". */
export const permissionLabel = (key: string): string =>
  PERMISSION_GROUPS.flatMap((g) => g.permissions).find((p) => p.key === key)?.label ?? key

/** Every permission key. */
export const ALL_PERMISSIONS: readonly string[] = PERMISSION_GROUPS.flatMap((g) => g.permissions.map((p) => p.key))

/** Audit log action types, grouped by category (the part before the dot). */
export const AUDIT_ACTIONS: Readonly<Record<string, string>> = {
  'auth.login': 'Signed in',
  'auth.login_failed': 'Failed sign-in',
  'auth.logout': 'Signed out',
  'org.update': 'Updated organization',
  'user.create': 'Created user',
  'user.update': 'Updated user',
  'user.delete': 'Deleted user',
  'role.create': 'Created role',
  'role.update': 'Updated role',
  'role.delete': 'Deleted role',
  'api_key.create': 'Created API key',
  'api_key.update': 'Updated API key',
  'api_key.delete': 'Deleted API key',
  'api_key.use': 'Used API key',
  'tag.create': 'Created tag',
  'tag.update': 'Updated tag',
  'tag.delete': 'Deleted tag',
  'vault.secret_reveal': 'Revealed a secret',
  'vault.secret_create': 'Created a secret',
  'vault.secret_update': 'Changed a secret',
  'vault.secret_rollback': 'Rolled back a secret',
  'vault.secret_delete': 'Deleted a secret',
  'vault.env_import': 'Imported a .env file',
  'vault.env_export': 'Exported a .env file',
  'vault.config_read': 'Read a config file',
  'vault.config_create': 'Created a config file',
  'vault.config_update': 'Changed a config file',
  'vault.config_rollback': 'Rolled back a config file',
  'vault.config_delete': 'Deleted a config file',
  'vault.note_read': 'Opened a secure note',
  'vault.note_create': 'Created a secure note',
  'vault.note_update': 'Changed a secure note',
  'vault.note_delete': 'Deleted a secure note',
  'vault.note_share': 'Shared a secure note',
  'vault.project_create': 'Created a vault project',
  'vault.project_update': 'Updated a vault project',
  'vault.project_delete': 'Deleted a vault project',
  'server.ssh_session': 'Opened SSH session',
  'server.command': 'Ran a command',
  'approval.approve': 'Approved a request',
  'approval.reject': 'Rejected a request',
  'workflow.run': 'Ran a workflow',
  'workflow.create': 'Created a workflow',
  'workflow.update': 'Updated a workflow',
  'workflow.delete': 'Deleted a workflow',
  'audit.export': 'Exported audit logs',
}

/** Audit categories for the action filter, e.g. "user" → "Users". */
export const AUDIT_CATEGORIES: Readonly<Record<string, string>> = {
  auth: 'Sign-in',
  org: 'Organization',
  user: 'Users',
  role: 'Roles',
  api_key: 'API keys',
  tag: 'Tags',
  vault: 'Vault',
  server: 'Servers',
  approval: 'Approvals',
  workflow: 'Workflows',
  audit: 'Audit logs',
}

/** How far back audit logs are kept. */
export const AUDIT_RETENTION_DAYS = 90

// ── Why an action is unavailable (shown on disabled buttons) ──

/** Shown on edit / delete controls for the signed-in user's own row. */
export const NOT_SELF = 'Use your Profile and Security pages (in the profile menu) to change your own account.'

/** Shown on edit / delete buttons for a role wider than the signed-in user's own access. */
export const OUT_OF_SCOPE = 'This role has permissions or tags your own role lacks, so you can’t change it.'

/** Shown on a disabled Edit button. */
export const NO_ROLE_EDIT = 'Editing roles needs the “Edit roles” permission (user:role:edit), which your role doesn’t have.'

/** Shown on the command library's disabled add / edit / delete controls. */
export const noCommandPermission = (action: 'create' | 'edit' | 'delete') =>
  `Your role can’t ${action === 'create' ? 'add' : action} library commands. It needs the command_template:${action} permission.`

/** Shown where a server policy control is off for the signed-in role. */
export const noServerPolicy = (action: 'view' | 'create' | 'edit' | 'delete') => {
  const [doing, perm] = {
    view: ['Viewing', 'View'],
    create: ['Creating', 'Create'],
    edit: ['Editing', 'Edit'],
    delete: ['Deleting', 'Delete'],
  }[action]
  return `${doing} server policies needs the “${perm} server policies” permission (policy:sa:${action}), which your role doesn’t have.`
}

/** Shown on a disabled Edit button. */
export const NO_POLICY_EDIT =
  'Editing access policies needs the “Edit access policies” permission (policy:ar:edit), which your role doesn’t have.'
