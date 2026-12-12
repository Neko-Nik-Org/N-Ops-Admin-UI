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
 * Browser permission prompts for calls: the microphone and camera when you start, join or answer a
 * call (or turn one on), and the screen picker when you share. The calls are sample data for now,
 * so each stream is stopped as soon as access is granted; what matters is the prompt and the answer.
 */

export interface MediaAccess {
  audio: boolean
  video: boolean
}

/** False where the browser can't ask (no secure context, or tests): callers go ahead as if allowed. */
export const canAskMedia = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia

export const canAskScreen = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia

const tryOpen = async (constraints: MediaStreamConstraints) => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia(constraints)
    stream.getTracks().forEach((t) => t.stop())
    return true
  } catch {
    return false
  }
}

/** Asks for the microphone and/or camera; a blocked or missing camera doesn't cost you the mic, or the other way round. */
export const askMedia = async (want: MediaAccess): Promise<MediaAccess> => {
  if (!want.audio && !want.video) return want
  if (await tryOpen(want)) return want
  if (!(want.audio && want.video)) return { audio: false, video: false }
  return { audio: await tryOpen({ audio: true }), video: await tryOpen({ video: true }) }
}

/** Chrome / Edge picker hints that the DOM types don't list yet; other browsers ignore them. */
interface ScreenShareOptions extends DisplayMediaStreamOptions {
  video: MediaTrackConstraints & { displaySurface?: 'browser' | 'window' | 'monitor' }
  /** Leaves this N-Ops tab out of the list, so you don't share the call into itself. */
  selfBrowserSurface?: 'include' | 'exclude'
  /** Shows Chrome's "Share this tab instead" button while you share a tab. */
  surfaceSwitching?: 'include' | 'exclude'
  /** Offers system audio too when you share a whole screen (Windows and ChromeOS). */
  systemAudio?: 'include' | 'exclude'
}

/**
 * The screen picker's options: a tab (with its audio, via Chrome's "Also share tab audio"), one
 * app window, or one whole monitor (each monitor is listed on its own). The picker opens on Window.
 */
export const SCREEN_SHARE_OPTIONS: ScreenShareOptions = {
  video: { displaySurface: 'window' },
  audio: true,
  selfBrowserSurface: 'exclude',
  surfaceSwitching: 'include',
  systemAudio: 'include',
}

/** Opens the browser's screen picker; false when you cancel it or the browser blocks it. */
export const askScreen = async () => {
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia(SCREEN_SHARE_OPTIONS)
    stream.getTracks().forEach((t) => t.stop())
    return true
  } catch {
    return false
  }
}

/** The toast for what was asked for and not given, or null when everything was allowed. */
export const blockedMessage = (want: MediaAccess, got: MediaAccess) => {
  const mic = want.audio && !got.audio
  const cam = want.video && !got.video
  if (mic && cam)
    return "Microphone and camera are blocked, so you're muted with the camera off. Allow them in the site settings."
  if (mic) return "The microphone is blocked, so you're muted. Allow it in the site settings."
  if (cam) return 'The camera is blocked, so it stays off. Allow it in the site settings.'
  return null
}
