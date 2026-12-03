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

/** Access › Policies (/policies): the server policies, each opening its full view. */

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/Badge'
import { LoadingButton } from '@/components/LoadingButton'
import { noServerPolicy } from '@/constants/permissions'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { PageHeader } from '@/components/PageHeader'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { serverPolicyPath } from '@/constants/routes'
import { useServerPolicies } from '@/hooks/useServerPolicies'
import { useTagOptions } from '@/hooks/useTagOptions'
import { preloadRoute } from '@/routes/lazyPages'
import { formatDateTime, formatRelative } from '@/utils/format'
import { countActions, currentPreset, presetName } from '@/utils/serverPolicy'
import { NewPolicyDialog } from './NewPolicyDialog'

const COMMANDS = { block: 'Blocked', selected: 'Selected', all: 'All' } as const

export const ServerPoliciesPage = () => {
  const canCreate = useHasPlannedPermissions('policy:server:create')
  const navigate = useNavigate()
  const { data: policies, isLoading, error } = useServerPolicies()
  const { tagName } = useTagOptions()
  const [creating, setCreating] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Policies"
        mock
        description="What people may do on the servers each policy is attached to. Someone can act only when their role and the policy both allow it."
        actions={
          <LoadingButton
            icon={<Plus size={15} />}
            onClick={() => setCreating(true)}
            disabled={!policies || !canCreate}
            title={canCreate ? undefined : noServerPolicy('create')}
          >
            New policy
          </LoadingButton>
        }
      />
      <NewPolicyDialog
        open={creating}
        policies={policies ?? []}
        onClose={() => setCreating(false)}
        onCreated={(p) => {
          setCreating(false)
          navigate(serverPolicyPath(p.policyId))
        }}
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
            <table className="w-full min-w-[48rem] border-collapse text-left">
              <thead>
                <tr className="text-xs tracking-wide text-text-muted uppercase">
                  <th className="pb-2 font-medium">Name</th>
                  <th className="pb-2 font-medium">Tag</th>
                  <th className="pb-2 font-medium">Preset</th>
                  <th className="pb-2 font-medium">Commands</th>
                  <th className="pb-2 font-medium">SSH</th>
                  <th className="pb-2 font-medium">Module actions</th>
                  <th className="pb-2 font-medium">Updated</th>
                </tr>
              </thead>
              <tbody>
                {policies.map((p) => {
                  const counts = countActions(p)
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
                        <p className="text-xs text-text-muted">
                          {p.servers.length} server{p.servers.length === 1 ? '' : 's'}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        <Badge tone="accent" mono>
                          {tagName(p.tagId)}
                        </Badge>
                      </td>
                      <td className="py-3 pr-4 text-sm text-text">{presetName(currentPreset(p))}</td>
                      <td className="py-3 pr-4 text-sm text-text-muted">{COMMANDS[p.commandMode]}</td>
                      <td className="py-3 pr-4 text-sm text-text-muted">
                        {!p.ssh ? 'Off' : p.sshApproval ? 'With approval' : 'Allowed'}
                      </td>
                      <td className="py-3 pr-4 text-xs whitespace-nowrap text-text-muted">
                        <span className="text-signal">{counts.allowed} allowed</span> ·{' '}
                        <span className="text-accent-secondary">{counts.approval} approval</span> · {counts.off} off
                      </td>
                      <td className="py-3 text-sm whitespace-nowrap text-text-muted">
                        <span title={formatDateTime(p.updatedAt)}>{formatRelative(p.updatedAt)}</span>
                        <p className="text-xs">{p.updatedBy}</p>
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
