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
 * The live state of N-Ops Calls, shared by every page: the call you're in, calls ringing you, a
 * panic takeover, the broadcast you host or watch, and which call screens are open. It lives in
 * memory only: a reload ends the call, as it would with a real media connection.
 */

import { atom } from 'jotai'
import { atomWithStorage } from 'jotai/utils'
import type { ActiveCall, CallDevices, IncomingCall, IncomingPanic, LiveSession } from '@/types/call'
import { secureJSONStorage } from '@/utils/secureStorage'

/** The Calls panel under the top bar's phone button. */
export const callsPanelOpenAtom = atom(false)

/** The call you're in, or ringing out. */
export const activeCallAtom = atom<ActiveCall | null>(null)

/** The Picture-in-Picture window the call is popped out into (Chrome and Edge), while it's open. */
export const pipWindowAtom = atom<Window | null>(null)

/** Calls ringing you: a one-to-one card and group-call cards. */
export const incomingCallsAtom = atom<IncomingCall[]>([])

/** A panic call ringing you: a full-screen takeover. */
export const incomingPanicAtom = atom<IncomingPanic | null>(null)

/** The Send a panic call dialog, with who and where to start from. */
export const panicDialogAtom = atom<{ personIds: string[]; where: string | null } | null>(null)

/** The Go live setup dialog. */
export const goLiveOpenAtom = atom(false)

/** The broadcast you host or watch. */
export const liveSessionAtom = atom<LiveSession | null>(null)

/** The microphone, speakers and camera picked for calls ("default" = the system's); remembered per browser. */
export const callDevicesAtom = atomWithStorage<CallDevices>(
  'nops-call-devices',
  { mic: 'default', speaker: 'default', camera: 'default' },
  secureJSONStorage<CallDevices>(),
  { getOnInit: true },
)
