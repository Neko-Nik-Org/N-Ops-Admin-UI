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

/** Adds people to the call you're in: a one-to-one call becomes a group call (16 people at most). */

import { useState } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { Dialog } from '@/components/Dialog'
import { GROUP_LIMIT } from '@/constants/calls'
import { useCallActions } from '@/hooks/useCallActions'
import { useCallPeople } from '@/hooks/useCalls'
import type { ActiveCall } from '@/types/call'

export const AddPeopleDialog = ({ call, open, onClose }: { call: ActiveCall; open: boolean; onClose: () => void }) => {
  const { data: people = [] } = useCallPeople()
  const a = useCallActions()
  const [picked, setPicked] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const inCall = new Set(call.people.map((p) => p.personId))
  const left = GROUP_LIMIT - call.people.length - 1
  const shown = people.filter((p) => !inCall.has(p.personId) && p.name.toLowerCase().includes(query.trim().toLowerCase()))
  const close = () => {
    setPicked([])
    setQuery('')
    onClose()
  }
  const toggle = (id: string) => setPicked((l) => (l.includes(id) ? l.filter((x) => x !== id) : l.length < left ? [...l, id] : l))

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Add people"
      description={
        call.kind === 'direct'
          ? 'Adding people turns this into a group call.'
          : `Up to ${GROUP_LIMIT} people in a call · ${left} more can join.`
      }
    >
      <div className="flex flex-col gap-3">
        <input
          type="search"
          aria-label="Search people"
          placeholder="Search people"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-md border border-border bg-surface-raised px-3 py-2 text-sm text-text placeholder:text-text-muted"
        />
        <ul className="flex max-h-72 flex-col overflow-y-auto">
          {shown.map((p) => (
            <li key={p.personId}>
              <label className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-text/[0.04]">
                <input
                  type="checkbox"
                  checked={picked.includes(p.personId)}
                  onChange={() => toggle(p.personId)}
                  className="accent-signal"
                />
                <CallAvatar name={p.name} tone={p.tone} size={32} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium text-text">{p.name}</span>
                  <span className="truncate text-xs text-text-muted">{p.status}</span>
                </span>
              </label>
            </li>
          ))}
          {!shown.length && <li className="px-2 py-4 text-center text-sm text-text-muted">Everyone is already in the call.</li>}
        </ul>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={close} className="rounded-md px-3 py-2 text-sm text-text-muted hover:text-text">
            Cancel
          </button>
          <button
            type="button"
            disabled={!picked.length}
            onClick={() => {
              a.addPeople(picked)
              close()
            }}
            className="rounded-md bg-signal px-4 py-2 text-sm font-semibold text-ink disabled:opacity-50"
          >
            {picked.length ? `Ring ${picked.length}` : 'Ring'}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
