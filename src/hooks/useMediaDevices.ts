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
 * The microphones, speakers and cameras this browser can use, for the call's device menus. Names
 * only show once the site has camera / microphone access; `allow` asks for it once (and stops the
 * stream right away), like a meeting app's "Allow access to see your devices".
 */

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'react-toastify'

export interface DeviceOption {
  deviceId: string
  label: string
}

type Kind = 'audioinput' | 'audiooutput' | 'videoinput'

const NAMES: Record<Kind, string> = { audioinput: 'Microphone', audiooutput: 'Speaker', videoinput: 'Camera' }

const supported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.enumerateDevices

/** The options for one kind: "System default" first, then each device (Chrome's own "default" folded in). */
export const deviceOptions = (devices: readonly MediaDeviceInfo[], kind: Kind): DeviceOption[] => {
  const found = devices.filter((d) => d.kind === kind)
  const system = found.find((d) => d.deviceId === 'default')
  const systemName = system?.label.replace(/^Default\s*-\s*/i, '')
  const rest = found
    .filter((d) => d.deviceId && d.deviceId !== 'default' && d.deviceId !== 'communications')
    .map((d, i) => ({ deviceId: d.deviceId, label: d.label || `${NAMES[kind]} ${i + 1}` }))
  return [{ deviceId: 'default', label: systemName ? `System default (${systemName})` : 'System default' }, ...rest]
}

export const useMediaDevices = () => {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([])

  const refresh = useCallback(async () => {
    if (!supported()) return
    try {
      setDevices(await navigator.mediaDevices.enumerateDevices())
    } catch {
      setDevices([])
    }
  }, [])

  // the list follows devices being plugged in and out
  useEffect(() => {
    if (!supported()) return
    const media = navigator.mediaDevices
    const first = setTimeout(() => void refresh(), 0)
    media.addEventListener?.('devicechange', refresh)
    return () => {
      clearTimeout(first)
      media.removeEventListener?.('devicechange', refresh)
    }
  }, [refresh])

  /** Asks for access so the devices get their names; the stream is stopped at once. */
  const allow = async (video: boolean) => {
    if (!navigator.mediaDevices?.getUserMedia) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video })
      stream.getTracks().forEach((t) => t.stop())
      await refresh()
    } catch {
      toast.error('The browser blocked access. Allow the microphone and camera in the site settings to see your devices.')
    }
  }

  return {
    supported: supported(),
    /** True once the devices have names (the site has access). */
    named: devices.some((d) => !!d.label),
    mics: deviceOptions(devices, 'audioinput'),
    speakers: deviceOptions(devices, 'audiooutput'),
    cameras: deviceOptions(devices, 'videoinput'),
    allow,
  }
}
