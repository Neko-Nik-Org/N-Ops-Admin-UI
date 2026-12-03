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
 * Security › Approvals (/approvals): requests to run a command, a module action or an SSH session
 * that a policy marks "needs approval" (Command & SSH Access Rules A1–A7). Each shows who asked,
 * the server, exactly what runs and as whom, and why. Approvers say yes or no; nobody decides their
 * own request, and one nobody decides expires after 30 minutes.
 */

import { useAtomValue } from 'jotai'
import moment from 'moment'
import { Check, Clock, KeyRound, SquareTerminal, Terminal, X } from 'lucide-react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { toast } from 'react-toastify'
import { Badge } from '@/components/Badge'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { SegmentedControl } from '@/components/SegmentedControl'
import { FormField } from '@/components/form/FormField'
import { Textarea } from '@/components/form/Textarea'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { APPROVAL_TTL_MINUTES, DENY_NOTE_MAX_LENGTH } from '@/constants/approvals'
import { useApprovals, useApproveRequest, useDenyRequest } from '@/hooks/useApprovals'
import { useTagOptions } from '@/hooks/useTagOptions'
import { currentUserAtom } from '@/store/session'
import type { ApprovalKind, ApprovalRequest, ApprovalStatus } from '@/types/approval'
import { formatDateTime, formatRelative } from '@/utils/format'

const KINDS: Record<ApprovalKind, { label: string; icon: ReactNode }> = {
  command: { label: 'Command', icon: <SquareTerminal size={14} aria-hidden="true" /> },
  action: { label: 'Module action', icon: <KeyRound size={14} aria-hidden="true" /> },
  ssh: { label: 'SSH session', icon: <Terminal size={14} aria-hidden="true" /> },
}

const STATUS: Record<ApprovalStatus, { label: string; tone: 'signal' | 'danger' | 'warning' | 'neutral' }> = {
  pending: { label: 'Waiting', tone: 'warning' },
  approved: { label: 'Approved', tone: 'signal' },
  denied: { label: 'Denied', tone: 'danger' },
  expired: { label: 'Expired', tone: 'neutral' },
}

/** One line saying what runs, for the history table. */
const summary = (r: ApprovalRequest) =>
  r.kind === 'command'
    ? r.argv!.join(' ')
    : r.kind === 'ssh'
      ? `SSH as ${r.linuxUser}`
      : `${r.module} · ${r.action}${r.target ? ` · ${r.target}` : ''}`

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-xs text-text-muted">{label}</dt>
    <dd className="min-w-0 text-sm text-text">{children}</dd>
  </>
)

/** Exactly what runs (A3): the argv one argument per chip, the module action, or the SSH login. */
const WhatRuns = ({ r }: { r: ApprovalRequest }) => {
  if (r.kind === 'command')
    return (
      <ol aria-label="Exact arguments" className="flex flex-wrap gap-1.5">
        {r.argv!.map((arg, i) => (
          <li key={i} className="rounded-md border border-border bg-ink px-2 py-0.5 font-mono text-xs whitespace-pre text-text">
            {arg}
          </li>
        ))}
      </ol>
    )
  if (r.kind === 'ssh')
    return (
      <span>
        Interactive shell, logged and recorded, as <span className="font-mono">{r.linuxUser}</span>
      </span>
    )
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      <Badge>{r.module}</Badge>
      <span className="font-medium">{r.action}</span>
      {r.target && <span className="font-mono text-xs">{r.target}</span>}
    </span>
  )
}

const DenyDialog = ({ request, onClose }: { request: ApprovalRequest | null; onClose: () => void }) => {
  const [note, setNote] = useState('')
  const deny = useDenyRequest()
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!request) return
    try {
      await deny.mutateAsync({ approvalId: request.approvalId, note })
      toast.success(`Denied ${request.requestedBy.displayName}'s request.`)
      setNote('')
      onClose()
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  return (
    <Dialog
      open={!!request}
      title="Deny this request?"
      description={request ? `${request.requestedBy.displayName} on ${request.server}: ${summary(request)}` : undefined}
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <FormField id="denyNote" label="Note for them (optional)">
          <Textarea
            id="denyNote"
            rows={3}
            maxLength={DENY_NOTE_MAX_LENGTH}
            placeholder="What to change before asking again"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </FormField>
        <div className="flex justify-end gap-2">
          <LoadingButton type="button" variant="ghost" onClick={onClose}>
            Cancel
          </LoadingButton>
          <LoadingButton type="submit" variant="danger" loading={deny.isPending}>
            Deny
          </LoadingButton>
        </div>
      </form>
    </Dialog>
  )
}

