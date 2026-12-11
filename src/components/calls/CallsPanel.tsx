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
 * The Calls panel, opened from the phone button in the top bar over whatever page you're on: calls
 * you can join now, and your team and saved groups to call. No history is kept, like a meeting app.
 * Go live and Panic call (and the Live tab) show only when their flags are on.
 */

import { useAtom } from 'jotai'
import { Radio, Search, Siren, X } from 'lucide-react'
import moment from 'moment'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { CallDirectory, OngoingCalls } from '@/components/calls/CallDirectory'
import { SHOW_GO_LIVE, SHOW_PANIC_CALL } from '@/constants/calls'
import { ROUTES } from '@/constants/routes'
import { useCallActions } from '@/hooks/useCallActions'
import { useBroadcasts } from '@/hooks/useCalls'
import { callsPanelOpenAtom } from '@/store/call'
import { cn } from '@/utils/cn'

type Tab = 'team' | 'live'

export const CallsPanel = () => {
  const [open, setOpen] = useAtom(callsPanelOpenAtom)
  const [tab, setTab] = useState<Tab>('team')
  const [query, setQuery] = useState('')
  const a = useCallActions()
  const { data: broadcasts = [] } = useBroadcasts()
  const panelRef = useRef<HTMLDivElement>(null)

  // Escape or a click outside closes it (the phone button toggles it itself)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    const onDown = (e: MouseEvent) => {
      const t = e.target as HTMLElement
      if (!panelRef.current?.contains(t) && !t.closest('[data-calls-button]')) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open, setOpen])

  if (!open) return null

  const q = query.trim().toLowerCase()
  const live = broadcasts.filter((b) => b.state !== 'past' && b.title.toLowerCase().includes(q))
  const showLive = SHOW_GO_LIVE && tab === 'live'

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Calls"
      className="call-in fixed top-[4.5rem] right-3 z-50 flex max-h-[calc(100vh-5.5rem)] w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl"
    >
      <div className="flex items-center gap-2 px-5 pt-5 pb-3">
        <h2 className="flex-1 text-lg font-semibold text-text">Calls</h2>
        <Link to={ROUTES.calls} onClick={() => setOpen(false)} className="text-sm text-text hover:text-signal">
          Open full page
        </Link>
        <button
          type="button"
          aria-label="Close calls"
          onClick={() => setOpen(false)}
          className="rounded-md p-1 text-text-muted hover:text-text"
        >
          <X size={18} />
        </button>
      </div>

      {(SHOW_GO_LIVE || SHOW_PANIC_CALL) && (
        <div className="grid grid-cols-2 gap-2 px-4 pb-1">
          {SHOW_GO_LIVE && (
            <button
              type="button"
              onClick={a.openGoLive}
              className="flex flex-col items-center gap-1 rounded-xl border border-live/40 bg-live/10 py-3 text-xs font-semibold text-live hover:bg-live/15"
            >
              <Radio size={18} aria-hidden="true" />
              Go live
            </button>
          )}
          {SHOW_PANIC_CALL && (
            <button
              type="button"
              onClick={() => a.openPanic()}
              className="flex flex-col items-center gap-1 rounded-xl border border-danger/40 bg-danger/10 py-3 text-xs font-semibold text-danger hover:bg-danger/15"
            >
              <Siren size={18} aria-hidden="true" />
              Panic call
            </button>
          )}
        </div>
      )}

      <OngoingCalls className="mx-4 mt-1" />

      <div className="relative mx-4 mt-3">
        <Search
          size={15}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-text-muted"
        />
        <input
          type="search"
          aria-label="Search people or groups"
          placeholder="Search people or groups"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-lg border border-border bg-ink/40 py-2 pr-3 pl-9 text-sm text-text placeholder:text-text-muted"
        />
      </div>

      {SHOW_GO_LIVE && (
        <div role="tablist" aria-label="Calls" className="mt-2 flex gap-1 border-b border-border px-4">
          {(['team', 'live'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={cn(
                'border-b-2 px-3 py-2 text-sm capitalize',
                tab === t ? 'border-signal font-semibold text-text' : 'border-transparent text-text-muted hover:text-text',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto py-2">
        {showLive ? (
          <ul aria-label="Broadcasts" className="flex flex-col gap-2 px-4 py-1">
            {live.map((b) => (
              <li
                key={b.broadcastId}
                className={cn(
                  'flex items-center gap-3 rounded-xl border px-3 py-3',
                  b.state === 'live' ? 'border-live/40 bg-live/10' : 'border-border',
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-live/15 text-live"
                >
                  <Radio size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate font-semibold text-text">{b.title}</span>
                  <span className="truncate text-xs text-text-muted">
                    {b.state === 'live'
                      ? `Live · started ${moment(b.startsAt).fromNow()} · ${b.watching} watching`
                      : `${moment(b.startsAt).format('ddd D MMM, HH:mm')} · ${b.audience === 'guests' ? 'Team + guests' : 'Team only'}`}
                  </span>
                </span>
                {b.state === 'live' && (
                  <button
                    type="button"
                    onClick={() => a.watch(b)}
                    className="rounded-full bg-live px-4 py-1.5 text-sm font-semibold text-ink"
                  >
                    Watch
                  </button>
                )}
              </li>
            ))}
            {!live.length && <li className="py-6 text-center text-sm text-text-muted">No broadcasts.</li>}
          </ul>
        ) : (
          <CallDirectory query={query} />
        )}
      </div>

      <p className="border-t border-border px-5 py-3 text-xs text-text-muted">
        Calls are encrypted to your server and never recorded.
        {SHOW_PANIC_CALL && ' Panic calls always ring, even on Do not disturb.'}
      </p>
    </div>
  )
}
