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

/** Access › Policies (/policies): the server access policies, each opening its full view. */

import { Plus } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { noServerPolicy } from '@/constants/permissions'
import { ROUTES, serverPolicyPath } from '@/constants/routes'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { useServerPolicies } from '@/hooks/useServerPolicies'
import { preloadRoute } from '@/routes/lazyPages'
import { formatDateTime, formatRelative } from '@/utils/format'

export const ServerPoliciesPage = () => {
  const canCreate = useHasPlannedPermissions('policy:sa:view', 'policy:sa:create')
  const navigate = useNavigate()
  const { data: policies, isLoading, error } = useServerPolicies()

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Policies"
        description="What people may do on the servers each policy is attached to. Someone can act only when their role and the policy both allow it."
        actions={
          <LoadingButton
            icon={<Plus size={15} />}
            onClick={() => navigate(ROUTES.serverPolicyNew)}
            onPointerEnter={() => preloadRoute(ROUTES.serverPolicyNew)}
            disabled={!policies || !canCreate}
            title={canCreate ? undefined : noServerPolicy('create')}
          >
            New policy
          </LoadingButton>
        }
      />
      <section aria-label="Server policies" className="rounded-xl border border-border bg-surface-raised p-5">
        <h2 className="mb-4 font-semibold text-text">
          Server policies <span className="ml-1 text-sm font-normal text-text-muted">{policies?.length ?? ''}</span>
        </h2>
        {isLoading ? (
          <TableSkeleton rows={4} />
        ) : error ? (
          <p className="text-sm text-danger">Couldn't load policies: {error.message}</p>
        ) : !policies?.length ? (
          <p className="py-10 text-center text-sm text-text-muted">No server policies yet. Create one with New policy.</p>
        ) : (
          <div className="-mx-5 overflow-x-auto px-5">
            <table className="w-full min-w-[40rem] border-collapse text-left">
              <thead>
                <tr className="text-xs tracking-wide text-text-muted uppercase">
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Created</th>
                  <th className="pb-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {policies.map((p) => {
                  const to = serverPolicyPath(p.policyId)
                  return (
                    <tr
                      key={p.policyId}
                      tabIndex={0}
                      onClick={() => navigate(to)}
                      onPointerEnter={() => preloadRoute(to)}
                      onFocus={() => preloadRoute(to)}
                      onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && navigate(to)}
                      className="cursor-pointer border-t border-border outline-none hover:bg-ink/50 focus-visible:ring-1 focus-visible:ring-signal focus-visible:ring-inset"
                    >
                      <td className="py-3 pr-4">
                        <p className="font-mono text-sm font-medium text-text">{p.name}</p>
                        {p.description && <p className="line-clamp-2 text-xs text-text-muted">{p.description}</p>}
                      </td>
                      <td className="py-3 pr-4 text-sm whitespace-nowrap text-text-muted">
                        <span title={formatDateTime(p.createdAt)}>{formatRelative(p.createdAt)}</span>
                      </td>
                      <td className="py-3 text-sm whitespace-nowrap text-text-muted">
                        <span title={formatDateTime(p.updatedAt)}>{formatRelative(p.updatedAt)}</span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
