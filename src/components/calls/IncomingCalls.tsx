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
import { MessageSquareText, Phone, UsersRound, Video } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { CALL_ICON, TILE_CLASSES } from '@/constants/calls'
import { useCallActions } from '@/hooks/useCallActions'
import { incomingCallsAtom } from '@/store/call'
import type { IncomingCall } from '@/types/call'
import { cn } from '@/utils/cn'

const QUICK_REPLIES = ['Call you in 10 min', 'In a meeting'] as const

/** A big round answer button with its label underneath, like a phone's incoming-call screen. */
const RoundAction = ({
  label,
  tone,
  onClick,
  children,
}: {
  label: string
  tone?: 'danger' | 'signal'
  onClick: () => void
  children: ReactNode
}) => (
  <button type="button" onClick={onClick} className="group/act flex flex-col items-center gap-1.5 text-xs text-white/80">
    <span
      aria-hidden="true"
      className={cn(
        'flex size-14 items-center justify-center rounded-full transition group-hover/act:scale-105',
        tone === 'danger' ? 'bg-danger text-ink' : tone === 'signal' ? 'bg-signal text-ink' : 'bg-white/15 text-white',
      )}
    >
      {children}
    </span>
    {label}
  </button>
)

const DirectCard = ({ call }: { call: IncomingCall }) => {
  const a = useCallActions()
  const [writing, setWriting] = useState(false)
  const [text, setText] = useState('')
  const first = call.from.split(' ')[0]
  return (
    <section
      role="alertdialog"
      aria-label={`${call.from} is calling`}
      className="call-in relative w-80 overflow-hidden rounded-3xl bg-black text-white shadow-2xl ring-1 ring-white/10"
    >
      {/* the caller's colour as a soft glow behind them */}
      <div aria-hidden="true" className={cn('absolute inset-0 opacity-60', TILE_CLASSES[call.tone])} />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-transparent via-black/40 to-black" />

      <div className="relative flex flex-col items-center px-5 pt-7 pb-5 text-center">
        <span className="call-ring rounded-full">
          <CallAvatar name={call.from} tone={call.tone} size={72} />
        </span>
        <p className="mt-4 truncate text-lg font-semibold">{call.from}</p>
        <p className="flex items-center gap-1.5 text-sm text-white/60">
          {call.media === 'video' ? (
            <Video size={14} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Phone size={14} strokeWidth={1.75} aria-hidden="true" />
          )}
          Incoming {call.media} call…
        </p>

        <div className="mt-6 flex w-full justify-around">
          <RoundAction label="Decline" tone="danger" onClick={() => a.decline(call)}>
            <Phone {...CALL_ICON} className="rotate-[135deg]" />
          </RoundAction>
          <RoundAction label="Audio" onClick={() => a.answer(call, 'audio')}>
            <Phone {...CALL_ICON} />
          </RoundAction>
          <RoundAction label="Video" tone="signal" onClick={() => a.answer(call, 'video')}>
            <Video {...CALL_ICON} />
          </RoundAction>
        </div>

        <div className="mt-5 flex flex-wrap justify-center gap-1" aria-label={`Decline with a reply to ${first}`} role="group">
          {QUICK_REPLIES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => a.decline(call, r)}
              className="rounded-full bg-white/5 px-3 py-1 text-xs text-white/70 hover:bg-white/15 hover:text-white"
            >
              {r}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="flex items-center gap-1 rounded-full bg-white/5 px-3 py-1 text-xs text-white/70 hover:bg-white/15 hover:text-white"
          >
            <MessageSquareText size={12} strokeWidth={1.75} aria-hidden="true" /> Write it down…
          </button>
        </div>
        {writing && (
          <form
            className="mt-3 flex w-full gap-2"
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
              className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-sm text-white placeholder:text-white/40 focus-visible:border-signal"
            />
            <button type="submit" className="rounded-full bg-signal px-4 text-sm font-semibold text-ink hover:brightness-105">
              Send
            </button>
          </form>
        )}
      </div>
    </section>
  )
}

const GroupCard = ({ call }: { call: IncomingCall }) => {
  const a = useCallActions()
  return (
    <section
      role="alertdialog"
      aria-label={`${call.title} group call`}
      className="call-in w-80 rounded-3xl bg-black/80 p-4 text-white shadow-2xl ring-1 ring-white/10 backdrop-blur-xl"
    >
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white/70"
        >
          <UsersRound size={18} strokeWidth={1.75} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{call.title}</p>
          <p className="truncate text-xs text-white/60">
            {call.from.split(' ')[0]} is ringing {call.ringing} people
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <p className="flex-1 text-xs text-white/50">Ignore keeps it in Calls as &ldquo;Ongoing · Join&rdquo;.</p>
        <button
          type="button"
          onClick={() => a.ignore(call)}
          className="rounded-full px-3 py-1.5 text-sm text-white/70 hover:bg-white/10 hover:text-white"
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
