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
 * Calls ringing you, as cards in the bottom-right corner: a one-to-one card with quick replies,
 * and quieter group-call cards (ignoring one leaves it in Calls as "Ongoing · Join").
 */

import { useAtomValue } from 'jotai'
import { MessageSquare, Phone, PhoneOff, Users, Video } from 'lucide-react'
import { useState } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { useCallActions } from '@/hooks/useCallActions'
import { incomingCallsAtom } from '@/store/call'
import type { IncomingCall } from '@/types/call'

const QUICK_REPLIES = ['Call you in 10 min', 'In a meeting'] as const

const DirectCard = ({ call }: { call: IncomingCall }) => {
  const a = useCallActions()
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const first = call.from.split(' ')[0]
  return (
    <section
      role="alertdialog"
      aria-label={`${call.from} is calling`}
      className="call-in w-80 rounded-2xl border border-[#1f2a37] bg-[#0f151d] p-5 text-text shadow-2xl"
    >
      <div className="flex items-center gap-3">
        <span className="call-ring rounded-full">
          <CallAvatar name={call.from} tone={call.tone} size={48} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{call.from}</p>
          <p className="text-sm text-text-muted">Incoming {call.media} call…</p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => a.decline(call)}
          className="flex items-center justify-center gap-1.5 rounded-full bg-danger py-2 text-sm font-semibold text-ink hover:brightness-110"
        >
          <PhoneOff size={16} aria-hidden="true" /> Decline
        </button>
        <button
          type="button"
          onClick={() => a.answer(call, 'audio')}
          className="flex items-center justify-center gap-1.5 rounded-full bg-[#1a2430] py-2 text-sm font-semibold hover:bg-[#223040]"
        >
          <Phone size={16} aria-hidden="true" /> Audio
        </button>
        <button
          type="button"
          onClick={() => a.answer(call, 'video')}
          className="flex items-center justify-center gap-1.5 rounded-full bg-signal py-2 text-sm font-semibold text-ink hover:brightness-105"
        >
          <Video size={16} aria-hidden="true" /> Video
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label={`Decline with a reply to ${first}`} role="group">
        {QUICK_REPLIES.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => a.decline(call, r)}
            className="rounded-full border border-[#1f2a37] px-2.5 py-1 text-xs text-text-muted hover:text-text"
          >
            {r}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setWriting(true)}
          className="flex items-center gap-1 rounded-full border border-[#1f2a37] px-2.5 py-1 text-xs text-text-muted hover:text-text"
        >
          <MessageSquare size={12} aria-hidden="true" /> Write it down…
        </button>
      </div>
      {writing && (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (text.trim()) a.decline(call, text.trim())
          }}
        >
          <input
            autoFocus
            aria-label={`Reply to ${first}`}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={`Reply to ${first}`}
            className="min-w-0 flex-1 rounded-lg border border-[#1f2a37] bg-[#0b1016] px-3 py-1.5 text-sm"
          />
          <button type="submit" className="rounded-lg bg-signal px-3 text-sm font-semibold text-ink">
            Send
          </button>
        </form>
      )}
    </section>
  )
}

const GroupCard = ({ call }: { call: IncomingCall }) => {
  const a = useCallActions()
  return (
    <section
      role="alertdialog"
      aria-label={`${call.title} group call`}
      className="call-in w-80 rounded-2xl border border-[#1f2a37] bg-[#0f151d] p-4 text-text shadow-2xl"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="flex size-10 items-center justify-center rounded-full bg-text/10 text-text-muted">
          <Users size={18} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{call.title}</p>
          <p className="truncate text-xs text-text-muted">
            {call.from.split(' ')[0]} is ringing {call.ringing} people
          </p>
        </div>
        <button
          type="button"
          onClick={() => a.ignore(call)}
          className="rounded-full px-3 py-1.5 text-sm text-text-muted hover:text-text"
        >
          Ignore
        </button>
        <button
          type="button"
          onClick={() => a.answer(call, 'audio')}
          className="rounded-full bg-signal px-4 py-1.5 text-sm font-semibold text-ink hover:brightness-105"
        >
          Join
        </button>
      </div>
      <p className="mt-2 text-xs text-text-muted">
        Ignoring a group call is quiet: it stays in Calls as &ldquo;Ongoing · Join&rdquo; until it ends.
      </p>
    </section>
  )
}

export const IncomingCalls = () => {
  const incoming = useAtomValue(incomingCallsAtom)
  if (!incoming.length) return null
  return (
    <div className="calls-dark fixed right-4 bottom-4 z-[55] flex flex-col items-end gap-3">
      {incoming.map((c) => (c.kind === 'group' ? <GroupCard key={c.callId} call={c} /> : <DirectCard key={c.callId} call={c} />))}
    </div>
  )
}
