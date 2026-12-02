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

/** Tests for Access › Policies (server policy list and policy view), on the mock API. */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetAdminMock } from '@/data/mockAdmin'
import { resetCommandMock } from '@/data/mockCommands'
import { resetServerPolicyMock, serverPolicyDb } from '@/data/mockServerPolicies'
import { ServerPolicyDetailPage } from '@/pages/serverPolicies/details'
import { ServerPoliciesPage } from '@/pages/serverPolicies/list'
import { renderWithProviders, serveLiveReads } from '../../testUtils'

beforeEach(() => {
  resetAdminMock()
  resetCommandMock()
  resetServerPolicyMock()
  serveLiveReads()
})

const openPolicy = async (id = 1) => {
  renderWithProviders(<ServerPolicyDetailPage />, { route: `/policies/${id}`, path: '/policies/:policyId' })
  await screen.findByRole('heading', { name: 'prod-strict' })
  // the library loads separately
  await screen.findByRole('list', { name: 'Library commands' })
}
const summary = () => within(screen.getByRole('complementary', { name: 'Policy summary' }))

describe('Server policies list', () => {
  it('lists each policy with its preset and opens one', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    const row = (await screen.findByText('prod-strict')).closest('tr')!
    expect(within(row).getByText('Standard')).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(4)
    fireEvent.click(row)
    expect(screen.getByTestId('location')).toHaveTextContent('/policies/1')
  })
})

describe('Server policy view', () => {
  it('shows the preset, summary and saved state', async () => {
    await openPolicy()
    expect(screen.getByRole('button', { name: /Standard/, pressed: true })).toBeInTheDocument()
    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(summary().getByText('With approval')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled()
  })

  it('applies a preset, then discards the change', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: /^Full/ }))
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    expect(
      screen.getByRole('switch', { name: 'Needs approval: systemctl {action:start|stop|restart} {unit:string}' }),
    ).not.toBeChecked()
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(screen.getByText('Saved')).toBeInTheDocument()
  })

  it('sets module actions one by one and in bulk, and becomes Custom', async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    fireEvent.click(files.getByRole('radio', { name: 'Upload: Allowed' }))
    expect(screen.getByText('Custom', { selector: 'strong' })).toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Off' }))
    expect(files.getByRole('radio', { name: 'Delete: Off' })).toBeChecked()
    expect(files.getByRole('radio', { name: 'Browse folders: Allowed' })).toBeChecked()
  })

  it('adds and validates allowed folders', async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    fireEvent.change(files.getByLabelText('Add an allowed folder'), { target: { value: '/opt/../etc' } })
    fireEvent.click(files.getByRole('button', { name: 'Add folder' }))
    expect(files.getByRole('alert')).toHaveTextContent('Use an absolute path')
    fireEvent.change(files.getByLabelText('Add an allowed folder'), { target: { value: '/opt/app/' } })
    fireEvent.click(files.getByRole('button', { name: 'Add folder' }))
    expect(within(files.getByRole('list', { name: 'Allowed folders' })).getByText('/opt/app')).toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Remove /srv' }))
    expect(files.queryByText('/srv')).not.toBeInTheDocument()
  })

  it('blocks commands and turns SSH off, then saves', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Block all' }))
    expect(screen.queryByRole('list', { name: 'Library commands' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Allow SSH' }))
    expect(summary().getByText('Blocked')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    await waitFor(() => expect(serverPolicyDb.policies[0]).toMatchObject({ commandMode: 'block', ssh: false }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it('previews what a role gets', async () => {
    await openPolicy()
    const preview = () => within(screen.getByRole('list', { name: /What .* gets/ }))
    await waitFor(() => expect(preview().getByText('SSH')).toBeInTheDocument())
    // Support covers production but has no SSH
    expect(preview().getAllByText('No access for this role').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'Intern' }))
    expect(preview().getByText(/No access\. Intern only covers/)).toBeInTheDocument()
  })
})
