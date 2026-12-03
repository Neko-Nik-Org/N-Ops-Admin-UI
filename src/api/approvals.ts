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

/** MOCK: no backend endpoint yet */

/**
 * Approval requests (Command & SSH Access Rules A1–A7). What the UI will call once the API has
 * `/approval/list`, `/approval/approve/{id}` and `/approval/deny/{id}`. Like the API will, the
 * mock refuses your own request and anything past its 30 minutes; it leaves the
 * `can_approve_approvals` check to the page (the API must enforce it too).
 */

import moment from 'moment'
import { recordAudit } from '@/data/mockAdmin'
import { approvalsDb, type StoredApproval } from '@/data/mockApprovals'
import { clone, mockDelay, notFound } from '@/data/mockBackend'
import { me } from '@/data/mockVault'
import { APPROVAL_TTL_MINUTES, DENY_NOTE_MAX_LENGTH } from '@/constants/approvals'
import type { ApprovalRequest } from '@/types/approval'

/** A pending request past its window becomes expired (A6). */
const expire = (r: StoredApproval, now: number) => {
  if (r.status === 'pending' && Date.parse(r.expiresAt) <= now) r.status = 'expired'
}

const view = (r: StoredApproval): ApprovalRequest => ({ ...clone(r), isMine: r.requestedBy.userId === me().userId })

/** A short label of what the request runs, for the audit log. */
const what = (r: StoredApproval) =>
  r.kind === 'command'
    ? r.argv!.join(' ')
    : r.kind === 'ssh'
      ? `SSH as ${r.linuxUser}`
      : `${r.module} ${r.action} ${r.target ?? ''}`.trim()

/** Every request, newest first. */
export const listApprovals = async (): Promise<ApprovalRequest[]> => {
  await mockDelay()
  const now = Date.now()
  approvalsDb.requests.forEach((r) => expire(r, now))
  return approvalsDb.requests.map(view).sort((a, b) => Date.parse(b.requestedAt) - Date.parse(a.requestedAt))
}

/** Finds a request that can still be decided, or says why not. */
const decidable = (approvalId: number): StoredApproval => {
  const r = approvalsDb.requests.find((y) => y.approvalId === approvalId) ?? notFound('request')
  expire(r, Date.now())
  if (r.requestedBy.userId === me().userId) throw new Error("You can't approve or deny your own request. Ask another approver.")
  if (r.status === 'expired')
    throw new Error(`This request expired: nobody decided within ${APPROVAL_TTL_MINUTES} minutes. They'll need to ask again.`)
  if (r.status !== 'pending') throw new Error(`${r.decidedBy ?? 'Someone'} already ${r.status} this request.`)
  return r
}

export const approveRequest = async (approvalId: number): Promise<ApprovalRequest> => {
  await mockDelay()
  const r = decidable(approvalId)
  r.status = 'approved'
  r.decidedBy = me().displayName
  r.decidedAt = new Date().toISOString()
  recordAudit('approval.approve', 'approval', `#${r.approvalId} ${what(r)}`, `${r.requestedBy.displayName} on ${r.server}`)
  return view(r)
}

export const denyRequest = async (approvalId: number, note = ''): Promise<ApprovalRequest> => {
  await mockDelay()
  const trimmed = note.trim()
  if (trimmed.length > DENY_NOTE_MAX_LENGTH) throw new Error(`Keep the note under ${DENY_NOTE_MAX_LENGTH} characters.`)
  const r = decidable(approvalId)
  r.status = 'denied'
  r.decidedBy = me().displayName
  r.decidedAt = moment().toISOString()
  if (trimmed) r.note = trimmed
  recordAudit(
    'approval.reject',
    'approval',
    `#${r.approvalId} ${what(r)}`,
    trimmed || `${r.requestedBy.displayName} on ${r.server}`,
  )
  return view(r)
}
