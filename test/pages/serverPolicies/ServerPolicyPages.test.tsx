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

/** Tests for Access › Policies (list, new policy, policy view), on a fake `/policy/server-access` API. */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { ServerPolicyDetailPage } from '@/pages/serverPolicies/details'
import { ServerPoliciesPage } from '@/pages/serverPolicies/list'
import { ServerPolicyNewPage } from '@/pages/serverPolicies/new'
import { ApiError } from '@/utils/apiError'
import { serveCommands } from '../../fakeCommands'
import { serveServerPolicies, type FakePolicy } from '../../fakeServerPolicies'
import { api, makeUser, renderWithProviders, serveLiveReads } from '../../testUtils'

let db: FakePolicy[] = []

beforeEach(() => {
  serveLiveReads()
  serveCommands()
  db = serveServerPolicies()
})

const openPolicy = async (id = 1, name = 'prod-strict') => {
  renderWithProviders(<ServerPolicyDetailPage />, { route: `/policies/${id}`, path: '/policies/:policyId' })
  await screen.findByRole('heading', { name })
  // the library and the policy's commands load separately
  await screen.findByRole('list', { name: 'Library commands' })
}
const summary = () => within(screen.getByRole('complementary', { name: 'Policy summary' }))
const allowSwitch = (template: string) => screen.getByRole('checkbox', { name: `Allow ${template}` })

