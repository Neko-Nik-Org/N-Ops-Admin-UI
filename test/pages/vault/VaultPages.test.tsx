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
 * Tests for the Vault (src/pages/vault): the home, a project's page and its sections. Projects and
 * variables run on a faked live API; config files, notes and the rest on the mock backend.
 */

import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { CurrentUser } from '@/types/auth'
import { resetAdminMock } from '@/data/mockAdmin'
import { resetVaultMock } from '@/data/mockVault'
import { vaultExtrasDb } from '@/data/mockVaultExtras'
import { VaultPage } from '@/pages/vault'
import { VaultFilesPage } from '@/pages/vault/files'
import { VaultSshPage } from '@/pages/vault/ssh'
import { selectedTagIdAtom } from '@/store/selectedTag'
import { ApiError } from '@/utils/apiError'
import { api, makeUser, RAW_ORG_INFO, RAW_PROJECTS, rawProject, renderWithProviders, serveLiveReads } from '../../testUtils'
import { serveSecretKeys, type FakeKey } from '../../fakeSecretKeys'

/** A throwaway Ed25519 key pair (OpenSSH format) for the import form. */
const TEST_PRIVATE_KEY = `-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
QyNTUxOQAAACD9KM8/WkS59mzShHnMe2sSP2MkqCwROpMCo6HE0u7t9wAAAJCBzuUXgc7l
FwAAAAtzc2gtZWQyNTUxOQAAACD9KM8/WkS59mzShHnMe2sSP2MkqCwROpMCo6HE0u7t9w
AAAECNIx9sYXn+7RmoB9URAVvxW2Wk8Y+G7GNhH0RM5QN6pP0ozz9aRLn2bNKEecx7axI/
YySoLBE6kwKjocTS7u33AAAAB21lQGhvc3QBAgMEBQY=
-----END OPENSSH PRIVATE KEY-----`
const TEST_PUBLIC_KEY = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIP0ozz9aRLn2bNKEecx7axI/YySoLBE6kwKjocTS7u33 me@host'

const KEY_PERMS = ['vault:keys:view', 'vault:keys:create', 'vault:keys:edit', 'vault:keys:delete']
const PROJECT_PERMS = [
  'vault:project:view',
  'vault:project:create',
  'vault:project:edit',
  'vault:project:delete',
  'user:view',
  ...KEY_PERMS,
]

/** Opens the Vault at `route` (/vault, /vault/1, /vault/1/env), with the top bar's tag set to `tagId`. Other URLs show the location probe. */
const openAt = (route: string, user: CurrentUser = makeUser({ permissions: PROJECT_PERMS }), tagId: number | null = null) => {
  const depth = route.split('?')[0]!.split('/').filter(Boolean).length
  const path = ['/vault', '/vault', '/vault/:projectId', '/vault/:projectId/:section'][depth]
  const result = renderWithProviders(<VaultPage />, { route, path, user })
  if (tagId !== null) act(() => result.store.set(selectedTagIdAtom, tagId))
  return result
}

const dialog = () => screen.getByRole('dialog')
const projectsTable = () => screen.findByRole('region', { name: 'Projects' })
/** A project row on the home page: a link whose name starts with the project's. */
const projectRow = (name: string) => screen.getByRole('link', { name: new RegExp(`^${name}`) })
/** The list card of a section, e.g. "Variables in production". */
const card = (name: string) => screen.findByRole('region', { name })
/** A row of a list card: its button (named `name`) and the buttons beside it. */
const rowOf = (name: string) => screen.getByRole('button', { name }).parentElement as HTMLElement
/** The panel beside a list, opened on `name`. */
const panel = (name: string) => screen.findByRole('complementary', { name })
const sections = () => screen.getByRole('navigation', { name: 'Project sections' })

/** The fake API's secret keys, fresh for each test. */
let keys: FakeKey[]

beforeEach(() => {
  resetAdminMock()
  resetVaultMock()
  serveLiveReads() // real tags 1–4: production, staging, development, internal
  keys = serveSecretKeys()
})

