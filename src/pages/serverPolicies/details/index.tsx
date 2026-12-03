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
 * Access › Policies › one policy (/policies/:policyId): presets, commands, SSH and metrics, and every
 * module's actions, edited as a draft and saved at once. The side column summarises it and previews
 * what each role ends up with.
 */

import { Activity, Pencil, Terminal, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'react-toastify'
import { Badge } from '@/components/Badge'
import { LoadingButton } from '@/components/LoadingButton'
import { noServerPolicy } from '@/constants/permissions'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { PageHeader } from '@/components/PageHeader'
import { PageToolbar } from '@/components/PageToolbar'
import { Switch } from '@/components/form/Switch'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { ROUTES } from '@/constants/routes'
import { POLICY_MODULES, POLICY_PRESETS } from '@/constants/serverPolicy'
import { useCommands } from '@/hooks/useCommands'
import { useSaveServerPolicy, useServerPolicy } from '@/hooks/useServerPolicies'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import type { ServerPolicy, ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { applyPreset, currentPreset, policyIssues, presetName } from '@/utils/serverPolicy'
import { CommandsSection } from './CommandsSection'
import { ModuleCard } from './ModuleCard'
import { DeletePolicyDialog, EditPolicyBasicsDialog } from './PolicyAdminDialogs'
import { PolicyAside } from './PolicyAside'

const settingsOf = ({
  actions,
  commandMode,
  commands,
  ssh,
  sshApproval,
  metrics,
  fileUser,
  folders,
  logPaths,
}: ServerPolicy): ServerPolicySettings => ({
  actions,
  commandMode,
  commands,
  ssh,
  sshApproval,
  metrics,
  fileUser,
  folders,
  logPaths,
})

const same = (a: ServerPolicySettings, b: ServerPolicySettings) => JSON.stringify(a) === JSON.stringify(b)

const crumbs = (name: string) => [{ label: 'Policies', to: ROUTES.serverPolicies }, { label: name }]

const PolicyEditor = ({ policy }: { policy: ServerPolicy }) => {
  const saved = settingsOf(policy)
  const [draft, setDraft] = useState(saved)
  // accordion: at most one module card is open at a time
  const [open, setOpen] = useState<string | null>('files')
  const [dialog, setDialog] = useState<'basics' | 'delete' | null>(null)
  const navigate = useNavigate()
  const { data: library } = useCommands()
  const save = useSaveServerPolicy()
  const commands = (library ?? []).filter((c) => !c.archived)
  const dirty = !same(draft, saved)
  useUnsavedChangesWarning(dirty)
  const preset = currentPreset(draft)
  const issue = policyIssues(draft)[0]
  const change = (next: Partial<ServerPolicySettings>) => setDraft((d) => ({ ...d, ...next }))
  const canEdit = useHasPlannedPermissions('policy:server:edit')
  const canDelete = useHasPlannedPermissions('policy:server:delete')

  const onSave = async () => {
    if (issue) return
    try {
      await save.mutateAsync({ policyId: policy.policyId, settings: draft })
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
              onClick={() => setDialog('basics')}
              disabled={!canEdit}
              title={canEdit ? undefined : noServerPolicy('edit')}
            >
              Edit name and tag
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
      <EditPolicyBasicsDialog policy={policy} open={dialog === 'basics'} onClose={() => setDialog(null)} />
      <DeletePolicyDialog
        policy={policy}
        open={dialog === 'delete'}
        onClose={() => setDialog(null)}
        onDeleted={() => navigate(ROUTES.serverPolicies)}
      />

      <PageHeader title={policy.name} />

      {!canEdit && (
        <p role="note" className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-text-muted">
          You can look but not change this policy. {noServerPolicy('edit')}
        </p>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* a disabled fieldset turns every control inside it off when the role can’t edit; every module then shows open */}
        <fieldset disabled={!canEdit} className="flex min-w-0 flex-col gap-4">
          <section id="sec-presets" aria-labelledby="sec-presets-title" className="scroll-mt-20 flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 id="sec-presets-title" className="font-semibold text-text">
                Start from a preset
              </h2>
              <span className="text-xs text-text-muted">
                Now: <strong className="text-text">{presetName(preset)}</strong>
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {POLICY_PRESETS.map((p) => {
                const on = preset === p.key
                return (
                  <button
                    key={p.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => setDraft((d) => applyPreset(d, p.key))}
                    className={cn(
                      'flex flex-col gap-2 rounded-xl border bg-surface-raised p-4 text-left transition-shadow',
                      on ? 'border-signal/40 ring-3 ring-signal/10' : 'border-border hover:border-border-strong',
                    )}
                  >
                    <span className="flex items-center justify-between">
                      <span className="font-semibold text-text">{p.name}</span>
                      <span
                        aria-hidden="true"
                        className={cn('size-3.5 rounded-full border-2', on ? 'border-signal bg-signal' : 'border-border')}
                      />
                    </span>
                    <span className="text-xs text-text-muted">{p.description}</span>
                    <span className="flex flex-wrap gap-1.5">
                      {p.chips.map((c) => (
                        <Badge key={c}>{c}</Badge>
                      ))}
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <CommandsSection draft={draft} commands={commands} onChange={change} />

          <div id="sec-ssh" className="grid scroll-mt-20 gap-4 md:grid-cols-2">
            <section aria-label="SSH" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised px-5 py-4">
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-text-muted"
                >
                  <Terminal size={18} />
                </span>
                <Switch
                  label={<span className="font-semibold">SSH</span>}
                  description="Full interactive shell"
                  aria-label="Allow SSH"
                  checked={draft.ssh}
                  onChange={() => change({ ssh: !draft.ssh })}
                  className="flex-1"
                />
              </div>
              {draft.ssh && (
                <label className="flex items-center gap-2 text-sm text-text">
                  <input
                    type="checkbox"
                    checked={draft.sshApproval}
                    onChange={() => change({ sshApproval: !draft.sshApproval })}
                    className="accent-accent-secondary"
                  />
                  Each session needs approval
                </label>
              )}
              <span className="text-xs text-text-muted">Every session is logged and recorded. Always on.</span>
            </section>
            <section
              aria-label="Metrics"
              className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised px-5 py-4"
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-text-muted"
                >
                  <Activity size={18} />
                </span>
                <Switch
                  label={<span className="font-semibold">Metrics</span>}
                  description="Read-only, so just on or off"
                  aria-label="Allow metrics"
                  checked={draft.metrics}
                  onChange={() => change({ metrics: !draft.metrics })}
                  className="flex-1"
                />
              </div>
              <span className="text-xs text-text-muted">CPU, memory, swap, disks, disk IO, network and SMART health.</span>
            </section>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
            <h2 className="font-semibold text-text">Modules</h2>
            <span className="flex gap-3 text-xs text-text-muted">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-signal" />
                Allowed
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-accent-secondary" />
                Needs approval
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full bg-border-strong" />
                Off
              </span>
            </span>
          </div>
          {POLICY_MODULES.map((m) => (
            <ModuleCard
              key={m.key}
              module={m}
              draft={draft}
              open={!canEdit || open === m.key}
              onToggle={() => setOpen((o) => (o === m.key ? null : m.key))}
              onChange={change}
            />
          ))}
        </fieldset>

        <PolicyAside draft={draft} commands={commands} tagId={policy.tagId} />
      </div>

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

  if (isLoading)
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
  return <PolicyEditor key={policy.policyId} policy={policy} />
}
