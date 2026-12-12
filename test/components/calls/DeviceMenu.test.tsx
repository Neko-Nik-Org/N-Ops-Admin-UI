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

/** Tests for the call's device menus: the browser's devices, picking one, and asking for access. */

import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CallControls } from '@/components/calls/CallControls'
import { deviceOptions } from '@/hooks/useMediaDevices'
import { callDevicesAtom } from '@/store/call'
import type { ActiveCall } from '@/types/call'
import { makeUser, renderWithProviders } from '../../testUtils'

const device = (kind: MediaDeviceKind, deviceId: string, label: string) =>
  ({ kind, deviceId, label, groupId: 'g' }) as MediaDeviceInfo

const NAMED = [
  device('audioinput', 'default', 'Default - MacBook Pro Microphone'),
  device('audioinput', 'mic-mbp', 'MacBook Pro Microphone'),
  device('audioinput', 'mic-usb', 'Jabra Evolve2 65'),
  device('audiooutput', 'default', 'Default - MacBook Pro Speakers'),
  device('audiooutput', 'spk-usb', 'Jabra Evolve2 65'),
  device('videoinput', 'cam-face', 'FaceTime HD Camera'),
  device('videoinput', 'cam-usb', 'Logitech BRIO'),
]

const call: ActiveCall = {
  callId: 'c1',
  kind: 'direct',
  title: 'Dev Menon',
  media: 'video',
  state: 'connected',
  ringingSince: 0,
  connectedAt: 0,
  people: [],
  muted: false,
  camera: true,
  view: 'focus',
  position: null,
  captions: false,
  transcribing: null,
  speakerId: null,
  share: null,
  handOver: null,
  videoAsk: false,
  heard: [],
}

const stubDevices = (list: MediaDeviceInfo[]) => {
  const media = {
    enumerateDevices: vi.fn(async () => list),
    getUserMedia: vi.fn(async () => ({ getTracks: () => [{ stop: vi.fn() }] })),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  Object.defineProperty(navigator, 'mediaDevices', { value: media, configurable: true })
  return media
}

const renderControls = (compact = false) =>
  renderWithProviders(<CallControls call={call} compact={compact} />, { user: makeUser() })

beforeEach(() => localStorage.clear())
afterEach(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

describe('deviceOptions', () => {
  it('puts the system default first, named after the device it points at', () => {
    expect(deviceOptions(NAMED, 'audioinput')).toEqual([
      { deviceId: 'default', label: 'System default (MacBook Pro Microphone)' },
      { deviceId: 'mic-mbp', label: 'MacBook Pro Microphone' },
      { deviceId: 'mic-usb', label: 'Jabra Evolve2 65' },
    ])
  })

  it('without access, the browser gives no names or ids: only the system default', () => {
    expect(deviceOptions([device('audioinput', '', '')], 'audioinput')).toEqual([
      { deviceId: 'default', label: 'System default' },
    ])
  })
})

describe('Device menus', () => {
  it('lists microphones and speakers, and remembers the one you pick', async () => {
    stubDevices(NAMED)
    const { store } = renderControls()
    fireEvent.click(screen.getByRole('button', { name: 'Audio settings' }))
    const menu = within(screen.getByRole('menu', { name: 'Audio settings' }))
    const mics = within(menu.getByRole('group', { name: 'Microphone' }))
    expect(await mics.findByRole('menuitemradio', { name: 'Jabra Evolve2 65' })).toBeInTheDocument()
    expect(mics.getByRole('menuitemradio', { name: 'System default (MacBook Pro Microphone)' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    expect(
      within(menu.getByRole('group', { name: 'Speakers' })).getByRole('menuitemradio', { name: 'Jabra Evolve2 65' }),
    ).toBeInTheDocument()

    fireEvent.click(mics.getByRole('menuitemradio', { name: 'Jabra Evolve2 65' }))
    expect(screen.queryByRole('menu')).toBeNull()
    expect(store.get(callDevicesAtom).mic).toBe('mic-usb')
    fireEvent.click(screen.getByRole('button', { name: 'Audio settings' }))
    const again = within(await screen.findByRole('group', { name: 'Microphone' }))
    expect(await again.findByRole('menuitemradio', { name: 'Jabra Evolve2 65', checked: true })).toBeInTheDocument()
  })

  it('lists cameras', async () => {
    stubDevices(NAMED)
    renderControls()
    fireEvent.click(screen.getByRole('button', { name: 'Video settings' }))
    const cams = within(screen.getByRole('group', { name: 'Camera' }))
    expect(await cams.findByRole('menuitemradio', { name: 'Logitech BRIO' })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('asks for access when the devices have no names yet', async () => {
    const media = stubDevices([device('audioinput', '', '')])
    renderControls()
    fireEvent.click(screen.getByRole('button', { name: 'Audio settings' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Allow access' }))
    await waitFor(() => expect(media.getUserMedia).toHaveBeenCalledWith({ audio: true, video: false }))
  })

  it('leaves the menus out of the small floating window', () => {
    renderControls(true)
    expect(screen.queryByRole('button', { name: 'Audio settings' })).toBeNull()
  })
})