describe('Vault home', () => {
  it('lists projects with their description and a certificate warning, and opens one', async () => {
    openAt('/vault')
    await projectsTable()
    expect(screen.getByText('4 of 4 projects')).toBeInTheDocument()
    expect(await screen.findByText('Cert expires in 11 days')).toBeInTheDocument()
    const payments = projectRow('payments-api')
    expect(within(payments).getByText('Card payments and payouts.')).toBeInTheDocument()
    expect(within(payments).getByText('Cert expires in 11 days')).toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'Members' })).not.toBeInTheDocument()
    fireEvent.click(payments)
    expect(screen.getByTestId('location')).toHaveTextContent('/vault/1')
  })

  it('shows when each project was made, and edits or deletes one from its row without opening it', async () => {
    openAt('/vault')
    await projectsTable()
    expect(screen.getByText('Created')).toBeInTheDocument()
    expect(screen.getByText('Actions')).toBeInTheDocument()
    const payments = projectRow('payments-api')
    expect(within(payments).getByText('Nov 1, 2026')).toBeInTheDocument()
    fireEvent.click(within(payments).getByRole('button', { name: 'Edit payments-api' }))
    expect(within(dialog()).getByRole('heading', { name: 'Edit project' })).toBeInTheDocument()
    // still on the list: the click didn't open the project
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))
    fireEvent.click(within(payments).getByRole('button', { name: 'Delete payments-api' }))
    expect(within(dialog()).getByRole('heading', { name: 'Delete project' })).toBeInTheDocument()
    expect(screen.queryByTestId('location')).not.toBeInTheDocument()
  })

  it('hides the row actions without vault:project:edit and vault:project:delete', async () => {
    openAt('/vault', makeUser({ permissions: ['vault:project:view'] }))
    await projectsTable()
    expect(screen.queryByRole('button', { name: 'Edit payments-api' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete payments-api' })).not.toBeInTheDocument()
    expect(screen.queryByText('Actions')).not.toBeInTheDocument()
  })

  it('narrows the list to the top bar’s tag, without a filter of its own', async () => {
    serveLiveReads({
      projects: [
        { ...rawProject(1, 'payments-api'), details: { description: '', environments: [1, 2] } },
        { ...rawProject(2, 'web'), details: { description: '', environments: [3] } },
        rawProject(3, 'billing'), // made before environments: every tag
      ],
    })
    const { store } = openAt('/vault')
    await projectsTable()
    expect(screen.queryByLabelText('Filter by environment')).not.toBeInTheDocument()
    expect(screen.getByText('3 of 3 projects')).toBeInTheDocument()
    act(() => store.set(selectedTagIdAtom, 3))
    expect(await screen.findByText('2 of 3 projects in development')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^payments-api/ })).not.toBeInTheDocument()
  })

  it('finds projects by name', async () => {
    openAt('/vault')
    await projectsTable()
    fireEvent.change(screen.getByPlaceholderText('Find a project'), { target: { value: 'bill' } })
    expect(screen.getByText('1 of 4 projects')).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Find a project'), { target: { value: 'nothing-like-this' } })
    expect(screen.getByText('No project matches this search.')).toBeInTheDocument()
  })

  it('creates a project with its environments through the API and opens it', async () => {
    const projects = [...RAW_PROJECTS]
    serveLiveReads({ projects })
    api.post.mockImplementation(async (url: string, data?: unknown) => {
      const body = data as { project_name: string; details: Record<string, unknown> }
      if (url === '/vault/project/create') projects.unshift({ ...rawProject(5, body.project_name), details: body.details })
      return { data: undefined }
    })
    openAt('/vault')
    await projectsTable()
    fireEvent.click(screen.getByRole('button', { name: 'New project' }))
    const form = within(dialog())
    // production, staging and development are ticked; internal isn't an environment name
    expect(await form.findByRole('checkbox', { name: 'production' })).toBeChecked()
    expect(form.getByRole('checkbox', { name: 'internal' })).not.toBeChecked()
    fireEvent.click(form.getByRole('checkbox', { name: 'development' }))
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'data-platform' } })
    fireEvent.click(form.getByRole('button', { name: 'Create project' }))
    expect(await screen.findByText('Created data-platform.')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/vault/project/create', {
      project_name: 'data-platform',
      details: { description: '', environments: [1, 2] },
    })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/vault/5'))
  })

  it('checks the project name before calling the API', async () => {
    openAt('/vault')
    await projectsTable()
    fireEvent.click(screen.getByRole('button', { name: 'New project' }))
    const form = within(dialog())
    await form.findByRole('checkbox', { name: 'production' })
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'Data Platform' } })
    fireEvent.click(form.getByRole('button', { name: 'Create project' }))
    expect(await form.findByText(/Use 2 to 40 lowercase letters/)).toBeInTheDocument()
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'web' } })
    fireEvent.click(form.getByRole('button', { name: 'Create project' }))
    expect(await form.findByText('A project called "web" already exists.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalledWith('/vault/project/create', expect.anything())
  })

  it('explains a duplicate name the API reports', async () => {
    api.post.mockRejectedValue(new ApiError('SQL Database error', 417))
    openAt('/vault')
    await projectsTable()
    fireEvent.click(screen.getByRole('button', { name: 'New project' }))
    await within(dialog()).findByRole('checkbox', { name: 'production' })
    fireEvent.change(within(dialog()).getByLabelText('Name'), { target: { value: 'web-two' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Create project' }))
    expect(await within(dialog()).findByText(/already exists|plan/)).toBeInTheDocument()
  })

  it('hides New project without vault:project:create, and disables it at the plan quota', async () => {
    const { unmount } = openAt('/vault', makeUser({ permissions: ['vault:project:view'] }))
    await projectsTable()
    expect(screen.queryByRole('button', { name: 'New project' })).not.toBeInTheDocument()
    unmount()
    serveLiveReads({ orgInfo: { ...RAW_ORG_INFO, current_ss_project_count: 10, ss_project_limit: 10 } })
    openAt('/vault', makeUser({ permissions: ['vault:project:view', 'vault:project:create'] }))
    await projectsTable()
    await waitFor(() => expect(screen.getByRole('button', { name: 'New project' })).toBeDisabled())
  })

  it('explains a missing vault:project:view permission', async () => {
    api.get.mockImplementation(async (url: string) => {
      if (url === '/vault/project/list') throw new ApiError('Insufficient permissions', 403)
      return { data: [] }
    })
    openAt('/vault', makeUser({ permissions: [] }))
    expect(await screen.findByText(/You need the “View vault projects” permission/)).toBeInTheDocument()
  })
})

describe('Vault project page', () => {
  it('opens a project on its variables, and the old Conf folder on its config files', async () => {
    const { unmount } = openAt('/vault/1')
    expect(await screen.findByTestId('location')).toHaveTextContent('/vault/1/env')
    unmount()
    openAt('/vault/1/conf')
    expect(await card('Config files in production')).toBeInTheDocument()
  })

  it('says when a project does not exist', async () => {
    openAt('/vault/99/env')
    expect(await screen.findByText(/This project doesn't exist/)).toBeInTheDocument()
  })

  it('shows the header, Back, section tabs with counts and the footnote, without a path', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    expect(screen.queryByRole('navigation', { name: 'Path' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back' })).toHaveAttribute('href', '/vault')
    expect(screen.getByRole('heading', { level: 1, name: 'payments-api' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit project' })).toBeInTheDocument()
    const nav = sections()
    expect(within(nav).queryByRole('link', { name: /Files|SSH keys|API keys|Members/ })).not.toBeInTheDocument()
    const variables = within(nav).getByRole('link', { name: /Environment variables/ })
    expect(variables).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(variables).toHaveTextContent('7')) // production's variables
    expect(within(nav).getByRole('link', { name: /Certificates/ })).toHaveAttribute('href', '/vault/1/certs')
    expect(screen.getByText(/Values are encrypted with payments-api's key/)).toBeInTheDocument()
  })

  it('opens on production under "All tags", without an environment picker of its own', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    expect(screen.queryByLabelText('Environment')).not.toBeInTheDocument()
  })

  it('follows the top bar’s tag in every per-environment section', async () => {
    const { store } = openAt('/vault/1/env')
    await card('Variables in production')
    act(() => store.set(selectedTagIdAtom, 2))
    expect(await card('Variables in staging')).toBeInTheDocument()
    fireEvent.click(within(sections()).getByRole('link', { name: /Config files/ }))
    expect(await card('Config files in staging')).toBeInTheDocument()
  })

  it('says when the project doesn’t use the top bar’s tag', async () => {
    serveLiveReads({ projects: [{ ...rawProject(1, 'payments-api'), details: { description: '', environments: [1] } }] })
    serveSecretKeys()
    openAt('/vault/1/env', undefined, 3)
    expect(await screen.findByText(/payments-api doesn't use development/)).toBeInTheDocument()
  })

  it('edits the project, keeping other details keys', async () => {
    serveLiveReads({ projects: [{ ...rawProject(2, 'web'), details: { description: 'Site', owner_team: 'frontend' } }] })
    api.put.mockResolvedValue({ data: undefined })
    openAt('/vault/2/env')
    fireEvent.click(await screen.findByRole('button', { name: 'Edit project' }))
    const form = within(dialog())
    await form.findByRole('checkbox', { name: 'internal' })
    fireEvent.click(form.getByRole('checkbox', { name: 'internal' })) // all four were on: turn one off
    fireEvent.change(form.getByLabelText('Name'), { target: { value: 'website' } })
    fireEvent.click(form.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Saved website.')).toBeInTheDocument()
    expect(api.put).toHaveBeenCalledWith('/vault/project/update/2', {
      project_name: 'website',
      details: { description: 'Site', owner_team: 'frontend', environments: [1, 2, 3] },
    })
  })

  it('deletes a project after warning that everything goes', async () => {
    api.delete.mockResolvedValue({ data: undefined })
    openAt('/vault/3/env')
    fireEvent.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(within(dialog()).getByText(/removed permanently/)).toBeInTheDocument()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Delete project' }))
    expect(await screen.findByText('Deleted billing.')).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledWith('/vault/project/delete/3')
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent(/^\/vault$/))
  })

  it('hides Edit and Delete without the vault:project permissions', async () => {
    openAt('/vault/1/env', makeUser({ permissions: ['vault:project:view', ...KEY_PERMS] }))
    await card('Variables in production')
    expect(screen.queryByRole('button', { name: 'Edit project' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument()
  })
})

describe('Vault: variables', () => {
  it('lists one environment, masks values and reveals one through the API', async () => {
    openAt('/vault/1/env')
    const list = await card('Variables in production')
    expect(api.get).toHaveBeenCalledWith('/vault/secret/keys/list', {
      params: { project_id: 1, tag_id: 1, limit: 100, offset: 0 },
    })
    expect(within(list).getByText('DATABASE_URL')).toBeInTheDocument()
    expect(within(list).queryByText('SESSION_SECRET')).not.toBeInTheDocument() // another project
    fireEvent.click(within(list).getByRole('button', { name: 'Reveal DATABASE_URL' }))
    expect(await within(list).findByText(/sslmode=require/)).toBeInTheDocument()
    expect(api.get).toHaveBeenCalledWith('/vault/secret/keys/read/1/3')
  })

  it('shows a hidden variable without reveal or copy', async () => {
    openAt('/vault/1/env')
    const list = await card('Variables in production')
    expect(within(rowOf('STRIPE_SECRET_KEY')).getByText('Hidden')).toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Reveal STRIPE_SECRET_KEY' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: 'Copy STRIPE_SECRET_KEY' })).not.toBeInTheDocument()
  })

  it('adds a variable inline, hidden, without an approval switch', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }))
    const form = within(screen.getByRole('form', { name: 'New variable in production' }))
    fireEvent.change(form.getByLabelText('Variable name'), { target: { value: 'webhook secret' } })
    expect(form.getByLabelText('Variable name')).toHaveValue('WEBHOOK_SECRET')
    fireEvent.change(form.getByLabelText('Value'), { target: { value: 'whsec_123' } })
    expect(form.queryByRole('switch', { name: /Needs approval/ })).not.toBeInTheDocument()
    fireEvent.click(form.getByRole('switch', { name: /Hidden/ }))
    fireEvent.click(form.getByRole('button', { name: 'Save variable' }))
    expect(await screen.findByText('WEBHOOK_SECRET added to production as v1.')).toBeInTheDocument()
    expect(api.post).toHaveBeenCalledWith('/vault/secret/keys/create', {
      project_id: 1,
      tag_id: 1,
      secret_name: 'WEBHOOK_SECRET',
      secret_value: 'whsec_123',
      hide_from_ui: true,
      details: { note: 'Created', created_by: 'Priya Rao' },
    })
    const made = keys.find((k) => k.name === 'WEBHOOK_SECRET')!
    expect(vaultExtrasDb.approvalSecrets).not.toContain(made.secretId)
  })

  it('checks the name, duplicates and the 255-byte limit before calling the API', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'Add variable' }))
    const form = within(screen.getByRole('form', { name: 'New variable in production' }))
    const save = () => fireEvent.click(form.getByRole('button', { name: 'Save variable' }))
    fireEvent.change(form.getByLabelText('Variable name'), { target: { value: '1ST' } })
    fireEvent.change(form.getByLabelText('Value'), { target: { value: 'x' } })
    save()
    expect(form.getByRole('alert')).toHaveTextContent('not starting with a number')
    fireEvent.change(form.getByLabelText('Variable name'), { target: { value: 'LOG_LEVEL' } })
    save()
    expect(form.getByRole('alert')).toHaveTextContent('LOG_LEVEL already exists in production')
    fireEvent.change(form.getByLabelText('Variable name'), { target: { value: 'BIG' } })
    fireEvent.change(form.getByLabelText('Value'), { target: { value: 'x'.repeat(256) } })
    save()
    expect(form.getByRole('alert')).toHaveTextContent('Values can be at most 255 bytes.')
    expect(api.post).not.toHaveBeenCalledWith('/vault/secret/keys/create', expect.anything())
  })

  it('saves a new version as hidden with the Hidden switch, which starts as the current version is', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'LOG_LEVEL' }))
    fireEvent.click(await screen.findByRole('button', { name: 'New version' }))
    const hidden = screen.getByRole('switch', { name: /Hidden/ })
    expect(hidden).not.toBeChecked()
    fireEvent.change(screen.getByLabelText('New value for LOG_LEVEL'), { target: { value: 'error' } })
    fireEvent.click(hidden)
    fireEvent.click(screen.getByRole('button', { name: 'Save v2' }))
    expect(await screen.findByText('LOG_LEVEL saved as v2.')).toBeInTheDocument()
    expect(api.put).toHaveBeenCalledWith('/vault/secret/keys/update', expect.objectContaining({ hide_from_ui: true }))
  })

  it('saves a new version from the opened row and rolls back from its versions', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'LOG_LEVEL' }))
    fireEvent.click(await screen.findByRole('button', { name: 'New version' }))
    fireEvent.change(screen.getByLabelText('New value for LOG_LEVEL'), { target: { value: 'error' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save v2' }))
    expect(await screen.findByText('LOG_LEVEL saved as v2.')).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Roll back to v1' }))
    expect(await screen.findByText('LOG_LEVEL rolled back to v1.')).toBeInTheDocument()
    expect(keys.find((k) => k.name === 'LOG_LEVEL' && k.tagId === 1)?.current).toBe(1)
  })

  it('views an older version’s value, but never the current one here or a hidden one', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'DATABASE_URL' }))
    fireEvent.click(await screen.findByRole('button', { name: 'View v1' }))
    expect(await screen.findByText('postgres://payments:Xk2v9Qe1@db-primary.internal:5432/payments')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'View v3' })).not.toBeInTheDocument() // current: Reveal above
    fireEvent.click(screen.getByRole('button', { name: 'Hide v1' }))
    expect(screen.queryByText('postgres://payments:Xk2v9Qe1@db-primary.internal:5432/payments')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.click(screen.getByRole('button', { name: 'STRIPE_SECRET_KEY' }))
    await screen.findByRole('button', { name: 'Roll back to v1' })
    expect(screen.queryByRole('button', { name: 'View v2' })).not.toBeInTheDocument() // hidden
  })

  it('has no approval controls: reveal, copy and older versions read straight away', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    expect(screen.queryByText('Approval')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'DATABASE_URL' }))
    await screen.findByRole('button', { name: 'View v1' })
    expect(screen.queryByRole('button', { name: /approval/i })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reveal DATABASE_URL' }))
    expect(await screen.findAllByText(/Hd7Wq4Ns/)).not.toHaveLength(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('deletes a variable by project, tag and id', async () => {
    openAt('/vault/1/env')
    await card('Variables in production')
    fireEvent.click(screen.getByRole('button', { name: 'QUEUE_URL' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete QUEUE_URL' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Delete variable' }))
    expect(await screen.findByText('Deleted QUEUE_URL from production.')).toBeInTheDocument()
    expect(api.delete).toHaveBeenCalledWith('/vault/secret/keys/delete', { params: { project_id: 1, tag_id: 1, secret_id: 9 } })
    await waitFor(() => expect(screen.queryByText('QUEUE_URL')).not.toBeInTheDocument())
  })

  it('imports a .env file into the open environment', async () => {
    openAt('/vault/1/env', undefined, 3)
    await card('Variables in development')
    fireEvent.click(screen.getByRole('button', { name: 'Import .env' }))
    fireEvent.change(within(dialog()).getByLabelText('.env contents'), {
      target: { value: 'DATABASE_URL=postgres://dev2\nCACHE_TTL=60' },
    })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Import' }))
    expect(await screen.findByText('Imported: 1 new, 1 changed, 0 unchanged.')).toBeInTheDocument()
    expect(await screen.findByText('CACHE_TTL')).toBeInTheDocument()
    expect(keys.find((k) => k.name === 'DATABASE_URL' && k.tagId === 3)?.current).toBe(2)
  })

  it('only offers what the vault:keys permissions allow', async () => {
    const { unmount } = openAt(
      '/vault/1/env',
      makeUser({ permissions: [...PROJECT_PERMS.filter((p) => !p.startsWith('vault:keys')), 'vault:keys:view'] }),
    )
    await card('Variables in production')
    expect(screen.queryByRole('button', { name: 'Add variable' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Import .env' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'LOG_LEVEL' }))
    await screen.findByText('Versions')
    expect(screen.queryByRole('button', { name: 'New version' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete LOG_LEVEL' })).not.toBeInTheDocument()
    unmount()
    openAt('/vault/1/env', makeUser({ permissions: PROJECT_PERMS.filter((p) => !p.startsWith('vault:keys')) }))
    expect(await screen.findByText(/View secret keys” permission \(vault:keys:view\)/)).toBeInTheDocument()
  })
})

describe('Vault: config files', () => {
  it('lists the environment’s files, opens one, saves an edit and shows the diff', async () => {
    openAt('/vault/1/configs')
    await card('Config files in production')
    fireEvent.click(screen.getByRole('button', { name: 'app.yaml' }))
    const file = within(await panel('app.yaml'))
    expect(await file.findByText(/replicas: 4/)).toBeInTheDocument()
    fireEvent.click(file.getByRole('button', { name: 'Edit' }))
    const editor = file.getByLabelText('New content') as HTMLTextAreaElement
    fireEvent.change(editor, { target: { value: editor.value.replace('replicas: 4', 'replicas: 6') } })
    fireEvent.change(file.getByLabelText('Reason for the change'), { target: { value: 'Scale up' } })
    fireEvent.click(file.getByRole('button', { name: 'Save v3' }))
    expect(await screen.findByText('Saved app.yaml as v3.')).toBeInTheDocument()
    expect(await file.findByText(/replicas: 6/)).toBeInTheDocument()
    fireEvent.click(await screen.findByRole('button', { name: 'Compare versions' }))
    fireEvent.click(await within(dialog()).findByRole('button', { name: /^v2/ }))
    expect(await screen.findByText('v2 → v3 (in use)')).toBeInTheDocument()
  })

  it('adds a config file to the open environment', async () => {
    openAt('/vault/1/configs')
    await card('Config files in production')
    fireEvent.click(screen.getByRole('button', { name: 'Add config file' }))
    const form = within(await screen.findByRole('dialog'))
    fireEvent.change(form.getByLabelText('File name'), { target: { value: 'redis.conf' } })
    expect(await form.findByLabelText('Tag')).toHaveValue('1')
    fireEvent.change(form.getByLabelText('Contents'), { target: { value: 'maxmemory 2gb' } })
    fireEvent.click(form.getByRole('button', { name: 'Create file' }))
    expect(await screen.findByText('Created redis.conf.')).toBeInTheDocument()
    expect(await within(await panel('redis.conf')).findByText('maxmemory 2gb')).toBeInTheDocument()
  })

  it('deletes a file after confirming', async () => {
    openAt('/vault/1/configs')
    await card('Config files in production')
    fireEvent.click(screen.getByRole('button', { name: 'worker.toml' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete worker.toml' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Delete config file' })).getByRole('button', { name: 'Delete file' }),
    )
    expect(await screen.findByText('Deleted worker.toml.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('worker.toml', { selector: 'span' })).not.toBeInTheDocument())
  })
})

describe('Vault: notes', () => {
  it('lists notes you own or that are shared with you, and opens the newest', async () => {
    openAt('/vault/1/notes')
    const list = await card('Notes')
    expect(within(list).getByText('On-call runbook')).toBeInTheDocument()
    expect(within(list).getByText('Break-glass DB access')).toBeInTheDocument()
    expect(within(list).queryByText("Priya's interview notes")).not.toBeInTheDocument()
  })

  it('lets you edit a note shared to edit, but not share or delete it', async () => {
    openAt('/vault/1/notes')
    fireEvent.click(within(await card('Notes')).getByText('On-call runbook'))
    expect(await screen.findByText(/Post-incident: write it up/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Share' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Delete On-call runbook' })).not.toBeInTheDocument()
  })

  it('creates a note', async () => {
    openAt('/vault/1/notes')
    await card('Notes')
    fireEvent.click(screen.getByRole('button', { name: 'New note' }))
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Wi-Fi' } })
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'guest / hunter2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create note' }))
    expect(await screen.findByText('Note created. Only you can see it until you share it.')).toBeInTheDocument()
    expect(await within(await card('Notes')).findByText('Wi-Fi')).toBeInTheDocument()
  })

  it('shares your own note with someone and makes a public link', async () => {
    openAt('/vault/1/notes')
    fireEvent.click(within(await card('Notes')).getByText('Break-glass DB access'))
    fireEvent.click(await screen.findByRole('button', { name: 'Share' }))
    expect(await within(dialog()).findByLabelText('Access for Priya Rao')).toHaveValue('read')
    fireEvent.change(within(dialog()).getByLabelText('Access for Marcus Chen'), { target: { value: 'edit' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Save access' }))
    expect(await screen.findByText('Sharing updated.')).toBeInTheDocument()
    fireEvent.change(within(dialog()).getByLabelText('Expires after'), { target: { value: 'never' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Create link' }))
    expect(await screen.findByText('Link created.')).toBeInTheDocument()
  })
})

describe('Vault: org files', () => {
  const openFiles = (user: CurrentUser = makeUser({ permissions: PROJECT_PERMS })) =>
    renderWithProviders(<VaultFilesPage />, { route: '/vault/files', path: '/vault/files', user })

  it('uploads a file, guessing its type, and asks before downloading one that needs approval', async () => {
    openFiles()
    const list = await card('Files')
    expect(within(list).getByText('GeoLite2-City.mmdb')).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('button', { name: 'Download GeoLite2-City.mmdb' }))
    expect(await screen.findByText('Downloading GeoLite2-City.mmdb. Logged in the audit log.')).toBeInTheDocument()
    expect(within(rowOf('apple-pay-merchant.p12')).getByText('Needs approval')).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('button', { name: 'apple-pay-merchant.p12' }))
    expect(within(dialog()).getByRole('heading', { name: 'Request access' })).toBeInTheDocument()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))

    fireEvent.click(screen.getByRole('button', { name: 'Upload file' }))
    const form = within(dialog())
    fireEvent.click(form.getByRole('button', { name: 'Upload' }))
    expect(form.getByText('Pick a file.')).toBeInTheDocument()
    const file = new File(['{"type":"service_account"}'], 'ci-bot.json', { type: 'application/json' })
    fireEvent.change(form.getByLabelText('File'), { target: { files: [file] } })
    expect(form.getByLabelText('File name')).toHaveValue('ci-bot.json')
    expect(form.getByLabelText('Type')).toHaveValue('JSON')
    fireEvent.click(form.getByRole('button', { name: 'Upload' }))
    expect(await screen.findByText('ci-bot.json uploaded and encrypted with the org key.')).toBeInTheDocument()
    expect(await within(list).findByText('ci-bot.json')).toBeInTheDocument()
  })

  it('turns approval on for a file and deletes one', async () => {
    openFiles()
    const list = await card('Files')
    fireEvent.click(within(list).getByRole('button', { name: 'Ask for approval to download GeoLite2-City.mmdb' }))
    expect(await screen.findByText('GeoLite2-City.mmdb now needs approval to download.')).toBeInTheDocument()
    fireEvent.click(within(list).getByRole('button', { name: 'Delete gcp-service-account.json' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: /^Delete/ }))
    await waitFor(() => expect(within(list).queryByText('gcp-service-account.json')).not.toBeInTheDocument())
  })

  it('only lets editors upload, change or delete files', async () => {
    openFiles(makeUser({ permissions: ['vault:project:view'] }))
    const list = await card('Files')
    expect(screen.queryByRole('button', { name: 'Upload file' })).not.toBeInTheDocument()
    expect(within(list).queryByRole('button', { name: /^Delete / })).not.toBeInTheDocument()
    expect(within(list).getByRole('button', { name: 'Download GeoLite2-City.mmdb' })).toBeInTheDocument()
  })
})

describe('Vault: org SSH keys', () => {
  const openSsh = () =>
    renderWithProviders(<VaultSshPage />, {
      route: '/vault/ssh-keys',
      path: '/vault/ssh-keys',
      user: makeUser({ permissions: PROJECT_PERMS }),
    })

  it('generates a key, refusing a name in use, and opens it', async () => {
    openSsh()
    await card('SSH keys')
    fireEvent.click(screen.getByRole('button', { name: 'Generate key' }))
    fireEvent.change(within(dialog()).getByLabelText('Key name'), { target: { value: 'deploy-bot' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Generate' }))
    expect(await within(dialog()).findByText('A key called deploy-bot already exists.')).toBeInTheDocument()
    fireEvent.change(within(dialog()).getByLabelText('Key name'), { target: { value: 'backups' } })
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Generate' }))
    expect(await screen.findByText('Key pair generated. The private key is encrypted at once.')).toBeInTheDocument()
    expect(await panel('backups')).toBeInTheDocument()
  })

  it('adds an existing public key', async () => {
    openSsh()
    await card('SSH keys')
    fireEvent.click(screen.getByRole('button', { name: 'Add existing key' }))
    const form = within(dialog())
    fireEvent.change(form.getByLabelText(/^Key name/), { target: { value: 'partner-sftp' } })
    fireEvent.change(form.getByLabelText(/^Public key/), {
      target: { value: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl partner' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Add key' }))
    expect(await screen.findByText('Public key added.')).toBeInTheDocument()
    const key = within(await panel('partner-sftp'))
    expect(key.getByText('Not stored. This entry holds only the public key.')).toBeInTheDocument()
    expect(key.queryByRole('button', { name: 'Regenerate key pair' })).not.toBeInTheDocument()
  })

  it('works out the public key from a pasted private key, and flags one that doesn’t match', async () => {
    openSsh()
    await card('SSH keys')
    fireEvent.click(screen.getByRole('button', { name: 'Add existing key' }))
    const form = within(dialog())
    expect(form.getByRole('button', { name: 'Generate from private key' })).toBeDisabled()
    const fields = form.getAllByRole('textbox').map((el) => el.id)
    expect(fields.indexOf('ssh-add-priv')).toBeLessThan(fields.indexOf('ssh-add-pub'))
    fireEvent.change(form.getByLabelText(/^Key name/), { target: { value: 'ops-laptop' } })
    fireEvent.change(form.getByLabelText('Private key'), { target: { value: TEST_PRIVATE_KEY } })
    await waitFor(() => expect(form.getByLabelText(/^Public key/)).toHaveValue(TEST_PUBLIC_KEY))
    expect(form.getByText(/Worked out from the private key/)).toBeInTheDocument()
    // a public key that belongs to another key is caught before saving
    fireEvent.change(form.getByLabelText(/^Public key/), {
      target: { value: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl partner' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Add key' }))
    expect(await form.findByRole('alert')).toHaveTextContent("doesn't belong to the private key")
    // Generate replaces it with the right one
    fireEvent.click(form.getByRole('button', { name: 'Generate from private key' }))
    await waitFor(() => expect(form.getByLabelText(/^Public key/)).toHaveValue(TEST_PUBLIC_KEY))
    fireEvent.click(form.getByRole('button', { name: 'Add key' }))
    expect(await screen.findByText('Private key added and encrypted.')).toBeInTheDocument()
  })

  it('asks for the public key when the private key can’t be read', async () => {
    openSsh()
    await card('SSH keys')
    fireEvent.click(screen.getByRole('button', { name: 'Add existing key' }))
    const form = within(dialog())
    fireEvent.change(form.getByLabelText(/^Key name/), { target: { value: 'broken' } })
    fireEvent.change(form.getByLabelText('Private key'), { target: { value: 'not a key' } })
    expect(await form.findByText(/Paste the whole private key/)).toBeInTheDocument()
    fireEvent.click(form.getByRole('button', { name: 'Add key' }))
    expect(await form.findByRole('alert')).toHaveTextContent("couldn't be worked out from this private key")
  })

  it('asks before showing a private key, regenerates the pair and deletes the key', async () => {
    openSsh()
    await card('SSH keys')
    fireEvent.click(screen.getByRole('button', { name: 'deploy-bot (Private key)' }))
    const key = within(await panel('deploy-bot'))
    fireEvent.click(key.getByRole('button', { name: 'Reveal' }))
    expect(within(dialog()).getByText(/deploy-bot private key/)).toBeInTheDocument()
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Cancel' }))

    fireEvent.click(key.getByRole('button', { name: 'Regenerate key pair' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Regenerate' }))
    expect(await screen.findByText(/New key pair for deploy-bot/)).toBeInTheDocument()

    fireEvent.click(key.getByRole('button', { name: 'Delete' }))
    fireEvent.click(within(dialog()).getByRole('button', { name: 'Delete key' }))
    expect(await screen.findByText('deploy-bot deleted.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('button', { name: 'deploy-bot (Private key)' })).not.toBeInTheDocument())
  })
})

describe('Vault: certificates', () => {
  it('flags a certificate close to expiry and renews it', async () => {
    openAt('/vault/1/certs')
    await card('Certificates')
    expect(screen.getByText('In 11 days')).toBeInTheDocument()
    expect(screen.getByText('Expiring')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'api-acme-io (Expiring)' }))
    expect(screen.getByText(/Add the renewed certificate and this one becomes Replaced/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Add renewed certificate' }))
    const form = within(dialog())
    expect(form.getByLabelText('Name')).toHaveValue('api-acme-io')
    fireEvent.change(form.getByLabelText('Expires on'), { target: { value: '2020-01-01' } })
    fireEvent.change(form.getByLabelText('Certificate and private key (PEM)'), {
      target: { value: '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----' },
    })
    fireEvent.click(form.getByRole('button', { name: 'Add renewed certificate' }))
    expect(form.getByText(/already expired/)).toBeInTheDocument()
    expect(form.getByText(/Add its private key too/)).toBeInTheDocument()
    fireEvent.change(form.getByLabelText('Expires on'), { target: { value: '2099-03-14' } })
    fireEvent.change(form.getByLabelText('Certificate and private key (PEM)'), {
      target: {
        value:
          '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----',
      },
    })
    fireEvent.click(form.getByRole('button', { name: 'Add renewed certificate' }))
    expect(await screen.findByText('Renewed api-acme-io. The old certificate is now Replaced.')).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText('Expiring')).not.toBeInTheDocument())
  })
})
