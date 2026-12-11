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
 * Every route path in the app, plus the dashboard sections shown in the sidebar.
 * The router, Sidebar and Topbar all read from here, so a section is added or renamed in one place.
 */

import type { VaultSection } from '@/types/vault'
import {
  // Box,
  // ChartNoAxesColumn,
  FileText,
  House,
  Phone,
  KeyRound,
  LockKeyhole,
  Mail,
  // ScrollText,
  // Server,
  ShieldCheck,
  ShieldUser,
  SquareTerminal,
  Tag,
  Users,
  Vault,
  // Workflow,
  // Wrench,
  type LucideIcon,
} from 'lucide-react'

/** Route paths. Use these instead of writing paths inline. */
export const ROUTES = {
  overview: '/',
  /** Calls: history, transcripts, panic calls and broadcasts (mock preview). */
  calls: '/calls',
  /** Public guest page for a broadcast link, outside the admin. */
  liveGuest: '/live/:code',
  servers: '/servers',
  tools: '/tools',
  serviceManagement: '/service-management',
  postgres: '/service-management/postgres',
  vault: '/vault',
  /** A project; `/vault/:projectId/:section` opens one of its sections (env, configs, files …). */
  /** Org-wide files, outside any project. */
  vaultFiles: '/vault/files',
  /** Org-wide SSH keys, outside any project. */
  vaultSsh: '/vault/ssh-keys',
  vaultProject: '/vault/:projectId',
  vaultSection: '/vault/:projectId/:section',
  /** The signed-in user's private vault, encrypted on their device. */
  myVault: '/my-vault',
  approvals: '/approvals',
  /** Server policies; `/policies/:policyId` opens one, `/policies/new` creates one. */
  serverPolicies: '/policies',
  serverPolicyNew: '/policies/new',
  serverPolicy: '/policies/:policyId',
  commandLibrary: '/command-library',
  metrics: '/metrics',
  workflows: '/workflows',
  /** One workflow: its flow and runs. */
  workflowDetail: '/workflows/:workflowId',
  serviceLogs: '/service-logs',
  admin: '/admin',
  adminOrganization: '/admin/organization',
  adminUsers: '/admin/users',
  adminUserNew: '/admin/users/new',
  adminUser: '/admin/users/:userId',
  adminUserEdit: '/admin/users/:userId/edit',
  adminInvitations: '/admin/invitations',
  adminInvitationNew: '/admin/invitations/new',
  adminInvitation: '/admin/invitations/:invitationId',
  adminApiKeys: '/admin/api-keys',
  adminApiKeyNew: '/admin/api-keys/new',
  adminApiKey: '/admin/api-keys/:apiKeyId',
  adminApiKeyEdit: '/admin/api-keys/:apiKeyId/edit',
  adminRoles: '/admin/roles',
  /** New role; `?from=<id>` starts from a copy of that one (Duplicate). */
  adminRoleNew: '/admin/roles/new',
  adminRole: '/admin/roles/:roleId',
  adminRoleEdit: '/admin/roles/:roleId/edit',
  adminAccessPolicies: '/admin/access-policies',
  /** New policy; `?from=<id>` starts from a copy of that one (Duplicate). */
  adminAccessPolicyNew: '/admin/access-policies/new',
  adminAccessPolicy: '/admin/access-policies/:policyId',
  adminAccessPolicyEdit: '/admin/access-policies/:policyId/edit',
  tags: '/admin/tags',
  adminAuditLogs: '/admin/audit-logs',
  /** Redirects to the Profile page. */
  account: '/account',
  accountProfile: '/account/profile',
  accountSecurity: '/account/security',
  accountOrganization: '/account/organization',
  accountDevices: '/account/devices',
  /** Forced 2FA setup required by the user's access policy; outside the app shell. */
  securitySetup: '/security-setup',
  login: '/login',
  twoFactor: '/login/verify-2fa',
  forgotPassword: '/login/forgot-password',
  /** Accept an invitation; the emailed link is `/invite?code=<base64 JSON>`. */
  invite: '/invite',
  /**
   * Super admin (all organizations), behind the API's admin key rather than a user's sign-in.
   * Deliberately not linked from anywhere in the app.
   */
  superAdmin: '/super-admin',
  superAdminOrganizationNew: '/super-admin/organizations/new',
  superAdminOrganization: '/super-admin/organizations/:organizationId',
  superAdminOrganizationEdit: '/super-admin/organizations/:organizationId/edit',
} as const

