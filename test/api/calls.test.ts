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

/** Tests for the Calls sample-data API: the directory, panic-call rules and the guest link's password lockout. */

import { beforeEach, describe, expect, it } from 'vitest'
import {
  getGuestBroadcast,
  joinAsGuest,
  listCallGroups,
  listCallPeople,
  listOngoingCalls,
  panicCallsLeft,
  resetGuestTries,
  sendPanicCall,
} from '@/api/calls'
import { resetCallsMock } from '@/data/mockCalls'
import type { PanicInput } from '@/types/call'

const panic = (over: Partial<PanicInput> = {}): PanicInput => ({
  personIds: ['dev'],
  backupId: 'arjun',
  reason: 'Prod down',
  note: '',
  where: null,
  ...over,
})

beforeEach(() => {
  resetCallsMock()
  resetGuestTries()
})

describe('calls API (mock)', () => {
  it('lists the team, saved groups and the call going on now', async () => {
    expect((await listCallPeople()).map((p) => p.name)).toContain('Dev Menon')
    expect((await listCallGroups()).length).toBeGreaterThan(0)
    const [ongoing] = await listOngoingCalls()
    expect(ongoing).toMatchObject({ title: 'Infra war-room', startedBy: 'arjun' })
  })

  it('needs someone to ring, a note for Other, and allows 3 panic calls an hour', async () => {
    await expect(sendPanicCall(panic({ personIds: [] }))).rejects.toThrow('Pick who to ring.')
    await expect(sendPanicCall(panic({ reason: 'Other' }))).rejects.toThrow('Say what is wrong.')
    const first = await sendPanicCall(panic())
    expect(first.auditId).toBeGreaterThan(0)
    await sendPanicCall(panic())
    await sendPanicCall(panic())
    expect(panicCallsLeft()).toBe(0)
    await expect(sendPanicCall(panic())).rejects.toThrow(/hour/)
  })

  it('opens a guest link without its password, and ends unknown ones', async () => {
    const live = await getGuestBroadcast('k7f-29q')
    expect(live?.title).toBe('Release v2.5 walkthrough')
    expect(live).not.toHaveProperty('password')
    expect(await getGuestBroadcast('nope')).toBeNull()
  })

  it('locks the guest link after 5 wrong passwords', async () => {
    await expect(joinAsGuest('k7f-29q', 'Ann', 'bad')).rejects.toThrow('Wrong password. 4 tries left.')
    for (let i = 0; i < 3; i++) await expect(joinAsGuest('k7f-29q', 'Ann', 'bad')).rejects.toThrow()
    await expect(joinAsGuest('k7f-29q', 'Ann', 'bad')).rejects.toThrow('locked for you for 10 minutes')
    // even the right password waits out the lock
    await expect(joinAsGuest('k7f-29q', 'Ann', '7Q4K-X9M2')).rejects.toThrow('Too many wrong passwords')
    resetGuestTries()
    await expect(joinAsGuest('k7f-29q', 'Ann', '7q4k-x9m2')).resolves.toEqual({ lobby: true })
  })
})
