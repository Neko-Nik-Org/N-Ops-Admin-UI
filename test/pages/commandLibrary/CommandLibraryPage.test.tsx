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

/** Tests for Access › Command library (list, tester, details, new command, delete), on a fake `/command-template` API. */

import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetAdminMock } from '@/data/mockAdmin'
import { resetServerPolicyMock } from '@/data/mockServerPolicies'
import { CommandLibraryPage } from '@/pages/commandLibrary'
import { API_PERMISSIONS } from '@/constants/permissions'
import { ApiError } from '@/utils/apiError'
import type { Command } from '@/types/command'
import { serveCommands } from '../../fakeCommands'
import { api, makeUser, renderWithProviders, serveLiveReads } from '../../testUtils'

let commandDb: Command[] = []

beforeEach(() => {
  resetAdminMock()
  resetServerPolicyMock()
  serveLiveReads()
  commandDb = serveCommands()
})

const open = async () => {
  renderWithProviders(<CommandLibraryPage />, { route: '/command-library' })
  return within(await screen.findByRole('region', { name: 'Commands' }))
}
const panel = () => within(screen.getByRole('region', { name: 'Selected command' }))
const verdict = () => panel().getByRole('status')

describe('Command library', () => {
  it('lists the commands from the API and filters by text', async () => {
    const list = await open()
    expect(await list.findAllByRole('button')).toHaveLength(13)
    expect(api.get).toHaveBeenCalledWith('/command-template/list', { params: { sort_ascending: true, limit: 100, offset: 0 } })
    expect(screen.queryByText('Mock data')).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Filter commands'), { target: { value: 'redis' } })
    expect(list.getAllByRole('button')).toHaveLength(1)
    fireEvent.change(screen.getByLabelText('Filter commands'), { target: { value: 'nothing-like-this' } })
    expect(screen.getByText('No commands match this filter.')).toBeInTheDocument()
  })

  it('tests a command by filling in values and by typing a line', async () => {
    const list = await open()
    fireEvent.click(await list.findByRole('button', { name: 'tail -n {lines:int} {path}' }))
    expect(verdict()).toHaveTextContent('Would run')

    fireEvent.change(panel().getByLabelText('lines'), { target: { value: 'fifty' } })
    expect(verdict()).toHaveTextContent('Rejected')
    expect(verdict()).toHaveTextContent('lines: Must be a whole number')

    fireEvent.click(panel().getByRole('button', { name: 'Type a command' }))
    fireEvent.click(panel().getByRole('button', { name: 'Chain a command' }))
    expect(verdict()).toHaveTextContent('";" outside quotes')
    fireEvent.change(panel().getByLabelText('Command line'), { target: { value: 'tail -n 20 /var/log/syslog' } })
    expect(verdict()).toHaveTextContent('Would run')
    expect(within(panel().getByRole('list', { name: 'Arguments' })).getAllByRole('listitem')).toHaveLength(4)
  })

  it('edits a description, sending the whole command back', async () => {
    const list = await open()
    fireEvent.click(await list.findByRole('button', { name: 'redis-cli SET {key:string} {value:text}' }))
    fireEvent.click(panel().getByRole('tab', { name: 'Details' }))
    fireEvent.change(panel().getByLabelText('Description'), { target: { value: '   ' } })
    expect(panel().getByRole('alert')).toHaveTextContent('The description is required.')
    expect(panel().getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(panel().getByLabelText('Description'), { target: { value: 'Set one Redis key' } })
    fireEvent.click(panel().getByRole('button', { name: 'Save' }))
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/command-template/update/13', {
        template: 'redis-cli SET {key:string} {value:text}',
        description: 'Set one Redis key',
        is_streaming: false,
      }),
    )
    expect(commandDb.find((c) => c.commandId === 13)!.description).toBe('Set one Redis key')
  })

  it('runs the save checks and adds a new command', async () => {
    await open()
    fireEvent.click(await screen.findByRole('button', { name: 'New command' }))
    const form = within(screen.getByRole('region', { name: 'New command' }))
    const add = form.getByRole('button', { name: 'Add to library' })
    expect(add).toBeDisabled()

    fireEvent.change(form.getByLabelText('Command template'), { target: { value: 'vim {path}' } })
    expect(form.getByText(/vim is interactive/)).toBeInTheDocument()
    expect(form.getByText('1 check failing.')).toBeInTheDocument()

    fireEvent.change(form.getByLabelText('Command template'), { target: { value: 'curl -sI {host:string}' } })
    fireEvent.change(form.getByLabelText('What it does'), { target: { value: 'Check a site responds' } })
    expect(add).toBeDisabled()
    fireEvent.click(form.getByLabelText(/I understand the warnings/))
    expect(add).toBeEnabled()
    fireEvent.click(add)

    expect(await screen.findByRole('region', { name: 'Selected command' })).toHaveTextContent('Check a site responds')
    expect(api.post).toHaveBeenCalledWith('/command-template/create', {
      template: 'curl -sI {host:string}',
      description: 'Check a site responds',
      is_streaming: false,
    })
    expect(commandDb.at(-1)).toMatchObject({ template: 'curl -sI {host:string}' })
  })

  it('asks before throwing away a half-written new command', async () => {
    const list = await open()
    fireEvent.click(await screen.findByRole('button', { name: 'New command' }))
    const form = () => within(screen.getByRole('region', { name: 'New command' }))
    // nothing typed: closes straight away
    fireEvent.click(form().getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('region', { name: 'New command' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'New command' }))
    fireEvent.change(form().getByLabelText('Command template'), { target: { value: 'uname -a' } })
    fireEvent.click(list.getByRole('button', { name: 'df -h' }))
    const ask = within(screen.getByRole('dialog', { name: 'Discard this command?' }))
    fireEvent.click(ask.getByRole('button', { name: 'Keep editing' }))
    expect(form().getByLabelText('Command template')).toHaveValue('uname -a')

    fireEvent.click(form().getByRole('button', { name: 'Cancel' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Discard' }))
    expect(screen.queryByRole('region', { name: 'New command' })).not.toBeInTheDocument()
  })

  it('deletes a command after confirming', async () => {
    const list = await open()
    fireEvent.click(await list.findByRole('button', { name: 'postsuper -d {queue_id:string}' }))
    fireEvent.click(panel().getByRole('button', { name: 'Delete' }))
    const dialog = within(await screen.findByRole('dialog'))
    expect(await dialog.findByText('Allowed in 2 policies: prod-strict, staging-open.')).toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/command-template/delete/11'))
    await waitFor(() => expect(list.queryByRole('button', { name: 'postsuper -d {queue_id:string}' })).not.toBeInTheDocument())
  })

  it("explains a 403 from the API, which doesn't hand out command permissions yet", async () => {
    const list = await open()
    api.delete.mockRejectedValueOnce(new ApiError('Insufficient permissions', 403, 'E221'))
    fireEvent.click(await list.findByRole('button', { name: 'df -h' }))
    fireEvent.click(panel().getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText(/needs the command_template:delete permission/)).toBeInTheDocument()
  })

  it('says when the library is empty', async () => {
    commandDb.splice(0)
    await open()
    expect(await screen.findByText('The library is empty. Add the first command.')).toBeInTheDocument()
  })

  describe('who may add, edit and delete', () => {
    const openAs = async (permissions: string[]) => {
      renderWithProviders(<CommandLibraryPage />, { route: '/command-library', user: makeUser({ permissions }) })
      const list = within(await screen.findByRole('region', { name: 'Commands' }))
      fireEvent.click(await list.findByRole('button', { name: 'redis-cli SET {key:string} {value:text}' }))
    }

    it('greys out New command, Delete and the description for anyone else', async () => {
      await openAs(['tag:create'])
      expect(screen.getByRole('button', { name: 'New command' })).toBeDisabled()
      expect(panel().getByRole('button', { name: 'Delete' })).toBeDisabled()
      fireEvent.click(panel().getByRole('tab', { name: 'Details' }))
      expect(panel().queryByLabelText('Description')).not.toBeInTheDocument()
      // testing still works
      fireEvent.click(panel().getByRole('tab', { name: 'Test it' }))
      expect(verdict()).toBeInTheDocument()
    })

    it('follows each command_template permission, and lets an org admin holding every API permission try', async () => {
      await openAs(['command_template:create'])
      expect(screen.getByRole('button', { name: 'New command' })).toBeEnabled()
      expect(panel().getByRole('button', { name: 'Delete' })).toBeDisabled()
      cleanup()
      await openAs(['command_template:edit', 'command_template:delete'])
      expect(screen.getByRole('button', { name: 'New command' })).toBeDisabled()
      expect(panel().getByRole('button', { name: 'Delete' })).toBeEnabled()
      fireEvent.click(panel().getByRole('tab', { name: 'Details' }))
      expect(panel().getByLabelText('Description')).toBeInTheDocument()
      cleanup()
      await openAs([...API_PERMISSIONS])
      expect(screen.getByRole('button', { name: 'New command' })).toBeEnabled()
    })
  })
})