describe('Server policies list', () => {
  it('lists the policies from the API and opens one', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    const row = (await screen.findByText('prod-strict')).closest('tr')!
    expect(api.get).toHaveBeenCalledWith('/policy/server-access/list', { params: { limit: 100, offset: 0 } })
    expect(within(row).getByText('Production: changes need approval')).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(3)
    expect(screen.queryByText('Mock data')).not.toBeInTheDocument()
    fireEvent.click(row)
    expect(screen.getByTestId('location')).toHaveTextContent('/policies/1')
  })

  it('opens the New policy page', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    await screen.findByText('prod-strict')
    fireEvent.click(screen.getByRole('button', { name: 'New policy' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/policies/new')
  })

  it('explains a 403', async () => {
    api.get.mockRejectedValueOnce(new ApiError('Insufficient permissions', 403, 'E221'))
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies' })
    expect(await screen.findByText(/needs the policy:sa:view permission/)).toBeInTheDocument()
  })
})

describe('New server policy', () => {
  const openNew = async () => {
    renderWithProviders(<ServerPolicyNewPage />, { route: '/policies/new' })
    await screen.findByRole('list', { name: 'Library commands' })
  }

  it('checks the name, then creates the policy with its commands and every module', async () => {
    await openNew()
    expect(screen.getByRole('button', { name: /Standard/, pressed: true })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'PROD-STRICT' } })
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create policy' })).toBeEnabled())
    fireEvent.click(screen.getByRole('button', { name: 'Create policy' }))
    expect(screen.getByText('A policy called "PROD-STRICT" already exists.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'dev-open' } })
    fireEvent.change(screen.getByLabelText('Description'), { target: { value: ' Developer boxes ' } })
    fireEvent.click(allowSwitch('df -h'))
    fireEvent.click(allowSwitch('systemctl {action:start|stop|restart} {unit:string}'))
    fireEvent.click(screen.getByRole('switch', { name: 'Needs approval: systemctl {action:start|stop|restart} {unit:string}' }))
    fireEvent.click(screen.getByRole('button', { name: 'Create policy' }))

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/policies/100'))
    const body = api.post.mock.calls.find(([url]) => url === '/policy/server-access/create')![1] as Record<string, unknown>
    expect(body).toMatchObject({
      policy_name: 'dev-open',
      policy_description: 'Developer boxes',
      command_execution_policy_mode: 'SELECTIVE',
      interactive_shell_policy: { interactive_shell_access: 'NEEDS_APPROVAL' },
      server_metrics_policy: { allow_metrics_collection: true },
      server_logs_access_policy: { read_logs: 'ALLOWED', allowed_folder_paths: ['/var/log'] },
      file_system_access_policy: {
        browse_folders: 'ALLOWED',
        upload_files: 'NEEDS_APPROVAL',
        allowed_folder_paths: ['/var/www', '/srv', '/home', '/var/log'],
      },
    })
    const ids = (body.command_template_associations as Array<{ command_id: number; requires_approval: boolean }>).map((a) => [
      a.command_id,
      a.requires_approval,
    ])
    expect(ids.sort()).toEqual([
      [2, false],
      [8, true],
    ])
    expect(db.at(-1)).toMatchObject({ policy_id: 100, policy_name: 'dev-open' })
  })

  it("won't create a policy whose Files actions have no folder", async () => {
    await openNew()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    for (const f of ['/var/www', '/srv', '/home', '/var/log']) fireEvent.click(files.getByRole('button', { name: `Remove ${f}` }))
    expect(screen.getByRole('status')).toHaveTextContent("Can't create: Add at least one allowed folder")
    expect(screen.getByRole('button', { name: 'Create policy' })).toBeDisabled()
  })

  it('needs policy:sa:create', async () => {
    renderWithProviders(<ServerPolicyNewPage />, { route: '/policies/new', user: makeUser({ permissions: ['policy:sa:view'] }) })
    expect(await screen.findByRole('note')).toHaveTextContent('policy:sa:create')
    expect(screen.getByRole('button', { name: 'Create policy' })).toBeDisabled()
  })
})

describe('Server policy view', () => {
  it('reads the policy and its commands', async () => {
    await openPolicy()
    expect(screen.getByText('Production: changes need approval')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Standard/, pressed: true })).toBeInTheDocument()
    expect(screen.getByText('Saved')).toBeInTheDocument()
    expect(summary().getByText('With approval')).toBeInTheDocument()
    expect(summary().getByText('3 allowed, 1 with approval')).toBeInTheDocument()
    expect(allowSwitch('df -h')).toBeChecked()
    expect(allowSwitch('df -h')).toBeEnabled()
    expect(allowSwitch('uptime')).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled()
  })

  it('changes the commands with one PUT, and only then', async () => {
    await openPolicy()
    fireEvent.click(allowSwitch('uptime'))
    fireEvent.click(screen.getByRole('switch', { name: 'Needs approval: uptime' }))
    fireEvent.click(allowSwitch('df -h'))
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(api.put).toHaveBeenCalledWith('/policy/server-access/update/associations/1', {
      command_execution_policy_mode: 'SELECTIVE',
      command_template_associations: [
        { server_access_policy_id: 0, command_id: 3, requires_approval: false },
        { server_access_policy_id: 0, command_id: 4, requires_approval: true },
        { server_access_policy_id: 0, command_id: 8, requires_approval: true },
      ],
    })
    expect(api.patch).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Allow all' }))
    expect(screen.getByRole('switch', { name: 'Needs approval: uptime' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    await waitFor(() => expect(db[0]).toMatchObject({ command_execution_policy_mode: 'ALLOW_ALL', commands: [] }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
  })

  it("locks the commands it couldn't read, and saves the rest without them", async () => {
    const get = api.get.getMockImplementation()!
    api.get.mockImplementation(async (url: string, ...rest: unknown[]) => {
      if (url.includes('/get/associations/')) throw new ApiError('SQL Database error', 417, 'E112')
      return get(url, ...(rest as []))
    })
    renderWithProviders(<ServerPolicyDetailPage />, { route: '/policies/1', path: '/policies/:policyId' })
    await screen.findByRole('heading', { name: 'prod-strict' })
    expect(screen.getByText(/commands couldn't be read/)).toBeInTheDocument()
    expect(screen.getByText(/Couldn't load this policy's commands: SQL Database error/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Allow metrics' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()
    expect(api.patch).toHaveBeenCalledWith('/policy/server-access/update/server-metrics/1', { allow_metrics_collection: false })
  })

  it('shows every command allowed under "Allow all" when no command has rules', async () => {
    await openPolicy(2, 'staging-open')
    await waitFor(() => expect(summary().getByText('13 allowed')).toBeInTheDocument())
    expect(screen.getByRole('button', { name: /^Full/, pressed: true })).toBeInTheDocument()
  })

  it('says when the policy is gone', async () => {
    renderWithProviders(<ServerPolicyDetailPage />, { route: '/policies/9', path: '/policies/:policyId' })
    expect(await screen.findByText('That policy no longer exists.')).toBeInTheDocument()
  })

  it('saves only the parts that changed', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('switch', { name: 'Allow SSH' }))
    const files = within(screen.getByRole('region', { name: 'Files' }))
    fireEvent.click(within(files.getByRole('radiogroup', { name: 'Upload' })).getByRole('radio', { name: 'Allowed' }))
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(api.patch.mock.calls.map(([url]) => url)).toEqual([
      '/policy/server-access/update/interactive-shell/1',
      '/policy/server-access/update/file-system-access/1',
    ])
    expect(db[0]!.interactive_shell_policy).toEqual({ interactive_shell_access: 'DENIED' })
    expect(db[0]!.file_system_access_policy).toMatchObject({ upload_files: 'ALLOWED', delete_files: 'NEEDS_APPROVAL' })
  })

  it('says which parts were saved when a later one fails', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('switch', { name: 'Allow metrics' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Allow SSH' }))
    const patch = api.patch.getMockImplementation()!
    api.patch.mockImplementation(async (url: string, ...rest: unknown[]) => {
      if (url.includes('server-metrics')) throw new ApiError('SQL Database error', 417, 'E112')
      return patch(url, ...(rest as []))
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save policy' }))
    expect(await screen.findByText(/Saved before it failed: interactive-shell/)).toBeInTheDocument()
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

  it('applies a preset, command mode included, then discards it', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: /^Full/ }))
    expect(screen.getByText('Unsaved changes')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Full/, pressed: true })).toBeInTheDocument()
    expect(allowSwitch('uptime')).toBeChecked()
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
    fireEvent.click(files.getByRole('button', { name: 'Add anyway' }))
    expect(list().getByText('/etc/nginx')).toBeInTheDocument()

    add('/var/www/app')
    expect(files.getByRole('alert')).toHaveTextContent('Already covered: /var/www')

    add('/var')
    expect(files.getByRole('alert')).toHaveTextContent('Replaces /var/www, /var/log')
    fireEvent.click(files.getByRole('button', { name: 'Add anyway' }))
    expect(list().queryByText('/var/www')).not.toBeInTheDocument()

    add('/proc/1')
    expect(files.getByRole('alert')).toHaveTextContent('/proc holds kernel and device files')
  })

  it("won't save an empty folder list while Files actions are on", async () => {
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    for (const f of ['/var/www', '/srv', '/home', '/var/log']) fireEvent.click(files.getByRole('button', { name: `Remove ${f}` }))
    expect(files.getByText('Add at least one allowed folder, or turn every Files action off.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save policy' })).toBeDisabled()
  })

  it('flags saved folders that overlap or are system folders', async () => {
    ;(db[0]!.file_system_access_policy as { allowed_folder_paths: string[] }).allowed_folder_paths = [
      '/var/www',
      '/var/www/app',
      '/etc',
    ]
    await openPolicy()
    const files = within(screen.getByRole('region', { name: 'Files' }))
    const flagged = within(files.getByRole('list', { name: 'Check these allowed folders' }))
    expect(flagged.getAllByRole('listitem')).toHaveLength(2)
    fireEvent.click(files.getByRole('button', { name: 'Remove /var/www/app' }))
    expect(flagged.getAllByRole('listitem')).toHaveLength(1)
  })

  it('renames a policy and changes its description', async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Edit name and description' }))
    const dialog = within(screen.getByRole('dialog', { name: 'Edit name and description' }))
    expect(dialog.getByRole('button', { name: 'Save' })).toBeDisabled()
    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'Staging-Open' } })
    await waitFor(() => expect(dialog.getByRole('button', { name: 'Save' })).toBeEnabled())
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    expect(dialog.getByText('A policy called "Staging-Open" already exists.')).toBeInTheDocument()

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'prod-locked' } })
    fireEvent.change(dialog.getByLabelText('Description'), { target: { value: 'Locked down' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(db[0]).toMatchObject({ policy_name: 'prod-locked', policy_description: 'Locked down' }))
    expect(await screen.findByRole('heading', { name: 'prod-locked' })).toBeInTheDocument()
  })

  it("explains that a policy servers use can't be deleted, and deletes an unused one", async () => {
    await openPolicy()
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete this policy?' })).getByRole('button', { name: 'Delete policy' }),
    )
    expect(await screen.findByText(/servers still use this policy/)).toBeInTheDocument()
    expect(db.some((p) => p.policy_id === 1)).toBe(true)
  })

  it('deletes an unused policy and goes back to the list', async () => {
    await openPolicy(2, 'staging-open')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete this policy?' })).getByRole('button', { name: 'Delete policy' }),
    )
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/policies$/))
    expect(api.delete).toHaveBeenCalledWith('/policy/server-access/delete/2')
    expect(db.some((p) => p.policy_id === 2)).toBe(false)
  })
})

