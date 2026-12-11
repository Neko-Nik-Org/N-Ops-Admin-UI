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
 * Access › Policies › one policy (/policies/:policyId): its commands, SSH, metrics and every
 * module's actions, edited as a draft and saved at once (only the parts that changed are sent).
 */

import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { PageToolbar } from '@/components/PageToolbar'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { noServerPolicy } from '@/constants/permissions'
import { ROUTES } from '@/constants/routes'
import { useCommands } from '@/hooks/useCommands'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { useSaveServerPolicy, useServerPolicy, useServerPolicyCommands } from '@/hooks/useServerPolicies'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import type { PolicyCommandRule, ServerPolicy, ServerPolicyModules, ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { formatDateTime, formatRelative } from '@/utils/format'
import { policyIssues, sameCommands } from '@/utils/serverPolicy'
import { PolicySettingsForm } from '../PolicySettingsForm'
import { DeletePolicyDialog, EditPolicyInfoDialog } from './PolicyAdminDialogs'

/** Just the module settings; approval only counts while SSH is on, as the API stores one value for both. */
const modulesOf = ({ actions, ssh, sshApproval, metrics, folders, logPaths }: ServerPolicyModules): ServerPolicyModules => ({
  actions,
  ssh,
  sshApproval: ssh && sshApproval,
  metrics,
  folders,
  logPaths,
})

const same = (a: ServerPolicyModules, b: ServerPolicyModules) => JSON.stringify(modulesOf(a)) === JSON.stringify(modulesOf(b))

const crumbs = (name: string) => [{ label: 'Policies', to: ROUTES.serverPolicies }, { label: name }]

const COMMANDS_UNREAD = "This policy's commands couldn't be read, so they can't be changed here. Everything else can."

const PolicyEditor = ({
  policy,
  rules,
  rulesError,
}: {
  policy: ServerPolicy
  /** The per-command rules; null when they couldn't be read. */
  rules: Record<number, PolicyCommandRule> | null
  rulesError?: string
}) => {
  const saved: ServerPolicySettings = { ...modulesOf(policy), commandMode: policy.commandMode, commands: rules ?? {} }
  const [draft, setDraft] = useState(saved)
  const [dialog, setDialog] = useState<'info' | 'delete' | null>(null)
  const navigate = useNavigate()
  const { data: library } = useCommands()
  const save = useSaveServerPolicy()
  const dirty = !same(draft, saved) || (!!rules && !sameCommands(draft, saved))
  useUnsavedChangesWarning(dirty)
  const issue = policyIssues(draft)[0]
  const canEdit = useHasPlannedPermissions('policy:sa:view', 'policy:sa:edit')
  const canDelete = useHasPlannedPermissions('policy:sa:view', 'policy:sa:delete')
  // unread commands are left out, so saving never overwrites them with an empty list
  const withoutCommands = ({ commandMode: _m, commands: _c, ...rest }: ServerPolicySettings) => rest

  const onSave = async () => {
    if (issue) return
    try {
      await save.mutateAsync(
        rules
          ? { policyId: policy.policyId, saved, draft }
          : { policyId: policy.policyId, saved: withoutCommands(saved), draft: withoutCommands(draft) },
      )
      toast.success(`Saved ${policy.name}.`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageToolbar
        crumbs={crumbs(policy.name)}
        back={ROUTES.serverPolicies}
        actions={
          <>
            <LoadingButton
              size="sm"
              variant="secondary"
              icon={<Pencil size={14} />}
              onClick={() => setDialog('info')}
              disabled={!canEdit}
              title={canEdit ? undefined : noServerPolicy('edit')}
            >
              Edit name and description
            </LoadingButton>
            <LoadingButton
              size="sm"
              variant="ghost"
              className="text-danger"
              icon={<Trash2 size={14} />}
              onClick={() => setDialog('delete')}
              disabled={!canDelete}
              title={canDelete ? undefined : noServerPolicy('delete')}
            >
              Delete
            </LoadingButton>
          </>
        }
      />
      <EditPolicyInfoDialog policy={policy} open={dialog === 'info'} onClose={() => setDialog(null)} />
      <DeletePolicyDialog
        policy={policy}
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        onDeleted={() => navigate(ROUTES.serverPolicies)}
      />

      <div className="flex flex-col gap-1">
        <PageHeader title={policy.name} />
        {policy.description && <p className="text-sm text-text-muted">{policy.description}</p>}
        <p className="text-xs text-text-muted">
          Created <span title={formatDateTime(policy.createdAt)}>{formatRelative(policy.createdAt)}</span> · updated{' '}
          <span title={formatDateTime(policy.updatedAt)}>{formatRelative(policy.updatedAt)}</span>
        </p>
      </div>

      {!canEdit && (
        <p role="note" className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-text-muted">
          You can look but not change this policy. {noServerPolicy('edit')}
        </p>
      )}

      <PolicySettingsForm
        value={draft}
        onChange={(next) => setDraft({ ...next, sshApproval: next.ssh && next.sshApproval })}
        commands={library ?? []}
        disabled={!canEdit}
        commandsLocked={rules ? undefined : COMMANDS_UNREAD}
        commandsError={rulesError}
      />

      {/* stays in view at the bottom while scrolling the long page */}
      {canEdit && (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border bg-surface-raised/95 px-4 py-3 shadow-lg backdrop-blur">
          <span
            role="status"
            className={cn(
              'mr-auto flex items-center gap-1.5 text-xs',
              dirty && issue ? 'text-danger' : dirty ? 'text-warning' : 'text-signal',
            )}
          >
            <span
              aria-hidden="true"
              className={cn('size-1.5 shrink-0 rounded-full', dirty && issue ? 'bg-danger' : dirty ? 'bg-warning' : 'bg-signal')}
            />
            {dirty && issue ? `Can't save: ${issue.message}` : dirty ? 'Unsaved changes' : 'Saved'}
          </span>
          <LoadingButton variant="secondary" disabled={!dirty || save.isPending} onClick={() => setDraft(saved)}>
            Discard
          </LoadingButton>
          <LoadingButton disabled={!dirty || !!issue} loading={save.isPending} onClick={onSave}>
            Save policy
          </LoadingButton>
        </div>
      )}
    </div>
  )
}

export const ServerPolicyDetailPage = () => {
  const policyId = Number(useParams<{ policyId: string }>().policyId)
  const { data: policy, isLoading, error } = useServerPolicy(policyId)
  const rules = useServerPolicyCommands(policyId)

  if (isLoading || rules.isLoading)
    return (
      <div className="flex flex-col gap-5">
        <PageToolbar crumbs={crumbs('…')} back={ROUTES.serverPolicies} />
        <TableSkeleton rows={8} />
      </div>
    )
  if (error || !policy)
    return (
      <div className="flex flex-col gap-5">
        <PageToolbar crumbs={crumbs('Not found')} back={ROUTES.serverPolicies} />
        <p className="text-sm text-danger">{error?.message ?? 'That policy no longer exists.'}</p>
      </div>
    )
  return <PolicyEditor key={policy.policyId} policy={policy} rules={rules.data ?? null} rulesError={rules.error?.message} />
}
