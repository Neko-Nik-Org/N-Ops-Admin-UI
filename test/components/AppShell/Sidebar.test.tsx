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
/** Tests for src/components/AppShell/Sidebar.tsx: section headings, links and the collapsible rail. */

import { act, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { secureStorage } from '@/utils/secureStorage'
import { Sidebar } from '@/components/AppShell/Sidebar'
import { sidebarCollapsedAtom } from '@/store/sidebar'
import { api, makeUser, renderWithProviders } from '../../testUtils'

const renderSidebar = (route = '/') => {
  api.get.mockResolvedValue({ data: {} })
  return renderWithProviders(<Sidebar />, { route, user: makeUser() })
}

const nav = () => screen.getByRole('navigation')

describe('Sidebar', () => {
  it('lists the links in order under their section headings', () => {
    renderSidebar()
    const links = within(nav())
      .getAllByRole('link')
      .map((el) => el.textContent?.replace(/\d+$/, '').trim())
    // the pages without a working API yet (Servers, Workflows, Approvals…) are hidden for now
    expect(links).toEqual([
      'Home',
      'Calls',
      'Approvals',
      'Projects',
      'Files',
      'SSH keys',
      'My vault',
      'Policies',
      'Command library',
      'Sign-in policies',
      'Users',
      'Invitations',
      'Roles',
      'Tags',
    ])
    expect(
      within(nav())
        .getAllByRole('group')
        .map((g) => g.getAttribute('aria-label')),
    ).toEqual(['Security', 'Vault', 'Access', 'Organization'])
    // the organization's own page moved to the profile menu
    const org = screen.getByRole('group', { name: 'Organization' })
    expect(within(org).queryByRole('link', { name: 'Organization' })).not.toBeInTheDocument()
  })

  it('keeps Projects active inside a project, but not on the org Files and SSH keys pages', () => {
    const { unmount } = renderSidebar('/vault/1/notes')
    const vault = within(screen.getByRole('group', { name: 'Vault' }))
    expect(vault.getByRole('link', { name: 'Projects' })).toHaveAttribute('href', '/vault')
    expect(vault.getByRole('link', { name: 'Projects' })).toHaveAttribute('aria-current', 'page')
    unmount()
    renderSidebar('/vault/ssh-keys')
    expect(screen.getByRole('link', { name: 'SSH keys' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Projects' })).not.toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Files' })).toHaveAttribute('href', '/vault/files')
  })

  it('marks the current page active', () => {
    renderSidebar('/admin/users')
    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
  })

  it('collapses to an icon rail (toggled from the top bar) and remembers it', () => {
    const { store } = renderSidebar()
    act(() => store.set(sidebarCollapsedAtom, true))
    expect(screen.getByRole('link', { name: 'Home' })).toHaveAttribute('title', 'Home')
    // labels fade out rather than unmount (so the change animates); screen readers skip them
    expect(screen.getByText('Home').closest('[aria-hidden]')).not.toBeNull()
    expect(secureStorage.getItem('nops-sidebar-collapsed')).toBe('true')
  })
})
