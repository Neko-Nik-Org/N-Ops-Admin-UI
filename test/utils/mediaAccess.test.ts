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

/** Tests for the call permission prompts: what's allowed, a blocked camera keeping the mic, and the screen picker. */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { askMedia, askScreen, blockedMessage, canAskMedia, SCREEN_SHARE_OPTIONS } from '@/utils/mediaAccess'

const stream = () => ({ getTracks: () => [{ stop: vi.fn() }] }) as unknown as MediaStream

const stub = (media: Partial<MediaDevices>) =>
  Object.defineProperty(navigator, 'mediaDevices', { value: media, configurable: true })

afterEach(() => {
  Reflect.deleteProperty(navigator, 'mediaDevices')
})

describe('askMedia', () => {
  it("can't ask without the browser's media devices", () => {
    expect(canAskMedia()).toBe(false)
    stub({ getUserMedia: vi.fn() })
    expect(canAskMedia()).toBe(true)
  })

  it('asks once for the mic and camera together', async () => {
    const getUserMedia = vi.fn().mockResolvedValue(stream())
    stub({ getUserMedia })
    expect(await askMedia({ audio: true, video: true })).toEqual({ audio: true, video: true })
    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true, video: true })
  })

  it('keeps the mic when only the camera is blocked', async () => {
    const getUserMedia = vi.fn((c: MediaStreamConstraints) =>
      c.video ? Promise.reject(new DOMException('no', 'NotAllowedError')) : Promise.resolve(stream()),
    )
    stub({ getUserMedia })
    expect(await askMedia({ audio: true, video: true })).toEqual({ audio: true, video: false })
  })

  it('gives nothing when the mic alone is blocked', async () => {
    stub({ getUserMedia: vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError')) })
    expect(await askMedia({ audio: true, video: false })).toEqual({ audio: false, video: false })
  })
})

describe('askScreen', () => {
  it('is true when a screen is picked and false when the picker is cancelled', async () => {
    const getDisplayMedia = vi.fn().mockResolvedValue(stream())
    stub({ getDisplayMedia })
    expect(await askScreen()).toBe(true)
    expect(getDisplayMedia).toHaveBeenCalledWith(SCREEN_SHARE_OPTIONS)
    stub({ getDisplayMedia: vi.fn().mockRejectedValue(new DOMException('no', 'NotAllowedError')) })
    expect(await askScreen()).toBe(false)
  })
})

describe('blockedMessage', () => {
  it('names what was blocked, and nothing when all was allowed', () => {
    const all = { audio: true, video: true }
    expect(blockedMessage(all, all)).toBeNull()
    expect(blockedMessage(all, { audio: false, video: true })).toMatch(/microphone is blocked/)
    expect(blockedMessage(all, { audio: true, video: false })).toMatch(/camera is blocked/)
    expect(blockedMessage(all, { audio: false, video: false })).toMatch(/Microphone and camera/)
    expect(blockedMessage({ audio: true, video: false }, { audio: true, video: false })).toBeNull()
  })
})

describe('SCREEN_SHARE_OPTIONS', () => {
  it('offers tab audio, hides this tab, allows switching tabs and opens on Window', () => {
    expect(SCREEN_SHARE_OPTIONS).toMatchObject({
      video: { displaySurface: 'window' },
      audio: true,
      selfBrowserSurface: 'exclude',
      surfaceSwitching: 'include',
    })
  })
})
