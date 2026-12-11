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
 * The call you're in. A floating window in a corner (drag it to any corner) while you keep working,
 * minimised to a pill in the top bar, or expanded to the focus view. Call screens stay dark in both
 * themes. Media is encrypted to your own server (mediasoup), never described as end-to-end.
 */

import { Maximize2, Minus, Siren } from 'lucide-react'
import { useRef, useState, type PointerEvent } from 'react'
import { CallAvatar, QualityBars, TalkingBars, VideoTile } from '@/components/calls/CallBits'
import { CallControls } from '@/components/calls/CallControls'
import type { ActiveCall, CallCorner } from '@/types/call'
import { useCallActions } from '@/hooks/useCallActions'
import { callStatus } from '@/utils/calls'
import { cn } from '@/utils/cn'
import { useCallClock } from '@/hooks/useCallClock'

const CORNER_CLASSES: Record<CallCorner, string> = {
  tl: 'top-20 left-4 lg:left-64',
  tr: 'top-20 right-4',
  bl: 'bottom-4 left-4 lg:left-64',
  br: 'bottom-4 right-4',
}

export const CallWindow = ({ call, onAdd }: { call: ActiveCall; onAdd: () => void }) => {
  const a = useCallActions()
  const clock = useCallClock(call.connectedAt)
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const start = useRef<{ dx: number; dy: number } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const other = call.people.find((p) => p.personId === call.speakerId) ?? call.people[0]
  const network = call.people.some((p) => p.network === 'poor')
    ? 'poor'
    : call.people.some((p) => p.network === 'fair')
      ? 'fair'
      : 'good'

  const onDown = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    const r = box.current!.getBoundingClientRect()
    start.current = { dx: e.clientX - r.left, dy: e.clientY - r.top }
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    setDrag({ x: r.left, y: r.top })
  }
  const onMove = (e: PointerEvent) => {
    if (!start.current) return
    setDrag({ x: e.clientX - start.current.dx, y: e.clientY - start.current.dy })
  }
  const onUp = (e: PointerEvent) => {
    if (!start.current) return
    start.current = null
    setDrag(null)
    const right = e.clientX > window.innerWidth / 2
    const bottom = e.clientY > window.innerHeight / 2
    a.setCorner(`${bottom ? 'b' : 't'}${right ? 'r' : 'l'}` as CallCorner)
  }

  return (
    <section
      ref={box}
      aria-label={`Call with ${call.title}`}
      style={drag ? { left: drag.x, top: drag.y, right: 'auto', bottom: 'auto' } : undefined}
      className={cn(
        'calls-dark call-in fixed z-[45] flex w-[min(22rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#1f2a37] bg-[#0b1016] text-text shadow-2xl',
        !drag && CORNER_CLASSES[call.corner],
        call.kind === 'panic' && 'border-danger/60',
      )}
    >
      <div
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        className="flex cursor-grab touch-none items-start gap-2 bg-gradient-to-b from-[#123029] to-transparent px-4 pt-2 pb-3 active:cursor-grabbing"
        title="Drag to any corner"
      >
        <div className="min-w-0 flex-1">
          <span aria-hidden="true" className="mx-auto mb-1 block h-1 w-9 rounded-full bg-text/25" />
          <p className="flex items-center gap-1.5 truncate font-semibold">
            {call.kind === 'panic' && <Siren size={14} className="text-danger" aria-label="Panic call" />}
            {call.title}
          </p>
          <p className={cn('font-mono text-xs', call.state === 'reconnecting' ? 'text-warning' : 'text-text-muted')}>
            {callStatus(call, clock)}
          </p>
        </div>
        <QualityBars network={network} className="mt-4" />
        <button
          type="button"
          aria-label="Minimise call"
          title="Minimise"
          onClick={() => a.setView('pill')}
          className="mt-2 rounded-md p-1.5 hover:bg-text/10"
        >
          <Minus size={16} />
        </button>
        <button
          type="button"
          aria-label="Expand call"
          title="Expand"
          onClick={() => a.setView('focus')}
          className="mt-2 rounded-md p-1.5 hover:bg-text/10"
        >
          <Maximize2 size={16} />
        </button>
      </div>

      <div className="relative h-72">
        {call.state === 'ringing' && other ? (
          <div className="flex h-full flex-col items-center justify-center gap-3">
            <span className="call-ring rounded-full">
              <CallAvatar name={other.name} tone={other.tone} size={88} />
            </span>
            <p className="text-sm text-text-muted">
              Ringing {call.people.length > 1 ? `${call.people.length} people` : other.name.split(' ')[0]}…
            </p>
          </div>
        ) : other ? (
          <VideoTile
            name={other.name}
            tone={other.tone}
            camera={other.camera && call.media === 'video'}
            big
            className="h-full rounded-none"
            label={
              !other.muted ? (
                <>
                  <TalkingBars /> {other.name.split(' ')[0]} is talking
                </>
              ) : (
                `${other.name.split(' ')[0]} · muted`
              )
            }
          />
        ) : null}
        {call.media === 'video' && (
          <VideoTile
            name="You"
            tone="mint"
            camera={call.camera}
            label="You"
            className="absolute right-2 bottom-2 h-28 w-24 border border-[#2a3748]"
          />
        )}
        {call.captions && call.heard.length > 0 && (
          <p className="absolute inset-x-3 bottom-3 rounded-lg bg-black/70 px-3 py-2 text-xs">
            <span className="font-semibold text-signal">{call.heard.at(-1)!.who.split(' ')[0]}:</span> {call.heard.at(-1)!.text}
          </p>
        )}
        {call.state === 'reconnecting' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm text-warning">
            Reconnecting… (up to 20 s)
          </div>
        )}
      </div>

      <div className="border-t border-[#1f2a37] bg-[#0f151d] px-3 py-3">
        <CallControls call={call} onAdd={onAdd} compact />
      </div>
    </section>
  )
}
