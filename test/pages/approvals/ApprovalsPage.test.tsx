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

/** Tests for Security › Approvals and its mock API (Command & SSH Access Rules A1–A7). */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import moment from 'moment'
import { beforeEach, describe, expect, it } from 'vitest'
import { approveRequest, denyRequest, listApprovals } from '@/api/approvals'
import { resetAdminMock } from '@/data/mockAdmin'
import { approvalsDb, resetApprovalsMock } from '@/data/mockApprovals'
import { ApprovalsPage } from '@/pages/approvals'
import { makeUser, renderWithProviders, serveLiveReads } from '../../testUtils'

beforeEach(() => {
  resetAdminMock()
  resetApprovalsMock()
  serveLiveReads()
})

const open = async (user = makeUser({ canApproveApprovals: true })) => {
  renderWithProviders(<ApprovalsPage />, { route: '/approvals', user })
  return screen.findByRole('article', { name: 'Request #1 from Marcus Chen' })
}

describe('approvals API', () => {
  it('expires a pending request after 30 minutes', async () => {
    const all = await listApprovals()
    expect(all.find((r) => r.approvalId === 5)!.status).toBe('expired') // asked 47 minutes ago
    expect(all.find((r) => r.approvalId === 1)!.status).toBe('pending')
    await expect(approveRequest(5)).rejects.toThrow(/expired: nobody decided within 30 minutes/)
  })

  it("refuses the requester's own request and one already decided", async () => {
    await expect(approveRequest(4)).rejects.toThrow("You can't approve or deny your own request")
    await expect(denyRequest(4)).rejects.toThrow("You can't approve or deny your own request")
    await expect(approveRequest(6)).rejects.toThrow('Neko Nik already approved this request.')
  })

  it('records who decided, and the note on a denial', async () => {
    expect((await approveRequest(1)).decidedBy).toBe('Neko Nik')
    const denied = await denyRequest(2, '  Use the replica first. ')
    expect(denied).toMatchObject({ status: 'denied', note: 'Use the replica first.' })
  })

  it('expires one that runs out while waiting', async () => {
    approvalsDb.requests.find((r) => r.approvalId === 1)!.expiresAt = moment().subtract(1, 'second').toISOString()
    await expect(approveRequest(1)).rejects.toThrow(/expired/)
  })
})

describe('Approvals page', () => {
  it('shows who asked, the server, the exact argv, who it runs as and why', async () => {
    const card = within(await open())
    expect(card.getByText('Marcus Chen')).toBeInTheDocument()
    expect(card.getByText('web-01')).toBeInTheDocument()
    expect(
      within(card.getByRole('list', { name: 'Exact arguments' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['systemctl', 'restart', 'nginx'])
    expect(card.getByText('root')).toBeInTheDocument()
    expect(card.getByText(/new TLS cert/)).toBeInTheDocument()
    expect(card.getByText(/Expires at \d\d:\d\d/)).toBeInTheDocument()

    const ssh = within(screen.getByRole('article', { name: 'Request #2 from Aisha Bello' }))
    expect(ssh.getByText('SSH user')).toBeInTheDocument()
    expect(ssh.getAllByText('deploy').length).toBeGreaterThan(0)
    // the expired one isn't waiting any more
    expect(screen.queryByRole('article', { name: /Lena Fischer/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Waiting (4)' })).toBeInTheDocument()
  })

  it("won't let you decide your own request", async () => {
    await open()
    const mine = within(screen.getByRole('article', { name: 'Request #4 from Neko Nik' }))
    expect(mine.getByText('Yours')).toBeInTheDocument()
    expect(mine.getByRole('button', { name: 'Approve request #4' })).toBeDisabled()
    expect(mine.getByRole('button', { name: 'Deny request #4' })).toBeDisabled()
    expect(mine.getByText(/can't approve your own request/)).toBeInTheDocument()
  })

  it('approves one, which moves it to the history', async () => {
    const card = within(await open())
    fireEvent.click(card.getByRole('button', { name: 'Approve request #1' }))
    expect(await screen.findByText("Approved Marcus Chen's request.")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('article', { name: /Request #1 / })).not.toBeInTheDocument())
    fireEvent.click(screen.getByRole('button', { name: 'Decided and expired' }))
    const row = screen.getByText('systemctl restart nginx').closest('tr')!
    expect(within(row).getByText('Approved')).toBeInTheDocument()
    expect(within(row).getByText(/by Neko Nik/)).toBeInTheDocument()
  })

  it('denies one with a note', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Deny request #2' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Deny this request?' }))
    fireEvent.change(dialog.getByLabelText(/Note for them/), { target: { value: 'Check the replica first.' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Deny' }))
    expect(await screen.findByText("Denied Aisha Bello's request.")).toBeInTheDocument()
    expect(approvalsDb.requests.find((r) => r.approvalId === 2)).toMatchObject({
      status: 'denied',
      note: 'Check the replica first.',
    })
  })

  it('lists expired requests in the history', async () => {
    await open()
    fireEvent.click(screen.getByRole('button', { name: 'Decided and expired' }))
    const row = screen.getByText('services · restart · redis-server.service').closest('tr')!
    expect(within(row).getByText('Expired')).toBeInTheDocument()
    expect(within(row).getByText('Nobody decided within 30 minutes')).toBeInTheDocument()
  })

  it('needs "Can approve requests" on the role', async () => {
    await open(makeUser({ canApproveApprovals: false }))
    expect(screen.getByRole('note')).toHaveTextContent("your role can't approve them")
    expect(screen.getByRole('button', { name: 'Approve request #1' })).toBeDisabled()
  })
})
