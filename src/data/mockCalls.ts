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
 * In-memory mock of N-Ops Calls. The Main API has no call endpoints or media server yet, so
 * `api/calls.ts` calls this. The people, calls and transcripts come from the "N-Ops Calls — web &
 * mobile" design. Changes are kept until reload.
 */

import moment from 'moment'
import type { Broadcast, CallGroup, CallPerson, LiveQuestion, LobbyGuest, OngoingCall } from '@/types/call'

const PEOPLE: CallPerson[] = [
  { personId: 'arjun', name: 'Arjun Kumar', tone: 'violet', presence: 'available', status: 'Available' },
  { personId: 'priya', name: 'Priya Shah', tone: 'pink', presence: 'busy', status: 'In a call · you can still ring' },
  { personId: 'dev', name: 'Dev Menon', tone: 'amber', presence: 'available', status: 'Available' },
  { personId: 'meera', name: 'Meera Iyer', tone: 'violet', presence: 'dnd', status: 'Do not disturb · panic still rings' },
  { personId: 'kabir', name: 'Kabir Rao', tone: 'amber', presence: 'away', status: 'Away · last seen 2h ago' },
  { personId: 'sara', name: 'Sara Thomas', tone: 'mint', presence: 'offline', status: 'Offline · rings her phone' },
  { personId: 'rohan', name: 'Rohan Das', tone: 'grey', presence: 'available', status: 'Available' },
]

const GROUPS: CallGroup[] = [
  { groupId: 'backend', name: 'Backend', personIds: ['arjun', 'dev', 'priya', 'meera', 'kabir', 'rohan'] },
  { groupId: 'oncall', name: 'On-call this week', personIds: ['arjun', 'dev', 'sara'] },
]

/** An ISO time `daysAgo` days back at `time` (HH:mm). */
const at = (daysAgo: number, time: string) => {
  const [h, m] = time.split(':').map(Number)
  return moment()
    .subtract(daysAgo, 'days')
    .hours(h ?? 0)
    .minutes(m ?? 0)
    .seconds(0)
    .milliseconds(0)
    .toISOString()
}

const ONGOING: OngoingCall[] = [
  {
    callId: 'g-war-room',
    title: 'Infra war-room',
    personIds: ['arjun', 'dev', 'priya', 'meera'],
    startedAt: moment().subtract(12, 'minutes').toISOString(),
    startedBy: 'arjun',
  },
]

const BROADCASTS: Broadcast[] = [
  {
    broadcastId: 'b-incident',
    title: 'Incident review: DB failover',
    state: 'live',
    host: 'Arjun Kumar',
    startsAt: moment().subtract(18, 'minutes').toISOString(),
    audience: 'guests',
    watching: 86,
    guests: 6,
    captions: true,
  },
  {
    broadcastId: 'b-allhands',
    title: 'Friday all-hands',
    state: 'scheduled',
    host: 'Nik',
    startsAt: moment().day(5).hours(17).minutes(0).toISOString(),
    audience: 'guests',
    watching: 0,
    guests: 0,
    captions: true,
  },
  {
    broadcastId: 'b-release',
    title: 'Release v2.4 walkthrough',
    state: 'past',
    host: 'Arjun Kumar',
    startsAt: at(3, '16:00'),
    audience: 'guests',
    watching: 912,
    guests: 0,
    captions: true,
  },
]

/** What people say on the group call, in turn, while it's transcribed (the captions). */
export const GROUP_SCRIPT: ReadonlyArray<{ personId: string; text: string }> = [
  { personId: 'arjun', text: 'Okay, everyone hear me? Prod DB went read-only at 9:40.' },
  { personId: 'dev', text: 'Primary lost its disk. Failover picked replica-2.' },
  { personId: 'meera', text: 'API error rate is back under one percent now.' },
  { personId: 'arjun', text: 'Failover kicked in at 9:41, but the replica was about 40 seconds behind.' },
  { personId: 'dev', text: 'I see it in the logs. Sharing my screen in a sec.' },
  { personId: 'priya', text: 'Status page is updated. Customers saw about a minute of failed writes.' },
]

