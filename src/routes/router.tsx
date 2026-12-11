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
 * Client-side route table.
 *
 * Public routes (login, 2FA, forgot password, invite) are wrapped in RequireGuest; everything else
 * is rendered inside the AppShell layout behind RequireAuth.
 */

import { Suspense, useEffect, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { RequireAuth, RequireGuest, RequireSecuritySetup } from './guards'
import { AppShell } from '@/components/AppShell'
import { APP_PAGES, ROUTES, VAULT_REDIRECTS } from '@/constants/routes'
import { useForgetSuperAdminKeyElsewhere } from '@/store/adminKey'
import {
  AccountProfilePage,
  AccountSecurityPage,
  AccountDevicesPage,
  AccountOrganizationPage,
  AccessPolicyDetailPage,
  AccessPolicyFormPage,
  AdminAccessPoliciesPage,
  AdminApiKeysPage,
  AdminAuditLogsPage,
  AdminInvitationsPage,
  AdminRolesPage,
  RoleDetailPage,
  UserDetailPage,
  UserFormPage,
  InvitationDetailPage,
  InvitationFormPage,
  ApiKeyDetailPage,
  ApiKeyFormPage,
  RoleFormPage,
  AdminUsersPage,
  ComingSoonPage,
  ForgotPasswordPage,
  InvitePage,
  LoginPage,
  NotFoundPage,
  preloadLinksOnIntent,
  OrganizationDetailPage,
  OrganizationFormPage,
  OrganizationsPage,
  OverviewPage,
  SecuritySetupPage,
  SuperAdminShell,
  TagsPage,
  TwoFactorPage,
  VaultPage,
  VaultFilesPage,
  VaultSshPage,
  MyVaultPage,
  WorkflowDetailPage,
  WorkflowsPage,
  CommandLibraryPage,
  ServerPoliciesPage,
  ServerPolicyDetailPage,
  ServerPolicyNewPage,
  ApprovalsPage,
  CallsPage,
  GuestJoinPage,
} from './lazyPages'
import { AuthPageSkeleton } from '@/pages/auth/AuthShell/AuthPageSkeleton'

/** Sections that have a real page; every other sidebar section renders ComingSoonPage. */
const BUILT_PAGES: Partial<Record<string, ReactNode>> = {
  [ROUTES.overview]: <OverviewPage />,
  [ROUTES.tags]: <TagsPage />,
  [ROUTES.adminUsers]: <AdminUsersPage />,
  [ROUTES.adminInvitations]: <AdminInvitationsPage />,
  [ROUTES.adminApiKeys]: <AdminApiKeysPage />,
  [ROUTES.adminRoles]: <AdminRolesPage />,
  [ROUTES.adminAccessPolicies]: <AdminAccessPoliciesPage />,
  [ROUTES.adminAuditLogs]: <AdminAuditLogsPage />,
  [ROUTES.workflows]: <WorkflowsPage />,
  [ROUTES.serverPolicies]: <ServerPoliciesPage />,
  [ROUTES.commandLibrary]: <CommandLibraryPage />,
  [ROUTES.vaultFiles]: <VaultFilesPage />,
  [ROUTES.vaultSsh]: <VaultSshPage />,
  [ROUTES.myVault]: <MyVaultPage />,
  [ROUTES.approvals]: <ApprovalsPage />,
  [ROUTES.calls]: <CallsPage />,
}

/** Router-level effects that need the current location. */
const RouteEffects = () => {
  // the super-admin key never outlives the super-admin pages
  useForgetSuperAdminKeyElsewhere()
  return null
}

/** All application routes. Sections that are not built yet render ComingSoonPage. */
export const AppRouter = () => {
  // Hovering or focusing any in-app link starts loading that page's code
  useEffect(preloadLinksOnIntent, [])

  // No transitions: by default React Router switches pages inside React.startTransition, which keeps
  // the old page on screen (and hides the skeleton) until the new page's code has downloaded,
  // so a click looked like it did nothing. Switching at once shows the skeleton straight away.
  return (
    <BrowserRouter useTransitions={false}>
      <RouteEffects />
      {/* Skeleton while a page's code downloads (sign-in pages, not-found); AppShell has its own boundary so the sidebar stays put */}
      <Suspense fallback={<AuthPageSkeleton />}>
        <Routes>
          {/* Public, signed-out only */}
          <Route
            path={ROUTES.login}
            element={
              <RequireGuest>
                <LoginPage />
              </RequireGuest>
            }
          />
          <Route
            path={ROUTES.twoFactor}
            element={
              <RequireGuest>
                <TwoFactorPage />
              </RequireGuest>
            }
          />
          <Route
            path={ROUTES.forgotPassword}
            element={
              <RequireGuest>
                <ForgotPasswordPage />
              </RequireGuest>
            }
          />
          <Route
            path={ROUTES.invite}
            element={
              <RequireGuest>
                <InvitePage />
              </RequireGuest>
            }
          />
          {/* Public to anyone with the link, signed in or not: a broadcast's guest page */}
          <Route path={ROUTES.liveGuest} element={<GuestJoinPage />} />
          {/* Signed in, but the access policy requires 2FA setup first: the only page open until it's done */}
          <Route
            path={ROUTES.securitySetup}
            element={
              <RequireAuth>
                <SecuritySetupPage />
              </RequireAuth>
            }
          />
          {/* Authenticated area: sidebar + topbar layout around every page below */}
          <Route
            element={
              <RequireAuth>
                <RequireSecuritySetup>
                  <AppShell />
                </RequireSecuritySetup>
              </RequireAuth>
            }
          >
            {APP_PAGES.filter(({ path }) => path !== ROUTES.vault).map(({ path, title }) => (
              <Route key={path} path={path} element={BUILT_PAGES[path] ?? <ComingSoonPage title={title} />} />
            ))}
            {/* Vault: home, a project and its sections; older Vault URLs go to its home */}
            <Route path={ROUTES.vault} element={<VaultPage />} />
            <Route path={ROUTES.vaultProject} element={<VaultPage />} />
            <Route path={ROUTES.vaultSection} element={<VaultPage />} />
            <Route path={ROUTES.workflowDetail} element={<WorkflowDetailPage />} />
            <Route path={ROUTES.serverPolicyNew} element={<ServerPolicyNewPage />} />
            <Route path={ROUTES.serverPolicy} element={<ServerPolicyDetailPage />} />
            {/* Users, invitations and API keys: view, create and edit each have their own page */}
            <Route path={ROUTES.adminUserNew} element={<UserFormPage />} />
            <Route path={ROUTES.adminUser} element={<UserDetailPage />} />
            <Route path={ROUTES.adminUserEdit} element={<UserFormPage />} />
            <Route path={ROUTES.adminInvitationNew} element={<InvitationFormPage />} />
            <Route path={ROUTES.adminInvitation} element={<InvitationDetailPage />} />
            <Route path={ROUTES.adminApiKeyNew} element={<ApiKeyFormPage />} />
            <Route path={ROUTES.adminApiKey} element={<ApiKeyDetailPage />} />
            <Route path={ROUTES.adminApiKeyEdit} element={<ApiKeyFormPage />} />
            {/* Roles: view, create and edit each have their own page */}
            <Route path={ROUTES.adminRoleNew} element={<RoleFormPage />} />
            <Route path={ROUTES.adminRole} element={<RoleDetailPage />} />
            <Route path={ROUTES.adminRoleEdit} element={<RoleFormPage />} />
            {/* Access policies: view, create and edit each have their own page */}
            <Route path={ROUTES.adminAccessPolicyNew} element={<AccessPolicyFormPage />} />
            <Route path={ROUTES.adminAccessPolicy} element={<AccessPolicyDetailPage />} />
            <Route path={ROUTES.adminAccessPolicyEdit} element={<AccessPolicyFormPage />} />
            {VAULT_REDIRECTS.map((from) => (
              <Route key={from} path={from} element={<Navigate to={ROUTES.vault} replace />} />
            ))}
            {/* /admin on its own and the old Admin › Organization page (old links) open the organization from the profile menu */}
            <Route path={ROUTES.admin} element={<Navigate to={ROUTES.accountOrganization} replace />} />
            <Route path={ROUTES.adminOrganization} element={<Navigate to={ROUTES.accountOrganization} replace />} />
            {/* Account: profile, security, organization and devices, each its own page (from the profile menu) */}
            <Route path={ROUTES.account} element={<Navigate to={ROUTES.accountProfile} replace />} />
            <Route path={ROUTES.accountProfile} element={<AccountProfilePage />} />
            <Route path={ROUTES.accountSecurity} element={<AccountSecurityPage />} />
            <Route path={ROUTES.accountOrganization} element={<AccountOrganizationPage />} />
            <Route path={ROUTES.accountDevices} element={<AccountDevicesPage />} />
          </Route>
          {/* Super admin: its own layout and key prompt, open whether or not anyone is signed in */}
          <Route path={ROUTES.superAdmin} element={<SuperAdminShell />}>
            <Route index element={<OrganizationsPage />} />
            <Route path={ROUTES.superAdminOrganizationNew} element={<OrganizationFormPage />} />
            <Route path={ROUTES.superAdminOrganization} element={<OrganizationDetailPage />} />
            <Route path={ROUTES.superAdminOrganizationEdit} element={<OrganizationFormPage />} />
          </Route>
          {/* Anything unmatched */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
