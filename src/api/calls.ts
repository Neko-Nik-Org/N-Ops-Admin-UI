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

/** MOCK: no backend endpoint yet */
/**
 * N-Ops Calls: the team directory, ongoing calls and broadcasts. Mock until
 * the Main API has call endpoints (and a media server); every function here is what the UI will
 * call, so swapping in real requests later doesn't touch pages.
 */

import { clone, mockDelay } from '@/data/mockBackend'
import { callsDb, GUEST_BROADCAST } from '@/data/mockCalls'
import { GUEST_LOCK_MIN, GUEST_TRIES, PANIC_PER_HOUR } from '@/constants/calls'
import type { Broadcast, CallGroup, CallPerson, OngoingCall, PanicInput } from '@/types/call'

/** Future: `GET /calls/people`. */
export const listCallPeople = async (): Promise<CallPerson[]> => {
  await mockDelay()
  return clone(callsDb.people)
}

/** Future: `GET /calls/groups`. */
export const listCallGroups = async (): Promise<CallGroup[]> => {
  await mockDelay()
  return clone(callsDb.groups)
}

/** Future: `GET /calls/ongoing` — group calls going on now that you can join. */
export const listOngoingCalls = async (): Promise<OngoingCall[]> => {
  await mockDelay()
  return clone(callsDb.ongoing)
}

/** Future: `GET /calls/broadcasts`. */
export const listBroadcasts = async (): Promise<Broadcast[]> => {
  await mockDelay()
  return clone(callsDb.broadcasts)
}

/** Panic calls sent in the last hour. */
const recentPanics = () => callsDb.panicsSent.filter((t) => t > Date.now() - 3_600_000)

/** Panic calls you can still send this hour. */
export const panicCallsLeft = () => PANIC_PER_HOUR - recentPanics().length

/** Future: `POST /calls/panic`. Limited to 3 an hour per person; each goes in the Audit log. */
export const sendPanicCall = async (input: PanicInput): Promise<{ callId: string; auditId: number }> => {
  await mockDelay()
  if (!input.personIds.length) throw new Error('Pick who to ring.')
  if (!input.note.trim() && input.reason === 'Other') throw new Error('Say what is wrong.')
  if (panicCallsLeft() <= 0)
    throw new Error(`You've sent ${PANIC_PER_HOUR} panic calls in the last hour, the most allowed. Use a normal call.`)
  callsDb.panicsSent = [...recentPanics(), Date.now()]
  return { callId: `panic-${Date.now()}`, auditId: 8842 + callsDb.panicsSent.length }
}

/** Wrong guest passwords per device, and until when it's locked out (kept in this tab). */
const guestTries = { wrong: 0, lockedUntil: 0 }

/** Resets the guest page's lockout (tests). */
export const resetGuestTries = () => {
  guestTries.wrong = 0
  guestTries.lockedUntil = 0
}

/** Future: `GET /live/{code}` (public). Null when the link has ended or never existed. */
export const getGuestBroadcast = async (code: string) => {
  await mockDelay()
  if (code !== GUEST_BROADCAST.code) return null
  const { password: _p, ...rest } = GUEST_BROADCAST
  return clone(rest)
}

/** Future: `POST /live/{code}/join` (public). 5 wrong passwords lock the device out for 10 minutes. */
export const joinAsGuest = async (code: string, name: string, password: string): Promise<{ lobby: true }> => {
  await mockDelay()
  if (Date.now() < guestTries.lockedUntil) {
    const min = Math.ceil((guestTries.lockedUntil - Date.now()) / 60_000)
    throw new Error(`Too many wrong passwords. Try again in ${min} minute${min === 1 ? '' : 's'}.`)
  }
  if (code !== GUEST_BROADCAST.code) throw new Error('This link has ended.')
  if (!name.trim()) throw new Error('Enter your name.')
  if (password.trim().toUpperCase() !== GUEST_BROADCAST.password) {
    guestTries.wrong++
    if (guestTries.wrong >= GUEST_TRIES) {
      guestTries.wrong = 0
      guestTries.lockedUntil = Date.now() + GUEST_LOCK_MIN * 60_000
      throw new Error(`Too many wrong passwords. This link is locked for you for ${GUEST_LOCK_MIN} minutes.`)
    }
    const left = GUEST_TRIES - guestTries.wrong
    throw new Error(`Wrong password. ${left} ${left === 1 ? 'try' : 'tries'} left.`)
  }
  guestTries.wrong = 0
  return { lobby: true }
}