/** URL of one user's page. */
export const userPath = (userId: number) => ROUTES.adminUser.replace(':userId', String(userId))

/** URL of the page that edits one user. */
export const userEditPath = (userId: number) => ROUTES.adminUserEdit.replace(':userId', String(userId))

/** URL of one invitation's page. */
export const invitationPath = (invitationId: number) => ROUTES.adminInvitation.replace(':invitationId', String(invitationId))

/** URL of one API key's page. */
export const apiKeyPath = (apiKeyId: number) => ROUTES.adminApiKey.replace(':apiKeyId', String(apiKeyId))

/** URL of the page that edits one API key. */
export const apiKeyEditPath = (apiKeyId: number) => ROUTES.adminApiKeyEdit.replace(':apiKeyId', String(apiKeyId))

/** URL of one role's page. */
export const rolePath = (roleId: number) => ROUTES.adminRole.replace(':roleId', String(roleId))

/** URL of the page that edits one role. */
export const roleEditPath = (roleId: number) => ROUTES.adminRoleEdit.replace(':roleId', String(roleId))

/** URL of the new-role page, optionally starting from a copy of another role. */
export const newRolePath = (fromRoleId?: number) =>
  fromRoleId === undefined ? ROUTES.adminRoleNew : `${ROUTES.adminRoleNew}?from=${fromRoleId}`

/** URL of one access policy's page. */
export const accessPolicyPath = (policyId: number) => ROUTES.adminAccessPolicy.replace(':policyId', String(policyId))

/** URL of the page that edits one access policy. */
export const accessPolicyEditPath = (policyId: number) => ROUTES.adminAccessPolicyEdit.replace(':policyId', String(policyId))

/** URL of one server policy's page. */
export const serverPolicyPath = (policyId: number) => ROUTES.serverPolicy.replace(':policyId', String(policyId))

/** URL of the new-policy page, optionally starting from a copy of another policy. */
export const newAccessPolicyPath = (fromPolicyId?: number) =>
  fromPolicyId === undefined ? ROUTES.adminAccessPolicyNew : `${ROUTES.adminAccessPolicyNew}?from=${fromPolicyId}`

/** URL of one organization in the super-admin pages. */
export const superAdminOrganizationPath = (organizationId: string) =>
  ROUTES.superAdminOrganization.replace(':organizationId', encodeURIComponent(organizationId))

/** URL of the page that edits one organization, optionally opened at one of its sections. */
export const superAdminOrganizationEditPath = (organizationId: string, section?: 'name' | 'limits' | 'profile' | 'billing') =>
  `${ROUTES.superAdminOrganizationEdit.replace(':organizationId', encodeURIComponent(organizationId))}${section ? `#${section}` : ''}`

/** A routed page reached from the sidebar. */
export interface AppPage {
  path: string
  title: string
}

/** A sidebar link: a routed page with its icon. */
export interface AppNavItem extends AppPage {
  icon: LucideIcon
  /** Paths under `path` that have their own link, so this one isn't highlighted there. */
  exclude?: readonly string[]
}

/** A block of sidebar links under an optional small uppercase heading. */
export interface AppNavSection {
  heading?: string
  items: readonly AppNavItem[]
}

/**
 * Sidebar sections, in display order. Entries still commented out have no working API yet;
 * uncomment them (and their icon import) once they do.
 */
