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
 * Admin › Users (/admin/users): people in the organization, from `/user/admin/list`, with search and
 * role / status filters. Each row has one "⋯" Actions menu: view, edit, change username, reset
 * password, deactivate and delete, using the same pages and dialogs as the user's page. Edits need
 * `user:edit`, deleting `user:delete`; adding needs `user:create` + `user:role:view`.
 */

import { AtSign, Ban, Eye, KeyRound, MoreHorizontal, Pencil, Trash2, UserPlus } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { Suspense, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge } from '@/components/Badge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { DropdownMenu } from '@/components/DropdownMenu'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/form/SearchInput'
import { Select } from '@/components/form/Select'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { Avatar, TwoFactor, UserDeactivateImpact, UserDeleteImpact } from '@/pages/admin/users/UserDetails'
import { ROUTES, userEditPath, userPath } from '@/constants/routes'
import { useOrgInfo } from '@/hooks/useAccount'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useRoleOptions } from '@/hooks/useRoles'
import { useAdminUsers, useDeactivateUser, useDeleteUser } from '@/hooks/useUsers'
import { currentUserAtom } from '@/store/session'
import { type AdminUser } from '@/types/user'
import { usePolicyLookup } from '@/hooks/useAccessPolicies'
import { NOT_SELF } from '@/constants/permissions'
import { lastSignIn } from '@/utils/user'
import { errorStatus } from '@/utils/apiError'
import { lazyNamed } from '@/utils/lazyNamed'
import { MENU_ITEM_CLASS } from '@/constants/styles'
import { cn } from '@/utils/cn'

// the dialogs bring react-hook-form and yup, which the table doesn't need until one opens
const RenameUserDialog = lazyNamed(() => import('@/pages/admin/users/UserActionDialogs'), 'RenameUserDialog')
const ResetPasswordDialog = lazyNamed(() => import('@/pages/admin/users/UserActionDialogs'), 'ResetPasswordDialog')

/** Account actions from a row's Actions menu that open a dialog. */
type RowAction = { kind: 'rename' | 'password' | 'deactivate'; user: AdminUser }

const MenuSeparator = () => <div className="my-1 border-t border-border" role="separator" />

/**
 * One item in a row's Actions menu. With a `disabledReason` it is greyed out, explains why on hover,
 * is skipped by the arrow keys, and clicking it keeps the menu open.
 */
const MenuItem = ({
  icon,
  danger,
  disabledReason,
  onSelect,
  children,
}: {
  icon: ReactNode
  danger?: boolean
  disabledReason?: string | null
  onSelect: () => void
  children: ReactNode
}) => (
  <button
    type="button"
    role="menuitem"
    className={cn(
      MENU_ITEM_CLASS,
      disabledReason
        ? 'cursor-not-allowed opacity-50 hover:!bg-transparent hover:!text-text-muted'
        : danger && 'hover:!text-danger focus-visible:!text-danger',
    )}
    aria-disabled={!!disabledReason}
    title={disabledReason ?? undefined}
    onClick={(e) => {
      if (disabledReason) {
        e.stopPropagation() // nothing happened, so the menu stays open
        return
      }
      onSelect()
    }}
  >
    {icon}
    {children}
  </button>
)

