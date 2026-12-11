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
 * Who you can call, shared by the Calls panel and the Calls page: calls going on now that you can
 * join, saved groups, and the team with their presence.
 */

import { Phone, Users, Video } from 'lucide-react'
import moment from 'moment'
import type { ReactNode } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { useCallActions } from '@/hooks/useCallActions'
import { useCallGroups, useCallPeople, useOngoingCalls } from '@/hooks/useCalls'
import type { CallPerson, Presence } from '@/types/call'
import { cn } from '@/utils/cn'

const PRESENCE_DOT: Record<Presence, string> = {
  available: 'bg-signal',
  busy: 'bg-warning',
  dnd: 'bg-danger',
  away: 'bg-text/25',
  offline: 'bg-text/25',
}

const IconAction = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className="rounded-md p-2 text-signal hover:bg-text/[0.06]"
  >
    {children}
  </button>
)

const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="px-5 pt-3 pb-1 text-[11px] font-semibold tracking-wider text-text-muted uppercase">{children}</h3>
)

/** Group calls going on now, each with Join. Nothing when there are none, unless `empty` is given. */
export const OngoingCalls = ({ empty, className }: { empty?: ReactNode; className?: string }) => {
  const a = useCallActions()
  const { data: ongoing = [] } = useOngoingCalls()
  const { data: people = [] } = useCallPeople()
  if (!ongoing.length) return empty ? <>{empty}</> : null
  return (
    <ul aria-label="Happening now" className={cn('flex flex-col gap-2', className)}>
      {ongoing.map((c) => (
        <li key={c.callId} className="flex items-center gap-3 rounded-xl border border-signal/35 bg-signal/10 px-3 py-2.5">
          <span className="flex -space-x-2">
            {c.personIds.slice(0, 3).map((id) => {
              const p = people.find((x) => x.personId === id)
              return p ? <CallAvatar key={id} name={p.name} tone={p.tone} size={30} className="ring-2 ring-surface" /> : null
            })}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate font-semibold text-text">{c.title}</span>
            <span className="flex items-center gap-1.5 text-xs text-text-muted">
              <span className="call-blink size-1.5 rounded-full bg-signal" />
              {c.personIds.length} in call · started {moment(c.startedAt).format('HH:mm')}
            </span>
          </span>
          <button
            type="button"
            onClick={() => a.joinOngoing(c)}
            className="rounded-full bg-signal px-4 py-1.5 text-sm font-semibold text-ink hover:brightness-105"
          >
            Join
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Saved groups and people matching `query`, each with call buttons. */
export const CallDirectory = ({ query = '' }: { query?: string }) => {
  const a = useCallActions()
  const { data: people = [] } = useCallPeople()
  const { data: groups = [] } = useCallGroups()
  const q = query.trim().toLowerCase()
  const team = people.filter((p) => p.name.toLowerCase().includes(q))
  const savedGroups = groups.filter((g) => g.name.toLowerCase().includes(q))

  const personRow = (p: CallPerson) => (
    <li key={p.personId} className="flex items-center gap-3 px-5 py-2.5 hover:bg-text/[0.04]">
      <span className="relative">
        <CallAvatar name={p.name} tone={p.tone} />
        <span className={cn('absolute right-0 bottom-0 size-2.5 rounded-full ring-2 ring-surface', PRESENCE_DOT[p.presence])} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate font-medium text-text">{p.name}</span>
        <span
          className={cn(
            'truncate text-xs',
            p.presence === 'dnd' ? 'text-danger' : p.presence === 'busy' ? 'text-warning' : 'text-text-muted',
          )}
        >
          {p.status}
        </span>
      </span>
      <IconAction label={`Audio call ${p.name}`} onClick={() => a.startCall([p.personId], 'audio')}>
        <Phone size={17} />
      </IconAction>
      <IconAction label={`Video call ${p.name}`} onClick={() => a.startCall([p.personId], 'video')}>
        <Video size={17} />
      </IconAction>
    </li>
  )

  return (
    <>
      {savedGroups.length > 0 && (
        <>
          <Heading>Saved groups</Heading>
          <ul aria-label="Saved groups">
            {savedGroups.map((g) => (
              <li key={g.groupId} className="flex items-center gap-3 px-5 py-2.5 hover:bg-text/[0.04]">
                <span
                  aria-hidden="true"
                  className="flex size-10 items-center justify-center rounded-full bg-text/10 text-text-muted"
                >
                  <Users size={18} />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-medium text-text">{g.name}</span>
                  <span className="text-xs text-text-muted">{g.personIds.length} people</span>
                </span>
                <IconAction label={`Audio call ${g.name}`} onClick={() => a.startCall(g.personIds, 'audio', g.name)}>
                  <Phone size={17} />
                </IconAction>
                <IconAction label={`Video call ${g.name}`} onClick={() => a.startCall(g.personIds, 'video', g.name)}>
                  <Video size={17} />
                </IconAction>
              </li>
            ))}
          </ul>
        </>
      )}
      <Heading>People</Heading>
      <ul aria-label="People">{team.map(personRow)}</ul>
      {!team.length && <p className="px-5 py-4 text-center text-sm text-text-muted">Nobody matches.</p>}
    </>
  )
}
