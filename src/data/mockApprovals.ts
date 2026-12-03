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

/** MOCK: approval requests, until the API has an approvals table and `/approval/*` routes. */

import moment from 'moment'
import { APPROVAL_TTL_MINUTES } from '@/constants/approvals'
import type { ApprovalRequest } from '@/types/approval'

/** A request as stored: `isMine` is worked out per caller, and expiry when listed. */
export type StoredApproval = Omit<ApprovalRequest, 'isMine'>

const minutesAgo = (m: number) => moment().subtract(m, 'minutes')

const at = (m: number) => ({
  requestedAt: minutesAgo(m).toISOString(),
  expiresAt: minutesAgo(m).add(APPROVAL_TTL_MINUTES, 'minutes').toISOString(),
})

const seed = (): StoredApproval[] => [
  {
    approvalId: 1,
    kind: 'command',
    requestedBy: { userId: 3, displayName: 'Marcus Chen' },
    server: 'web-01',
    tagId: 1,
    argv: ['systemctl', 'restart', 'nginx'],
    linuxUser: 'root',
    reason: 'Config change for the new TLS cert needs a restart; reload left old workers.',
    status: 'pending',
    ...at(4),
  },
  {
    approvalId: 2,
    kind: 'ssh',
    requestedBy: { userId: 4, displayName: 'Aisha Bello' },
    server: 'db-primary',
    tagId: 1,
    linuxUser: 'deploy',
    reason: 'Checking replication lag by hand; metrics show a gap since 09:40.',
    status: 'pending',
    ...at(11),
  },
  {
    approvalId: 3,
    kind: 'action',
    requestedBy: { userId: 5, displayName: 'Tomás Ruiz' },
    server: 'worker-03',
    tagId: 2,
    module: 'firewall',
    action: 'add rule',
    target: 'allow tcp 9100 from 10.0.4.0/24',
    linuxUser: 'root',
    reason: 'Prometheus node exporter scrape from the new monitoring subnet.',
    status: 'pending',
    ...at(19),
  },
  {
    approvalId: 4,
    kind: 'command',
    requestedBy: { userId: 1, displayName: 'Neko Nik' },
    server: 'web-02',
    tagId: 1,
    argv: ['journalctl', '-u', 'api', '--since', '1 hour ago'],
    linuxUser: 'deploy',
    reason: 'Looking for the 502s customers reported this morning.',
    status: 'pending',
    ...at(2),
  },
  {
    approvalId: 5,
    kind: 'action',
    requestedBy: { userId: 6, displayName: 'Lena Fischer' },
    server: 'cache-01',
    tagId: 2,
    module: 'services',
    action: 'restart',
    target: 'redis-server.service',
    linuxUser: 'root',
    reason: 'Memory fragmentation above 1.8; restart during the quiet hour.',
    status: 'pending',
    ...at(47),
  },
  {
    approvalId: 6,
    kind: 'command',
    requestedBy: { userId: 2, displayName: 'Priya Rao' },
    server: 'web-01',
    tagId: 1,
    argv: ['certbot', 'renew', '--cert-name', 'acme.dev'],
    linuxUser: 'root',
    reason: 'Certificate expires in 6 days.',
    status: 'approved',
    decidedBy: 'Neko Nik',
    decidedAt: minutesAgo(80).toISOString(),
    ...at(95),
  },
  {
    approvalId: 7,
    kind: 'ssh',
    requestedBy: { userId: 7, displayName: 'Kenji Watanabe' },
    server: 'db-primary',
    tagId: 1,
    linuxUser: 'root',
    reason: 'Need a look around.',
    status: 'denied',
    decidedBy: 'Priya Rao',
    decidedAt: minutesAgo(170).toISOString(),
    note: 'Use deploy, not root, and say what you are checking.',
    ...at(180),
  },
]

export const approvalsDb = { requests: seed() }

/** Back to the seed data (tests). */
export const resetApprovalsMock = () => {
  approvalsDb.requests = seed()
}