/** Users table with search and role / status filters; a user's name opens their page. */
export const AdminUsersPage = () => {
  const canView = useHasPermissions('user:view')
  const { data: users, isLoading, error } = useAdminUsers()
  const { roles, roleName } = useRoleOptions()
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [deleting, setDeleting] = useState<AdminUser | null>(null)
  const [rowAction, setRowAction] = useState<RowAction | null>(null)
  const closeRowAction = () => setRowAction(null)
  const policyOf = usePolicyLookup()
  const me = useAtomValue(currentUserAtom)
  const canCreate = useHasPermissions('user:view', 'user:create', 'user:role:view')
  const canEdit = useHasPermissions('user:view', 'user:edit')
  const canDelete = useHasPermissions('user:view', 'user:delete')
  const { data: org } = useOrgInfo()
  const seatsFull = !!org && org.users.current >= org.users.limit
  const { mutateAsync: remove } = useDeleteUser()
  const { mutateAsync: deactivate } = useDeactivateUser()
  const navigate = useNavigate()

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase()
    return (users ?? []).filter(
      (u) =>
        (!q || `${u.displayName} ${u.userName} ${u.primaryEmail}`.toLowerCase().includes(q)) &&
        (roleFilter === 'all' || String(u.roleId) === roleFilter) &&
        (statusFilter === 'all' || (statusFilter === 'active') === u.isActive),
    )
  }, [users, search, roleFilter, statusFilter])

  const header = (
    <PageHeader
      title="Users"
      actions={
        canView &&
        canCreate && (
          <LoadingButton
            icon={<UserPlus size={15} />}
            disabled={seatsFull}
            title={seatsFull ? `Your plan's ${org?.users.limit} seats are all in use.` : undefined}
            onClick={() => navigate(ROUTES.adminUserNew)}
          >
            Add user
          </LoadingButton>
        )
      }
    />
  )

  /**
   * Everything for one user in a single "Actions" menu: View, Edit, Change username, Reset password,
   * Deactivate (only while active) and Delete. Same rules as the user's page: edits need `user:edit`,
   * Delete `user:delete`, nothing but View applies to yourself, and no password reset while inactive.
   */
  const rowActions = (user: AdminUser) => {
    const isMe = user.userId === me?.userId
    const notSelf = isMe ? NOT_SELF : null
    return (
      <div className="flex justify-end">
        <DropdownMenu
          label={`Actions for ${user.displayName}`}
          menuLabel="Actions"
          trigger={<MoreHorizontal size={16} />}
          chevron={false}
          triggerClassName="border-transparent bg-transparent !text-signal hover:!bg-signal/10"
          widthClassName="w-48"
          floating
        >
          <MenuItem icon={<Eye size={14} />} onSelect={() => navigate(userPath(user.userId))}>
            View
          </MenuItem>
          {canEdit && (
            <>
              <MenuItem icon={<Pencil size={14} />} disabledReason={notSelf} onSelect={() => navigate(userEditPath(user.userId))}>
                Edit
              </MenuItem>
              <MenuSeparator />
              <MenuItem
                icon={<AtSign size={14} />}
                disabledReason={notSelf}
                onSelect={() => setRowAction({ kind: 'rename', user })}
              >
                Change username
              </MenuItem>
              <MenuItem
                icon={<KeyRound size={14} />}
                disabledReason={notSelf ?? (user.isActive ? null : 'Activate this user before resetting their password.')}
                onSelect={() => setRowAction({ kind: 'password', user })}
              >
                Reset password
              </MenuItem>
            </>
          )}
          {((canEdit && user.isActive) || canDelete) && <MenuSeparator />}
          {canEdit && user.isActive && (
            <MenuItem
              icon={<Ban size={14} />}
              danger
              disabledReason={notSelf}
              onSelect={() => setRowAction({ kind: 'deactivate', user })}
            >
              Deactivate
            </MenuItem>
          )}
          {canDelete && (
            <MenuItem
              icon={<Trash2 size={14} />}
              danger
              disabledReason={isMe ? "You can't delete yourself." : null}
              onSelect={() => setDeleting(user)}
            >
              Delete
            </MenuItem>
          )}
        </DropdownMenu>
      </div>
    )
  }

  if (!canView || errorStatus(error) === 403)
    return (
      <div className="flex flex-col gap-6">
        {header}
        <p className="text-sm text-text-muted">
          You need the “View users” permission (user:view) to see the people in your organization.
        </p>
      </div>
    )

  return (
    <div className="flex flex-col gap-6">
      {header}

      {isLoading ? (
        <TableSkeleton rows={6} columns={5} />
      ) : error ? (
        <p className="text-sm text-text-muted">Couldn't load users: {error.message}</p>
      ) : (
        <>
          <section className="min-w-0 rounded-xl border border-border bg-surface-raised p-5">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search name, username or email"
                className="min-w-56 flex-1"
              />
              <Select aria-label="Role" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="w-40">
                <option value="all">All roles</option>
                {roles?.map((r) => (
                  <option key={r.roleId} value={r.roleId}>
                    {r.roleName}
                  </option>
                ))}
              </Select>
              <Select aria-label="Status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-36">
                <option value="all">Any status</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>

            {!visible.length ? (
              <p className="py-10 text-center text-sm text-text-muted">
                {users?.length ? 'No users match these filters.' : 'No users yet.'}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] border-collapse text-left">
                  <thead>
                    <tr className="text-xs tracking-wide text-text-muted uppercase">
                      <th className="pb-2 font-medium">User</th>
                      <th className="pb-2 font-medium">Role</th>
                      <th className="pb-2 font-medium">2FA</th>
                      <th className="pb-2 font-medium">Status</th>
                      <th className="pb-2 font-medium">Last sign-in</th>
                      <th className="pb-2 font-medium">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((user) => (
                      <tr key={user.userId} className="border-t border-border">
                        <td className="py-3 pl-2">
                          <div className="flex items-center gap-3">
                            <Avatar name={user.displayName} />
                            <div className="min-w-0">
                              <Link
                                to={userPath(user.userId)}
                                className="block truncate text-sm font-medium text-text hover:text-signal hover:underline"
                              >
                                {user.displayName}
                              </Link>
                              <p className="truncate text-xs text-text-muted">
                                @{user.userName} · {user.primaryEmail}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 text-sm text-text">{roleName(user.roleId)}</td>
                        <td className="py-3">
                          <TwoFactor user={user} />
                        </td>
                        <td className="py-3">
                          <div className="flex flex-wrap gap-1">
                            <Badge tone={user.isActive ? 'signal' : 'neutral'}>{user.isActive ? 'Active' : 'Inactive'}</Badge>
                            {!user.isEmailVerified && <Badge tone="warning">Email unverified</Badge>}
                            {user.accessPolicyId !== null && (
                              <Badge tone="accent">{policyOf(user.accessPolicyId)?.policyName}</Badge>
                            )}
                          </div>
                        </td>
                        <td className="py-3 text-sm text-text-muted">{lastSignIn(user)}</td>
                        <td className="py-3 pr-2">{rowActions(user)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <ConfirmDialog
            open={deleting !== null}
            title="Delete user"
            confirmLabel="Delete user"
            successMessage={deleting ? `Deleted ${deleting.displayName}.` : ''}
            onConfirm={() => (deleting ? remove(deleting.userId) : Promise.resolve())}
            onClose={() => setDeleting(null)}
          >
            {deleting && <UserDeleteImpact user={deleting} />}
          </ConfirmDialog>

          <Suspense fallback={null}>
            {rowAction?.kind === 'rename' && <RenameUserDialog user={rowAction.user} onClose={closeRowAction} />}
            {rowAction?.kind === 'password' && <ResetPasswordDialog user={rowAction.user} onClose={closeRowAction} />}
          </Suspense>
          <ConfirmDialog
            open={rowAction?.kind === 'deactivate'}
            title="Deactivate user"
            confirmLabel="Deactivate"
            successMessage={rowAction ? `Deactivated ${rowAction.user.displayName}.` : ''}
            onConfirm={() => (rowAction ? deactivate(rowAction.user.userId) : Promise.resolve())}
            onClose={closeRowAction}
          >
            {rowAction && <UserDeactivateImpact user={rowAction.user} />}
          </ConfirmDialog>
        </>
      )}
    </div>
  )
}
