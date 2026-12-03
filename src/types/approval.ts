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
 * Approval requests (Command & SSH Access Rules A1–A7): someone asks to run a command, a module
 * action or an SSH session that a server's policy marks "needs approval", and an approver says yes or no.
 */

/** What is being asked for. */
export type ApprovalKind = 'command' | 'action' | 'ssh'

/** `expired`: nobody decided within APPROVAL_TTL_MINUTES. */
export type ApprovalStatus = 'pending' | 'approved' | 'denied' | 'expired'

export interface ApprovalRequest {
  approvalId: number
  kind: ApprovalKind
  requestedBy: { userId: number; displayName: string }
  /** Whether the signed-in user asked for it: they can't approve their own. */
  isMine: boolean
  server: string
  tagId: number
  /** `command`: the exact arguments that will run, one per item, never through a shell. */
  argv?: string[]
  /** `action`: the module and action, e.g. `services` / `restart`, and what it acts on. */
  module?: string
  action?: string
  target?: string
  /** The Linux user it runs as, or the SSH login. */
  linuxUser: string
  reason: string
  requestedAt: string
  /** requestedAt + APPROVAL_TTL_MINUTES. */
  expiresAt: string
  status: ApprovalStatus
  decidedBy?: string
  decidedAt?: string
  /** Optional note an approver left when denying. */
  note?: string
}
