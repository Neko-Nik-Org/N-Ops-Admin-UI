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

/** N-Ops Calls: limits and timings from the design rules, and the avatar colours. */

import type { CallTone, GoLiveInput } from '@/types/call'

const TEST = import.meta.env.MODE === 'test'
/** Simulated waits are short under test so the suite stays fast. */
const wait = (ms: number, testMs = 30) => (TEST ? testMs : ms)

/** A call rings 30 s, then stops. */
export const RING_MS = 30_000
/** Most people in one group call (setting). */
export const GROUP_LIMIT = 16
/** Videos shown at once on the web; everyone else is an avatar with "video paused". */
export const VIDEOS_SHOWN = 6
/** Tiles in the call view's filmstrip, your own included; the rest are a "+N" tile that opens the grid of everyone. */
export const FILMSTRIP_MAX = 5
/** A new active speaker stays big at least this long, so the layout doesn't jump. */
export const SPEAKER_MIN_MS = 2_000
/** The sharer has this long to answer "Ask to share"; silence keeps sharing. */
export const HAND_OVER_MS = 15_000
/** Hold the panic button this long to send. */
export const PANIC_HOLD_MS = wait(1_500, 60)
/** Nobody answers a panic call in this long: the backup person rings too. */
export const PANIC_BACKUP_S = 45
/** Panic calls each person may send in an hour (setting). */
export const PANIC_PER_HOUR = 3
/** People on a broadcast's stage, host included. */
export const STAGE_LIMIT = 4
/** Wrong guest passwords before the device is locked out, and for how long. */
export const GUEST_TRIES = 5
export const GUEST_LOCK_MIN = 10

/** Sample-data timings: how long the simulated other side takes. */
export const SIM = {
  answer: wait(2_500),
  videoAsk: wait(1_800),
  speaker: wait(4_000, 10_000),
  caption: wait(3_200, 10_000),
  panicAnswer: wait(4_000),
  handOver: wait(3_000),
  /** You share in a group call: someone asks to share after this long. */
  askToShare: wait(12_000, 10_000),
  /** Silence keeps sharing after HAND_OVER_MS (shorter under test). */
  handOverTimeout: wait(HAND_OVER_MS, 10_000),
  admit: wait(1_200),
}

/** Avatar background and text per tone (dark call screens). */
export const TONE_CLASSES: Record<CallTone, string> = {
  mint: 'bg-signal/15 text-signal',
  violet: 'bg-accent-secondary/20 text-[#b9b1ff]',
  amber: 'bg-warning/15 text-warning',
  pink: 'bg-live/15 text-live',
  grey: 'bg-text/10 text-text-muted',
}

/** Video tile backgrounds per tone: the camera placeholder's colours. */
export const TILE_CLASSES: Record<CallTone, string> = {
  mint: 'bg-[#142a2a] text-[#1f4b47]',
  violet: 'bg-[#1e1b36] text-[#36305e]',
  amber: 'bg-[#2a2416] text-[#4a3f22]',
  pink: 'bg-[#2a1625] text-[#4a2541]',
  grey: 'bg-[#16202b] text-[#2a3644]',
}

/** Viewers this server can carry per broadcast quality: 8 media workers (~500 streams each), a 1 Gbit/s uplink. */
export const CAPACITY: Record<GoLiveInput['quality'], number> = { '720p': 650, '360p': 1_900, audio: 3_800 }

/** Go live is hidden for now (the Calls panel and page don't offer it); the screens stay built. */
export const SHOW_GO_LIVE = false
/** Panic calls are hidden for now (sending, and the "Panic call me" preview); the screens stay built. */
export const SHOW_PANIC_CALL = false

/** Icon size and stroke for the call controls (the floating window uses the small one). */
export const CALL_ICON = { size: 20, strokeWidth: 1.75 } as const
export const CALL_ICON_SMALL = { size: 18, strokeWidth: 1.75 } as const
