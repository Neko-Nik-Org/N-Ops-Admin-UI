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

import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetAdminMock } from '@/data/mockAdmin'
import { resetCommandMock } from '@/data/mockCommands'
import { resetServerPolicyMock, serverPolicyDb } from '@/data/mockServerPolicies'
import { ServerPolicyDetailPage } from '@/pages/serverPolicies/details'
import { ServerPoliciesPage } from '@/pages/serverPolicies/list'
import { currentPreset } from '@/utils/serverPolicy'
import { makeUser, renderWithProviders, serveLiveReads } from '../../testUtils'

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

  it('points to Tags when there are no tags to attach a policy to', async () => {
    serveLiveReads({ tags: [] })
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    await screen.findByText('prod-strict')
    fireEvent.click(screen.getByRole('button', { name: 'New policy' }))
    const dialog = within(screen.getByRole('dialog', { name: 'New policy' }))
    expect(await dialog.findByRole('link', { name: 'Create a tag first' })).toHaveAttribute('href', '/admin/tags')
    expect(dialog.getByLabelText('Tag')).toBeDisabled()
    expect(dialog.getByRole('button', { name: 'Create policy' })).toBeDisabled()
  })

  it('creates a policy from a preset and opens it', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    await screen.findByText('prod-strict')
    fireEvent.click(screen.getByRole('button', { name: 'New policy' }))
    const dialog = within(screen.getByRole('dialog', { name: 'New policy' }))
    await dialog.findByRole('option', { name: 'staging' })

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'PROD-STRICT' } })
    fireEvent.change(dialog.getByLabelText('Run file actions as'), { target: { value: 'Deploy' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Create policy' }))
    expect(dialog.getByText('A policy called "PROD-STRICT" already exists.')).toBeInTheDocument()
    expect(dialog.getByText('Pick a tag.')).toBeInTheDocument()
    expect(dialog.getByText(/Use a Linux user name/)).toBeInTheDocument()

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'dev-open' } })
    fireEvent.change(dialog.getByLabelText('Tag'), { target: { value: '3' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Read-only' }))
    fireEvent.change(dialog.getByLabelText('Run file actions as'), { target: { value: 'deploy' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Create policy' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/policies/100'))
    const created = serverPolicyDb.policies.find((p) => p.policyId === 100)!
    expect(created).toMatchObject({ name: 'dev-open', tagId: 3, fileUser: 'deploy', commandMode: 'block', servers: [] })
    expect(currentPreset(created)).toBe('readonly')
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

  it('asks before the tab closes with unsaved changes', async () => {
    await openPolicy()
    const unload = () => {
      const e = new Event('beforeunload', { cancelable: true })
      window.dispatchEvent(e)
      return e.defaultPrevented
    }
    expect(unload()).toBe(false)
    fireEvent.click(screen.getByRole('switch', { name: 'Allow SSH' }))
    expect(unload()).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }))
    expect(unload()).toBe(false)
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
    const action = (name: string) => within(files.getByRole('radiogroup', { name }))
    fireEvent.click(action('Upload').getByRole('radio', { name: 'Allowed' }))
    expect(screen.getByText('Custom', { selector: 'strong' })).toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Off' }))
    expect(action('Delete').getByRole('radio', { name: 'Off' })).toBeChecked()
    expect(action('Browse folders').getByRole('radio', { name: 'Allowed' })).toBeChecked()
  })

  it('keeps only one module open at a time', async () => {
    await openPolicy()
    const toggle = (name: string) => within(screen.getByRole('region', { name })).getAllByRole('button')[0]
    expect(toggle('Files')).toHaveAttribute('aria-expanded', 'true')
    expect(toggle('Logs')).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle('Logs'))
    expect(toggle('Logs')).toHaveAttribute('aria-expanded', 'true')
    expect(toggle('Files')).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle('Logs'))
    expect(toggle('Logs')).toHaveAttribute('aria-expanded', 'false')
  })

  it('adds and validates allowed folders', async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    fireEvent.change(files.getByLabelText('Add an allowed folder'), { target: { value: '/opt/../etc' } })
    fireEvent.click(files.getByRole('button', { name: 'Add folder' }))
    expect(files.getByRole('alert')).toHaveTextContent('".." is blocked')
    fireEvent.change(files.getByLabelText('Add an allowed folder'), { target: { value: '/opt/app/' } })
    fireEvent.click(files.getByRole('button', { name: 'Add folder' }))
    expect(within(files.getByRole('list', { name: 'Allowed folders' })).getByText('/opt/app')).toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Remove /srv' }))
    expect(files.queryByText('/srv')).not.toBeInTheDocument()
  })

  it('asks before allowing a system folder or a parent that replaces entries', async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    const list = () => within(files.getByRole('list', { name: 'Allowed folders' }))
    const add = (path: string) => {
      fireEvent.change(files.getByLabelText('Add an allowed folder'), { target: { value: path } })
      fireEvent.click(files.getByRole('button', { name: /Add folder|Add anyway/ }))
    }

    add('/etc/nginx')
    expect(files.getByRole('alert')).toHaveTextContent('/etc/nginx is inside /etc')
    expect(list().queryByText('/etc/nginx')).not.toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Add anyway' }))
    expect(list().getByText('/etc/nginx')).toBeInTheDocument()

    add('/var/www/app')
    expect(files.getByRole('alert')).toHaveTextContent('Already covered: /var/www')

    add('/var')
    expect(files.getByRole('alert')).toHaveTextContent('Replaces /var/www, /var/log')
    fireEvent.click(files.getByRole('button', { name: 'Add anyway' }))
    expect(list().getByText('/var')).toBeInTheDocument()
    expect(list().queryByText('/var/www')).not.toBeInTheDocument()

    add('/proc/1')
    expect(files.getByRole('alert')).toHaveTextContent('/proc holds kernel and device files')
  })

  it("won't save an invalid file user or an empty folder list", async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    fireEvent.change(files.getByLabelText('Run file actions as'), { target: { value: 'bad user' } })
    expect(screen.getByRole('status')).toHaveTextContent("Can't save: Use a Linux user name")
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled()
    fireEvent.change(files.getByLabelText('Run file actions as'), { target: { value: 'root' } })
    expect(files.getByRole('alert')).toHaveTextContent('File actions will run as root')
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeEnabled()
    fireEvent.change(files.getByLabelText('Run file actions as'), { target: { value: 'www-data' } })
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeEnabled()
    for (const f of ['/var/www', '/srv', '/home', '/var/log']) fireEvent.click(files.getByRole('button', { name: `Remove ${f}` }))
    expect(files.getByText('Add at least one allowed folder, or turn every Files action off.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled()
  })

  it('warns when Selected has no commands ticked', async () => {
    await openPolicy()
    const warning = /No commands are ticked/
    expect(screen.queryByText(warning)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }))
    expect(screen.getByText(warning)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeEnabled()
  })

  it('flags saved folders that overlap or are system folders', async () => {
    serverPolicyDb.policies[0]!.folders = ['/var/www', '/var/www/app', '/etc']
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    const flagged = within(files.getByRole('list', { name: 'Check these allowed folders' }))
    expect(flagged.getAllByRole('listitem')).toHaveLength(2)
    expect(flagged.getByText(/Already covered: \/var\/www is allowed/)).toBeInTheDocument()
    expect(flagged.getByText(/^\/etc holds system config/)).toBeInTheDocument()
    fireEvent.click(files.getByRole('button', { name: 'Remove /var/www/app' }))
    expect(flagged.getAllByRole('listitem')).toHaveLength(1)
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

  it('renames a policy and moves it to another tag', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit name and tag' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Edit name and tag' }))
    await dialog.findByRole('option', { name: 'staging' })
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'Staging-Open' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(dialog.getByText('A policy called "Staging-Open" already exists.')).toBeInTheDocument()

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'prod-locked' } })
    fireEvent.change(dialog.getByLabelText('Tag'), { target: { value: '4' } })
    expect(dialog.getByRole('alert')).toHaveTextContent('Check they belong under the new tag')
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(serverPolicyDb.policies[0]).toMatchObject({ name: 'prod-locked', tagId: 4 }))
    expect(await screen.findByRole('heading', { name: 'prod-locked' })).toBeInTheDocument()
  })

  it("won't delete a policy servers use, and deletes an unused one", async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    const blocked = within(screen.getByRole('dialog', { name: "Can't delete this policy yet" }))
    expect(blocked.getByText(/used by 3 servers/)).toBeInTheDocument()
    fireEvent.click(blocked.getByRole('button', { name: 'OK' }))

    serverPolicyDb.policies[0]!.servers = []
    cleanup()
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete this policy?' })).getByRole('button', { name: 'Delete policy' }),
    )
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/policies$/))
    expect(serverPolicyDb.policies.some((p) => p.policyId === 1)).toBe(false)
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