const RequestCard = ({
  r,
  canApprove,
  onDeny,
}: {
  r: ApprovalRequest
  canApprove: boolean
  onDeny: (r: ApprovalRequest) => void
}) => {
  const approve = useApproveRequest()
  const { tagName } = useTagOptions()
  const why = r.isMine
    ? "You can't approve your own request. Another approver has to."
    : !canApprove
      ? "Your role can't approve requests."
      : undefined
  const onApprove = async () => {
    try {
      await approve.mutateAsync(r.approvalId)
      toast.success(`Approved ${r.requestedBy.displayName}'s request.`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  return (
    <article
      aria-label={`Request #${r.approvalId} from ${r.requestedBy.displayName}`}
      className="flex flex-col gap-4 rounded-xl border border-border bg-surface-raised p-5"
    >
      <header className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1.5 text-sm font-semibold text-text">
          {KINDS[r.kind].icon}
          {KINDS[r.kind].label}
        </span>
        <span className="text-sm text-text-muted">
          from <strong className="font-medium text-text">{r.requestedBy.displayName}</strong>, {formatRelative(r.requestedAt)}
        </span>
        {r.isMine && <Badge tone="accent">Yours</Badge>}
        <span className="ml-auto flex items-center gap-1 text-xs text-text-muted" title={formatDateTime(r.expiresAt)}>
          <Clock size={13} aria-hidden="true" />
          Expires at {moment(r.expiresAt).format('HH:mm')}
        </span>
      </header>

      <dl className="grid grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-2.5">
        <Field label="Server">
          <span className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono">{r.server}</span>
            <Badge tone="accent" mono>
              {tagName(r.tagId)}
            </Badge>
          </span>
        </Field>
        <Field label={r.kind === 'command' ? 'Runs exactly' : r.kind === 'ssh' ? 'Opens' : 'Does'}>
          <WhatRuns r={r} />
        </Field>
        <Field label={r.kind === 'ssh' ? 'SSH user' : 'Runs as'}>
          <span className="font-mono">{r.linuxUser}</span>
        </Field>
        <Field label="Reason">
          <q className="text-text italic before:content-none after:content-none">{r.reason}</q>
        </Field>
      </dl>

      <footer className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-4">
        {why && <span className="mr-auto text-xs text-text-muted">{why}</span>}
        <LoadingButton
          variant="secondary"
          icon={<X size={15} aria-hidden="true" />}
          disabled={!!why || approve.isPending}
          title={why}
          onClick={() => onDeny(r)}
          aria-label={`Deny request #${r.approvalId}`}
        >
          Deny
        </LoadingButton>
        <LoadingButton
          icon={<Check size={15} aria-hidden="true" />}
          disabled={!!why}
          title={why}
          loading={approve.isPending}
          onClick={onApprove}
          aria-label={`Approve request #${r.approvalId}`}
        >
          Approve
        </LoadingButton>
      </footer>
    </article>
  )
}

const History = ({ rows }: { rows: ApprovalRequest[] }) => {
  const { tagName } = useTagOptions()
  if (!rows.length) return <p className="py-10 text-center text-sm text-text-muted">Nothing decided yet.</p>
  return (
    <div className="-mx-5 overflow-x-auto px-5">
      <table className="w-full min-w-[52rem] border-collapse text-left" aria-label="Decided requests">
        <thead>
          <tr className="text-xs tracking-wide text-text-muted uppercase">
            <th className="pb-2 font-medium">Asked</th>
            <th className="pb-2 font-medium">Who</th>
            <th className="pb-2 font-medium">What</th>
            <th className="pb-2 font-medium">Server</th>
            <th className="pb-2 font-medium">Outcome</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.approvalId} className="border-t border-border align-top">
              <td className="py-3 pr-4 text-sm whitespace-nowrap text-text-muted" title={formatDateTime(r.requestedAt)}>
                {formatRelative(r.requestedAt)}
              </td>
              <td className="py-3 pr-4 text-sm text-text">{r.requestedBy.displayName}</td>
              <td className="py-3 pr-4">
                <p className="font-mono text-xs text-text">{summary(r)}</p>
                <p className="text-xs text-text-muted">
                  {KINDS[r.kind].label} · as {r.linuxUser}
                </p>
              </td>
              <td className="py-3 pr-4 text-sm">
                <span className="font-mono">{r.server}</span> <span className="text-xs text-text-muted">{tagName(r.tagId)}</span>
              </td>
              <td className="py-3 pr-4 text-sm">
                <Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge>
                <p className="mt-1 text-xs text-text-muted">
                  {r.status === 'expired'
                    ? `Nobody decided within ${APPROVAL_TTL_MINUTES} minutes`
                    : `by ${r.decidedBy} ${formatRelative(r.decidedAt)}`}
                </p>
                {r.note && <p className="mt-1 text-xs text-text">“{r.note}”</p>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export const ApprovalsPage = () => {
  const user = useAtomValue(currentUserAtom)
  const { data, isLoading, error } = useApprovals()
  const [view, setView] = useState<'pending' | 'history'>('pending')
  const [denying, setDenying] = useState<ApprovalRequest | null>(null)
  // undefined until the full profile loads: then the API has the final word
  const canApprove = user?.canApproveApprovals !== false
  const pending = (data ?? []).filter((r) => r.status === 'pending')
  const decided = (data ?? []).filter((r) => r.status !== 'pending')

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Approvals"
        mock
        description={`Commands, module actions and SSH sessions a policy says need approval. Nobody approves their own request, and one nobody decides expires after ${APPROVAL_TTL_MINUTES} minutes.`}
      />
      {!canApprove && (
        <p role="note" className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-text-muted">
          You can see requests, but your role can't approve them. An admin can turn on “Can approve requests” for your role.
        </p>
      )}
      <SegmentedControl
        label="Show"
        value={view}
        options={[
          { value: 'pending', label: `Waiting${data ? ` (${pending.length})` : ''}` },
          { value: 'history', label: 'Decided and expired' },
        ]}
        onChange={setView}
      />
      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : error ? (
        <p className="text-sm text-danger">Couldn't load requests: {error.message}</p>
      ) : view === 'pending' ? (
        pending.length ? (
          <div className="flex flex-col gap-4">
            {pending.map((r) => (
              <RequestCard key={r.approvalId} r={r} canApprove={canApprove} onDeny={setDenying} />
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-border bg-surface-raised py-10 text-center text-sm text-text-muted">
            Nothing is waiting for approval.
          </p>
        )
      ) : (
        <section aria-label="History" className="rounded-xl border border-border bg-surface-raised p-5">
          <History rows={decided} />
        </section>
      )}
      <DenyDialog request={denying} onClose={() => setDenying(null)} />
    </div>
  )
}