/** What the other side says on a one-to-one or panic call. */
export const DIRECT_SCRIPT: readonly string[] = [
  'Hey, I can hear you. What do you need?',
  'Got it, opening the laptop now.',
  'I see it too. Give me a minute to check the logs.',
  'Okay, that should be fixed. Can you check from your side?',
]

/** The host's lines during a broadcast. */
export const LIVE_SCRIPT: readonly string[] = [
  'Welcome everyone, we start in a minute.',
  'Calls, live broadcasts and panic calls now live inside N-Ops.',
  'Panic calls ring through silent mode, so please keep them for real emergencies.',
  'Transcripts are kept 90 days and searchable on the Calls page.',
]

/** Guests waiting in a new broadcast's lobby, and the questions it starts with. */
export const LOBBY_SEED = (): LobbyGuest[] => [
  { guestId: 'g1', name: 'Julia Lee', from: 'partner.io', since: Date.now() - 40_000 },
  { guestId: 'g2', name: 'Tom Baker', from: 'gmail.com', since: Date.now() - 25_000 },
  { guestId: 'g3', name: 'A. Nair', from: 'acme-client.com', since: Date.now() - 8_000 },
]

export const QUESTIONS_SEED = (): LiveQuestion[] => [
  { questionId: 'q1', text: 'Can a panic call reach someone who has the app closed?', by: 'Julia Lee', guest: true, votes: 48 },
  { questionId: 'q2', text: 'Is the transcript searchable after the call?', by: 'Rohan Das', guest: false, votes: 31 },
  { questionId: 'q3', text: 'How many people can join one group call?', by: 'S. Gupta', guest: true, votes: 19 },
]

/** A broadcast a guest can open with its link (the guest page's sample): code and password. */
export const GUEST_BROADCAST = {
  code: 'k7f-29q',
  password: '7Q4K-X9M2',
  title: 'Release v2.5 walkthrough',
  host: 'Nik',
  startedAt: moment().subtract(18, 'minutes').toISOString(),
  watching: 846,
  organization: 'Acme Inc',
}

interface CallsState {
  people: CallPerson[]
  groups: CallGroup[]
  ongoing: OngoingCall[]
  broadcasts: Broadcast[]
  /** When each panic call you sent left, for the hourly limit. */
  panicsSent: number[]
}

const createState = (): CallsState => ({
  people: structuredClone(PEOPLE),
  groups: structuredClone(GROUPS),
  ongoing: structuredClone(ONGOING),
  broadcasts: structuredClone(BROADCASTS),
  panicsSent: [],
})

/** The live calls mock. Mutated by api/calls.ts. */
export let callsDb: CallsState = createState()

/** Fresh seed data; tests call this so each one starts from the same state. */
export const resetCallsMock = () => {
  callsDb = createState()
}

/** What Dev's shared screen shows in the sample war-room call: prod-db-01's postgresql log. */
export const SHARED_SCREEN = {
  title: 'N-Ops · Logs · prod-db-01 · postgresql',
  lines: [
    ['09:40:02', 'INFO', 'checkpoint starting: time'],
    ['09:40:11', 'WARN', 'could not write to file "pg_wal/000000010000003A": No space left on device'],
    ['09:40:11', 'ERROR', 'could not extend file "base/16384/2619": No space left on device'],
    ['09:40:12', 'ERROR', 'database system is shutting down'],
    ['09:40:12', 'INFO', 'received fast shutdown request'],
    ['09:40:58', 'INFO', 'N-Ops agent: health check failed 3/3, paging failover workflow'],
    ['09:41:03', 'INFO', 'failover: promoting replica-2 (lag 41.2 s)'],
    ['09:41:04', 'WARN', 'replica-2 promoted with 41.2 s of WAL not replayed'],
    ['09:41:06', 'INFO', 'database system is ready to accept connections'],
    ['09:41:22', 'INFO', 'prod-api-01: connection pool recovered'],
    ['09:44:50', 'INFO', 'df -h on prod-db-01 (approved by Arjun)'],
    ['09:45:02', 'INFO', '/dev/nvme1n1 500G 500G 0 100% /var/lib/postgresql'],
    ['09:52:17', 'INFO', 'vault: read WAL archive credentials (Dev Menon)'],
    ['09:58:40', 'INFO', 'archive_command restored, pg_wal 31% free'],
  ] as const,
}
