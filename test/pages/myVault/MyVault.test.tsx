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
/** Tests for My vault (src/pages/myVault): files and folders, sharing, and notes. */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetAdminMock } from '@/data/mockAdmin'
import { clearMyVaultMock, myVaultDb } from '@/data/mockMyVault'
import { resetVaultMock } from '@/data/mockVault'
import { MyVaultPage } from '@/pages/myVault'
import { makeUser, renderWithProviders, serveLiveReads } from '../../testUtils'

const open = () =>
  renderWithProviders(<MyVaultPage />, {
    route: '/my-vault',
    path: '/my-vault',
    user: makeUser({ permissions: ['vault:project:view'] }),
  })
const dialog = () => screen.getByRole('dialog')
/** The files table of the open folder, named after it. */
const items = (folder = 'My files') => screen.findByRole('table', { name: folder })
const openVault = () => {
  open()
  return items()
}

beforeEach(() => {
  resetAdminMock()
  resetVaultMock() // also loads the sample My vault
  serveLiveReads()
})

describe('My vault', () => {
  it('opens straight on My files, with no password, and shows who each item is shared with', async () => {
    const list = await openVault()
    expect(screen.getByRole('heading', { level: 1, name: 'My vault' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Vault password')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Lock' })).not.toBeInTheDocument()
    const tabs = screen.getByRole('navigation', { name: 'My vault' })
    expect(within(tabs).getByRole('button', { name: 'Files' })).toHaveAttribute('aria-current', 'page')
    expect(within(list).getByText('Work')).toBeInTheDocument()
    expect(within(list).getByText('Personal')).toBeInTheDocument()
    expect(within(list).getByText('resume-2026.pdf')).toBeInTheDocument()

    fireEvent.click(within(list).getByText('Work'))
    const work = await items('Work')
    const releases = within(work).getByText('Releases').closest('[role="row"]') as HTMLElement
    expect(within(releases).getByText('2 people')).toBeInTheDocument()
    const picture = within(work).getByText('architecture-v2.png').closest('[role="row"]') as HTMLElement
    expect(within(picture).getByText('Priya')).toBeInTheDocument()
    expect(within(picture).getByText('Link')).toBeInTheDocument()
    fireEvent.click(within(work).getByText('Contracts'))
    const contracts = await items('Contracts')
    const draft = within(contracts).getByText('contract-draft.pdf').closest('[role="row"]') as HTMLElement
    expect(within(draft).getByText('Link · password')).toBeInTheDocument()
  })

  it('says when there is nothing in it yet', async () => {
    clearMyVaultMock()
    open()
    expect(await screen.findByText('This folder is empty. Upload a file or make a folder.')).toBeInTheDocument()
  })

  it('opens folders, makes one, and uploads files into the open folder', async () => {
    const list = await openVault()
    fireEvent.click(within(list).getByText('Work'))
    const work = await items('Work')
    const path = screen.getByRole('navigation', { name: 'Folder path' })
    expect(within(path).getByRole('button', { name: 'Work' })).toHaveAttribute('aria-current', 'page')

    fireEvent.click(screen.getByRole('button', { name: 'New folder' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Name the folder.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Folder name'), { target: { value: 'Drafts' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Folder Drafts created.')).toBeInTheDocument()
    expect(await within(work).findByText('Drafts')).toBeInTheDocument()

    const picker = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(picker, { target: { files: [new File(['hello'], 'plan.txt', { type: 'text/plain' })] } })
    expect(await screen.findByText('Uploaded plan.txt to Work.')).toBeInTheDocument()
    expect(await within(work).findByText('plan.txt')).toBeInTheDocument()

    fireEvent.click(within(path).getByRole('button', { name: 'My files' }))
    expect(await items()).toBeInTheDocument()
  })

  it('searches every folder', async () => {
    const list = await openVault()
    fireEvent.change(screen.getByPlaceholderText('Search my files'), { target: { value: 'demo' } })
    expect(await within(list).findByText('v2.4-demo-script.md')).toBeInTheDocument()
    expect(within(list).queryByText('resume-2026.pdf')).not.toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Search my files'), { target: { value: 'nothing-like-this' } })
    expect(within(list).getByText('No files or folders match.')).toBeInTheDocument()
  })

  it('shows a file’s details and deletes it', async () => {
    const list = await openVault()
    fireEvent.click(within(list).getByText('resume-2026.pdf'))
    const details = within(await screen.findByRole('complementary', { name: 'File details' }))
    expect(details.getByText('Owner')).toBeInTheDocument()
    fireEvent.click(details.getByRole('button', { name: 'Delete file' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Delete file' }))
    expect(await screen.findByText('Deleted resume-2026.pdf.')).toBeInTheDocument()
    await waitFor(() => expect(within(list).queryByText('resume-2026.pdf')).not.toBeInTheDocument())
  })

  it('shares a folder with someone in the org and by public link, then makes it private again', async () => {
    const list = await openVault()
    fireEvent.click(within(list).getByRole('button', { name: 'Share Work' }))
    const share = within(dialog())
    expect(share.getByRole('heading', { name: 'Share Work' })).toBeInTheDocument()
    fireEvent.change(share.getByLabelText('Name or email'), { target: { value: 'someone@else.com' } })
    fireEvent.click(share.getByRole('button', { name: 'Add' }))
    expect(await share.findByText(/not in your org/)).toBeInTheDocument()
    fireEvent.change(share.getByLabelText('Name or email'), { target: { value: 'marcus@acme.dev' } })
    fireEvent.click(share.getByRole('button', { name: 'Add' }))
    expect(await screen.findByText('Marcus Chen can now open Work.')).toBeInTheDocument()
    expect(await share.findByLabelText('Access for Marcus Chen')).toHaveValue('view')

    fireEvent.click(share.getByRole('switch', { name: 'Public link' }))
    await waitFor(() => expect(share.getByRole('switch', { name: 'Public link' })).toHaveAttribute('aria-checked', 'true'))
    expect(myVaultDb.folders.find((f) => f.name === 'Work')?.sharing.link?.on).toBe(true)

    fireEvent.click(share.getByRole('button', { name: 'Stop sharing' }))
    expect(await screen.findByText('Work is private again. The old link stops working.')).toBeInTheDocument()
    expect(myVaultDb.folders.find((f) => f.name === 'Work')?.sharing).toEqual({ people: [], link: null })
  })

  it('lists and searches notes, and writes a new one that saves itself', async () => {
    await openVault()
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }))
    expect(await screen.findByText('Release checklist 2.4')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Search notes'), { target: { value: 'proxmox' } })
    expect(screen.getByText('Home lab')).toBeInTheDocument()
    expect(screen.queryByText('Release checklist 2.4')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'New note' }))
    fireEvent.change(await screen.findByLabelText('Note title'), { target: { value: 'Door code' } })
    fireEvent.change(screen.getByLabelText('New line'), { target: { value: '4711' } })
    fireEvent.submit(screen.getByLabelText('New line'))
    expect(await screen.findByRole('button', { name: '4711' })).toBeInTheDocument()
    await waitFor(
      () => expect(myVaultDb.notes.find((n) => n.title === 'Door code')?.blocks).toEqual([{ type: 'p', text: '4711' }]),
      { timeout: 3000 },
    )
    // the editor's back button, not the Notes tab
    fireEvent.click(screen.getAllByRole('button', { name: 'Notes' }).find((b) => !b.closest('nav'))!)
    expect(await screen.findByText('Door code')).toBeInTheDocument()
  })

  it('ticks a to-do and deletes a note', async () => {
    await openVault()
    fireEvent.click(screen.getByRole('button', { name: /^Notes/ }))
    fireEvent.click(await screen.findByText('Release checklist 2.4'))
    fireEvent.click(await screen.findByRole('checkbox', { name: 'To do: Record the demo video' }))
    expect(screen.getByRole('checkbox', { name: 'Done: Record the demo video' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Delete note' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Delete note' }))
    expect(await screen.findByText('Deleted Release checklist 2.4.')).toBeInTheDocument()
    expect(await screen.findByPlaceholderText('Search notes')).toBeInTheDocument()
    expect(screen.queryByText('Release checklist 2.4')).not.toBeInTheDocument()
    expect(myVaultDb.notes.some((n) => n.title === 'Release checklist 2.4')).toBe(false)
  })
})
