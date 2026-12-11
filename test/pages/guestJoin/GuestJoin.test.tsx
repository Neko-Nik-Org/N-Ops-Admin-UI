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

/** Tests for a broadcast's public guest page: name, password, consent, the lobby and the lockout. */

import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { resetGuestTries } from '@/api/calls'
import { resetCallsMock } from '@/data/mockCalls'
import { GuestJoinPage } from '@/pages/guestJoin'
import { renderWithProviders } from '../../testUtils'

beforeEach(() => {
  resetCallsMock()
  resetGuestTries()
})

const open = (code = 'k7f-29q') =>
  renderWithProviders(<GuestJoinPage />, { route: `/live/${code}`, path: '/live/:code', user: null })

describe('Guest join page', () => {
  it('shows the broadcast and asks nothing of the camera or microphone', async () => {
    open()
    expect(await screen.findByRole('heading', { name: 'Release v2.5 walkthrough' })).toBeInTheDocument()
    expect(screen.getByText(/Your camera and microphone stay off/)).toBeInTheDocument()
  })

  it('needs a name, the password and consent, then waits in the lobby', async () => {
    open()
    await screen.findByRole('heading', { name: 'Join as a guest' })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(screen.getByText('Enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Enter the password.')).toBeInTheDocument()
    expect(screen.getByText('Tick the box to join.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Julia Lee' } })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'WRONG' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'I understand this broadcast is transcribed.' }))
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByText('Wrong password. 4 tries left.')).toBeInTheDocument()

    fireEvent.change(screen.getByLabelText('Password'), { target: { value: '7Q4K-X9M2' } })
    fireEvent.click(screen.getByRole('button', { name: 'Join' }))
    expect(await screen.findByRole('heading', { name: "You're in the lobby" })).toBeInTheDocument()
  })

  it('says when the link has ended', async () => {
    open('old-one')
    expect(await screen.findByRole('heading', { name: 'This link has ended' })).toBeInTheDocument()
  })
})