export const APP_NAV: readonly AppNavSection[] = [
  {
    items: [
      { path: ROUTES.overview, title: 'Home', icon: House },
      { path: ROUTES.calls, title: 'Calls', icon: Phone },
    ],
  },
  // {
  //   heading: 'Infrastructure',
  //   items: [
  //     { path: ROUTES.servers, title: 'Servers', icon: Server },
  //     { path: ROUTES.postgres, title: 'Services', icon: Box },
  //     { path: ROUTES.metrics, title: 'Metrics', icon: ChartNoAxesColumn },
  //     { path: ROUTES.serviceLogs, title: 'Logs', icon: FileText },
  //   ],
  // },
  // {
  //   heading: 'Automation',
  //   items: [
  //     { path: ROUTES.workflows, title: 'Workflows', icon: Workflow },
  //     { path: ROUTES.tools, title: 'Tools', icon: Wrench },
  //   ],
  // },
  {
    heading: 'Security',
    items: [{ path: ROUTES.approvals, title: 'Approvals', icon: ShieldCheck }],
  },
  {
    heading: 'Vault',
    items: [
      // the project pages sit under Projects; Files and SSH keys are org-wide pages of their own
      { path: ROUTES.vault, title: 'Projects', icon: Vault, exclude: [ROUTES.vaultFiles, ROUTES.vaultSsh] },
      { path: ROUTES.vaultFiles, title: 'Files', icon: FileText },
      { path: ROUTES.vaultSsh, title: 'SSH keys', icon: SquareTerminal },
      { path: ROUTES.myVault, title: 'My vault', icon: LockKeyhole },
    ],
  },
  {
    heading: 'Access',
    items: [
      { path: ROUTES.serverPolicies, title: 'Policies', icon: ShieldCheck },
      { path: ROUTES.commandLibrary, title: 'Command library', icon: SquareTerminal },
      // who may sign in, and how (2FA, IP ranges); separate from what they may do on servers
      { path: ROUTES.adminAccessPolicies, title: 'Sign-in policies', icon: ShieldUser },
    ],
  },
  {
    heading: 'Organization',
    items: [
      { path: ROUTES.adminUsers, title: 'Users', icon: Users },
      { path: ROUTES.adminInvitations, title: 'Invitations', icon: Mail },
      // { path: ROUTES.adminApiKeys, title: 'API keys', icon: KeyRound },
      { path: ROUTES.adminRoles, title: 'Roles', icon: KeyRound },
      { path: ROUTES.tags, title: 'Tags', icon: Tag },
      // { path: ROUTES.adminAuditLogs, title: 'Audit log', icon: ScrollText },
    ],
  },
]

/** Older Vault URLs (tabs and pages from before projects had their own page), kept working by sending them to the Vault home. */
export const VAULT_REDIRECTS: readonly string[] = [
  '/vault/env',
  '/vault/conf',
  '/vault/notes',
  '/vault/keys',
  '/vault/config-files',
]

/** Every routed sidebar page, in display order. */
export const APP_PAGES: readonly AppNavItem[] = APP_NAV.flatMap((s) => s.items)

/** Breadcrumb trail for each signed-in route, e.g. ['Vault', 'Keys store'] (the sidebar pages plus Account). */
export const PAGE_TITLES: Readonly<Record<string, readonly string[]>> = {
  ...Object.fromEntries(APP_NAV.flatMap((s) => s.items.map((p) => [p.path, s.heading ? [s.heading, p.title] : [p.title]]))),
  [ROUTES.accountProfile]: ['Account', 'Profile'],
  [ROUTES.accountSecurity]: ['Account', 'Security'],
  [ROUTES.accountOrganization]: ['Account', 'Organization'],
  [ROUTES.accountDevices]: ['Account', 'Devices'],
}

/**
 * Breadcrumb trail for a URL: an exact match, else the sidebar page it sits under (e.g. a Vault
 * folder like /vault/3/env shows "Security › Vault", whose own address bar shows the rest).
 */
export const pageTrail = (pathname: string): readonly string[] => {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname]
  const page = APP_PAGES.find((p) => p.path !== ROUTES.overview && pathname.startsWith(`${p.path}/`))
  return page ? PAGE_TITLES[page.path] : []
}

/** URL of a place in the Vault: its home, a project (opens on its variables), or one section of a project. */
export const vaultPath = (projectId?: number, section?: VaultSection) =>
  projectId === undefined ? ROUTES.vault : section ? `${ROUTES.vault}/${projectId}/${section}` : `${ROUTES.vault}/${projectId}`

export const workflowPath = (workflowId?: number) =>
  workflowId === undefined ? ROUTES.workflows : `${ROUTES.workflows}/${workflowId}`
