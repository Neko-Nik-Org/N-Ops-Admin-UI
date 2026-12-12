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

/** The Calls entry points: the phone button (not in the top bar for now) and the minimised-call pill. */

import { useAtom, useAtomValue } from 'jotai'
import { Phone, Radio } from 'lucide-react'
import { useCallActions } from '@/hooks/useCallActions'
import { activeCallAtom, callsPanelOpenAtom, liveSessionAtom } from '@/store/call'
import { cn } from '@/utils/cn'
import { useCallClock } from '@/hooks/useCallClock'

/** Opens and closes the Calls panel. Not shown in the top bar for now. */
export const CallsButton = () => {
  const [open, setOpen] = useAtom(callsPanelOpenAtom)
  return (
    <button
      type="button"
      data-calls-button
      aria-label="Calls"
      aria-expanded={open}
      title="Calls"
      onClick={() => setOpen(!open)}
      className={cn('rounded-md p-1 hover:text-text', open ? 'text-signal' : 'text-text-muted')}
    >
      <Phone size={19} />
    </button>
  )
}

/** A minimised or popped-out call (or the broadcast you're in) as a pill; Return brings the window back. */
export const CallPill = () => {
  const call = useAtomValue(activeCallAtom)
  const live = useAtomValue(liveSessionAtom)
  const a = useCallActions()
  const clock = useCallClock(call?.connectedAt ?? null)
  const liveClock = useCallClock(live?.startedAt ?? null)

  // minimised, or popped out into Picture-in-Picture (Return brings it back into the tab)
  if (call?.view === 'pill' || call?.view === 'pip')
    return (
      <span className="calls-dark flex min-w-0 items-center gap-2 rounded-full border border-signal/40 bg-signal/10 py-1 pr-1 pl-3 text-sm text-text">
        <span className="call-blink size-2 shrink-0 rounded-full bg-signal" />
        <span className="font-mono text-xs text-signal">{call.state === 'ringing' ? 'Ringing' : clock}</span>
        <span className="hidden max-w-40 truncate sm:inline">{call.title}</span>
        <button
          type="button"
          onClick={() => a.setView('float')}
          className="rounded-full bg-signal px-3 py-0.5 text-xs font-semibold text-ink hover:brightness-105"
        >
          Return
        </button>
      </span>
    )

  if (live?.state === 'live')
    return (
      <span className="flex items-center gap-2 rounded-full border border-live/40 bg-live/10 px-3 py-1 text-sm text-live">
        <Radio size={14} aria-hidden="true" />
        <span className="font-mono text-xs">LIVE {live.role === 'host' ? liveClock : ''}</span>
      </span>
    )

  return null
}
