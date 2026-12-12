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
 * N-Ops Calls: one-to-one and group calls, broadcasts (go live) and panic calls, inside the admin.
 * Sample data until the Main API has call endpoints and a media server (mediasoup + coturn).
 */

/** Avatar colour of a person; the design gives each person one. */
export type CallTone = 'mint' | 'violet' | 'amber' | 'pink' | 'grey'

/** Whether someone can be reached right now. */
export type Presence = 'available' | 'busy' | 'dnd' | 'away' | 'offline'

/** Someone in the team directory. */
export interface CallPerson {
  personId: string
  name: string
  tone: CallTone
  presence: Presence
  /** e.g. "In a call · you can still ring". */
  status: string
}

/** A saved group to ring at once. */
export interface CallGroup {
  groupId: string
  name: string
  personIds: string[]
}

export type CallMedia = 'audio' | 'video'

/** One line of a transcript; `at` is the wall-clock time it was said ("23:10"). */
export interface TranscriptLine {
  at: string
  who: string
  text: string
}

/** A group call going on now that you can join. */
export interface OngoingCall {
  callId: string
  title: string
  personIds: string[]
  startedAt: string
  startedBy: string
}

/** A broadcast: live now, scheduled or past. */
export interface Broadcast {
  broadcastId: string
  title: string
  state: 'live' | 'scheduled' | 'past'
  host: string
  startsAt: string
  audience: 'team' | 'guests'
  watching: number
  guests: number
  captions: boolean
  code?: string
}

/** Someone on a call, as the call screens draw them. */
export interface CallParticipant {
  personId: string
  name: string
  tone: CallTone
  muted: boolean
  camera: boolean
  /** From the stream score: good 8–10, fair 4–7, poor 0–3. */
  network: 'good' | 'fair' | 'poor'
  /** Through a TURN relay rather than direct. */
  relayed: boolean
  /** Still ringing: added to the call but not in yet. */
  ringing?: boolean
}

/** How the call shows: a floating window, a pill in the top bar, full screen, or popped out (Picture-in-Picture). */
export type CallView = 'float' | 'pill' | 'focus' | 'pip'
/** Where you dropped the floating window (its top-left corner, in px); null = the bottom-right corner. */
export type CallPosition = { x: number; y: number } | null

/** The call you're in (or ringing out). */
export interface ActiveCall {
  callId: string
  kind: 'direct' | 'group' | 'panic'
  title: string
  media: CallMedia
  state: 'ringing' | 'connected' | 'reconnecting'
  /** When it started ringing, and when it connected (ms since epoch). */
  ringingSince: number
  connectedAt: number | null
  people: CallParticipant[]
  muted: boolean
  camera: boolean
  view: CallView
  position: CallPosition
  captions: boolean
  transcribing: { by: string } | null
  /** Who's big: the server's active speaker (kept at least 2 s). */
  speakerId: string | null
  share: { by: string } | null
  /** You asked the sharer to hand over, or someone asked you. */
  handOver: { from: string; to: string; since: number } | null
  /** Audio → video waits for the other side. */
  videoAsk: boolean
  /** Caption lines heard so far. */
  heard: TranscriptLine[]
  panicReason?: string
}

/** A call ringing you. */
export interface IncomingCall {
  callId: string
  kind: 'direct' | 'group'
  from: string
  tone: CallTone
  media: CallMedia
  /** Group calls: who's ringing how many people. */
  title?: string
  ringing?: number
  since: number
}

/** A panic call ringing you (full-screen takeover). */
export interface IncomingPanic {
  callId: string
  from: string
  reason: string
  note: string
  where: string
  backup: string
  since: number
}

export const PANIC_REASONS = ['Prod down', 'Security incident', 'Need approval now', 'Data at risk', 'Other'] as const
export type PanicReason = (typeof PANIC_REASONS)[number]

/** What sending a panic call takes. */
export interface PanicInput {
  personIds: string[]
  backupId: string | null
  reason: PanicReason
  note: string
  where: string | null
}

/** Broadcast setup (Go live). */
export interface GoLiveInput {
  title: string
  audience: 'team' | 'guests'
  quality: '720p' | '360p' | 'audio'
  lobby: boolean
  emailCode: boolean
  requireName: boolean
  maxGuests: number
  stage: string[]
  captions: boolean
  questions: boolean
  raiseHand: boolean
  chat: boolean
}

/** A guest waiting in a broadcast's lobby. */
export interface LobbyGuest {
  guestId: string
  name: string
  from: string
  since: number
}

/** A question in a broadcast, with its votes. */
export interface LiveQuestion {
  questionId: string
  text: string
  by: string
  guest: boolean
  votes: number
  voted?: boolean
}

/** The broadcast you're hosting or watching. */
export interface LiveSession {
  broadcastId: string
  role: 'host' | 'viewer'
  title: string
  state: 'backstage' | 'live'
  startedAt: number | null
  setup: GoLiveInput
  password: string
  code: string
  locked: boolean
  watching: number
  guests: number
  team: number
  lobby: LobbyGuest[]
  hands: Array<{ personId: string; since: number }>
  questions: LiveQuestion[]
  sharing: boolean
  handRaised: boolean
  caption: TranscriptLine | null
}

/** Devices picked for calls, by `deviceId` ("default" = the system's choice). */
export interface CallDevices {
  mic: string
  speaker: string
  camera: string
}