describe('Server policy permissions', () => {
  it('greys out New policy without policy:server:create', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies', user: makeUser({ permissions: ['tag:create'] }) })
    await screen.findByText('prod-strict')
    expect(screen.getByRole('button', { name: 'New policy' })).toBeDisabled()
  })

  it('shows a policy read-only without edit, and Delete only with delete', async () => {
    renderWithProviders(<ServerPolicyDetailPage />, {
      route: '/policies/1',
      path: '/policies/:policyId',
      user: makeUser({ permissions: ['policy:server:delete'] }),
    })
    await screen.findByRole('heading', { name: 'prod-strict' })
    expect(screen.getByRole('note')).toHaveTextContent(/look but not change/)
    expect(screen.getByRole('button', { name: 'Edit name and tag' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
    expect(screen.getByRole('switch', { name: 'Allow SSH' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save policy' })).not.toBeInTheDocument()
  })

  it('lets someone with policy:server:edit change it', async () => {
    renderWithProviders(<ServerPolicyDetailPage />, {
      route: '/policies/1',
      path: '/policies/:policyId',
      user: makeUser({ permissions: ['policy:server:edit'] }),
    })
    await screen.findByRole('heading', { name: 'prod-strict' })
    expect(screen.queryByRole('note')).not.toBeInTheDocument()
    expect(screen.getByRole('switch', { name: 'Allow SSH' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
})