describe('Server policy permissions', () => {
  it('greys out New policy without policy:sa:create', async () => {
    renderWithProviders(<ServerPoliciesPage />, { route: '/policies', user: makeUser({ permissions: ['policy:sa:view'] }) })
    await screen.findByText('prod-strict')
    expect(screen.getByRole('button', { name: 'New policy' })).toBeDisabled()
  })

  it('shows a policy read-only without edit, and Delete only with delete', async () => {
    renderWithProviders(<ServerPolicyDetailPage />, {
      route: '/policies/1',
      path: '/policies/:policyId',
      user: makeUser({ permissions: ['policy:sa:view', 'policy:sa:delete'] }),
    })
    await screen.findByRole('heading', { name: 'prod-strict' })
    expect(screen.getByText(/look but not change/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled()
    expect(screen.getByRole('switch', { name: 'Allow SSH' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Save policy' })).not.toBeInTheDocument()
  })

  it('lets someone with policy:sa:edit change it', async () => {
    renderWithProviders(<ServerPolicyDetailPage />, {
      route: '/policies/1',
      path: '/policies/:policyId',
      user: makeUser({ permissions: ['policy:sa:view', 'policy:sa:edit'] }),
    })
    await screen.findByRole('heading', { name: 'prod-strict' })
    expect(screen.getByRole('switch', { name: 'Allow SSH' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete' })).toBeDisabled()
  })
})
