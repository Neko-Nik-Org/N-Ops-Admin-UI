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
 * Calls, like a meeting app: join a call that's going on, or call someone on the team or a saved
 * group. Nothing is kept afterwards (no history, no missed-call list, no recording). Sample data
 * until the Main API has call endpoints and a media server.
 */

import { BellRing, Radio, Search, ShieldCheck, Siren } from 'lucide-react'
import { useState } from 'react'
import { CallDirectory, OngoingCalls } from '@/components/calls/CallDirectory'
import { PageHeader } from '@/components/PageHeader'
import { GROUP_LIMIT, SHOW_GO_LIVE, SHOW_PANIC_CALL } from '@/constants/calls'
import { useCallActions } from '@/hooks/useCallActions'

export const CallsPage = () => {
  const a = useCallActions()
  const [query, setQuery] = useState('')

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Calls"
        showTitle
        mock
        description="Call your team, or join a call that's already going."
        actions={
          (SHOW_PANIC_CALL || SHOW_GO_LIVE) && (
            <>
              {SHOW_PANIC_CALL && (
                <button
                  type="button"
                  onClick={() => a.openPanic()}
                  className="flex items-center gap-1.5 rounded-lg border border-danger/40 bg-danger/10 px-3.5 py-2 text-sm font-semibold text-danger hover:bg-danger/15"
                >
                  <Siren size={15} aria-hidden="true" /> Panic call
                </button>
              )}
              {SHOW_GO_LIVE && (
                <button
                  type="button"
                  onClick={a.openGoLive}
                  className="flex items-center gap-1.5 rounded-lg border border-live/40 bg-live/10 px-3.5 py-2 text-sm font-semibold text-live hover:bg-live/15"
                >
                  <Radio size={15} aria-hidden="true" /> Go live
                </button>
              )}
            </>
          )
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)]">
        <div className="flex flex-col gap-5">
          <section aria-labelledby="calls-now" className="rounded-2xl border border-border bg-surface p-6">
            <h2 id="calls-now" className="text-xl font-semibold text-text">
              Happening now
            </h2>
            <p className="mt-1 text-sm text-text-muted">Group calls on your team that you can join.</p>
            <OngoingCalls
              className="mt-4"
              empty={
                <p className="mt-4 rounded-xl border border-dashed border-border px-4 py-6 text-center text-sm text-text-muted">
                  No calls going on right now.
                </p>
              }
            />
          </section>

          <section
            aria-label="About calls"
            className="grid gap-3 rounded-2xl border border-border bg-surface p-6 text-sm text-text-muted sm:grid-cols-2"
          >
            <p className="flex gap-2.5">
              <ShieldCheck size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-signal" />
              Encrypted to your own server. Calls are never recorded, and nothing is kept after a call ends.
            </p>
            <p className="flex gap-2.5">
              <BellRing size={17} aria-hidden="true" className="mt-0.5 shrink-0 text-signal" />
              Audio or video, one-to-one or up to {GROUP_LIMIT} people. Add people during a call to make it a group call.
            </p>
          </section>

          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-sm text-text-muted">
            <span className="flex-1">No call server yet: the other side is simulated. Try how a call rings you:</span>
            <button
              type="button"
              onClick={a.previewIncoming}
              className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-text hover:bg-text/[0.05]"
            >
              Ring me
            </button>
            {SHOW_PANIC_CALL && (
              <button
                type="button"
                onClick={a.previewPanic}
                className="rounded-md border border-danger/40 px-2.5 py-1 text-xs font-medium text-danger hover:bg-danger/10"
              >
                Panic call me
              </button>
            )}
          </div>
        </div>

        <section aria-labelledby="calls-start" className="overflow-hidden rounded-2xl border border-border bg-surface pb-2">
          <div className="px-5 pt-5">
            <h2 id="calls-start" className="text-xl font-semibold text-text">
              Start a call
            </h2>
            <label className="relative mt-3 block">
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
            </label>
          </div>
          <CallDirectory query={query} />
        </section>
      </div>
    </div>
  )
}
