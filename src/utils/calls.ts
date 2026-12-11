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

/** Plain helpers for N-Ops Calls: initials and the call's status line. */

import type { ActiveCall } from '@/types/call'

/** Up to two initials of a name. */
export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

/** Status under a call's title: ringing, reconnecting, or the clock. Never "end-to-end": media is encrypted to your server. */
export const callStatus = (call: ActiveCall, clock: string) =>
  call.state === 'ringing'
    ? 'Ringing…'
    : call.state === 'reconnecting'
      ? 'Reconnecting…'
      : call.videoAsk
        ? `${clock} · asking to switch to video…`
        : `${clock} · encrypted to your server`
