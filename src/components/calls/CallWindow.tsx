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
 * The call you're in. A floating window you can drag anywhere on the page while you keep working
 * (it stays where you drop it), minimised to a pill in the top bar, expanded to the focus view, or
 * popped out into a Picture-in-Picture window that floats over other apps. Call screens stay dark in
 * both themes. Media is encrypted to your own server (mediasoup), never described as end-to-end.
 */

import { AppWindow, Maximize2, MicOff, Minus, PictureInPicture2, Siren } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { CallAvatar, QualityBars, TalkingBars, VideoTile } from '@/components/calls/CallBits'
import { CallControls } from '@/components/calls/CallControls'
import type { ActiveCall } from '@/types/call'
import { useCallActions } from '@/hooks/useCallActions'
import { callStatus } from '@/utils/calls'
import { cn } from '@/utils/cn'
import { useCallClock } from '@/hooks/useCallClock'
import { usePip } from '@/hooks/usePip'

/** Gap kept between the window and the edges of the page. */
const EDGE = 12

/** Keeps the window fully on the page (it may have been dropped half off, or the page got smaller). */
const clamp = (x: number, y: number, box: HTMLElement) => {
  const r = box.getBoundingClientRect()
  return {
    x: Math.round(Math.min(Math.max(EDGE, x), window.innerWidth - r.width - EDGE)),
    y: Math.round(Math.min(Math.max(EDGE, y), window.innerHeight - r.height - EDGE)),
  }
}

/** A round icon button on the window's title bar. */
const BarButton = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className="rounded-full p-2 text-white/80 hover:bg-white/15 hover:text-white"
  >
    {children}
  </button>
)

/** `pip` renders it inside the Picture-in-Picture window: it fills that window, and the system moves it. */
export const CallWindow = ({ call, onAdd, pip }: { call: ActiveCall; onAdd: () => void; pip?: boolean }) => {
  const a = useCallActions()
  const popper = usePip()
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

  // drag from anywhere on the window but its buttons; it stays where you drop it
  const onDown = (e: PointerEvent) => {
    if (pip || e.button !== 0 || (e.target as HTMLElement).closest('button, input, [role="menu"]')) return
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
    const from = start.current
    if (!from) return
    start.current = null
    setDrag(null)
    a.setPosition(clamp(e.clientX - from.dx, e.clientY - from.dy, box.current!))
  }

  // a smaller page (resized browser) pulls the window back onto it
  const position = call.position
  const setPosition = a.setPosition
  useEffect(() => {
    if (pip || !position) return
    const onResize = () => {
      if (!box.current) return
      const next = clamp(position.x, position.y, box.current)
      if (next.x !== position.x || next.y !== position.y) setPosition(next)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
    // setPosition changes every render; the listener only needs the current position
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pip, position?.x, position?.y])

  const place = drag ?? position
  // the controls show on hover or keyboard focus; on touch screens (no hover) and popped out they always show
  const reveal = pip
    ? undefined
    : 'opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100'

  return (
    <section
      ref={box}
      aria-label={`Call with ${call.title}`}
      style={!pip && place ? { left: place.x, top: place.y } : undefined}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      className={cn(
        'calls-dark group overflow-hidden bg-black text-white',
        pip
          ? 'relative h-screen w-screen'
          : cn(
              'fixed z-[45] aspect-[4/3] w-[min(24rem,calc(100vw-2rem))] touch-none rounded-3xl shadow-2xl ring-1 ring-white/10 select-none',
              drag ? 'cursor-grabbing' : 'call-in cursor-grab',
              !place && 'right-4 bottom-4',
            ),
        call.kind === 'panic' && 'ring-2 ring-danger/70',
      )}
    >
      {/* the video fills the window */}
      {call.state === 'ringing' && other ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[radial-gradient(circle_at_center,var(--color-surface-raised),var(--color-ink)_75%)]">
          <span className="call-ring rounded-full">
            <CallAvatar name={other.name} tone={other.tone} size={80} />
          </span>
          <p className="text-sm text-white/70">
            Ringing {call.people.length > 1 ? `${call.people.length} people` : other.name.split(' ')[0]}…
          </p>
        </div>
      ) : (
        other && (
          <div className="absolute inset-0">
            <VideoTile name={other.name} tone={other.tone} camera={other.camera && call.media === 'video'} big flush />
          </div>
        )
      )}

      {/* title bar over a soft gradient */}
      <div className="absolute inset-x-0 top-0 flex items-start gap-1 bg-gradient-to-b from-black/70 to-transparent pt-3 pr-2 pb-8 pl-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate text-sm font-semibold">
            {call.kind === 'panic' && <Siren size={14} className="text-danger" aria-label="Panic call" />}
            {call.title}
          </p>
          <p
            className={cn(
              'flex items-center gap-1.5 truncate font-mono text-[11px]',
              call.state === 'reconnecting' ? 'text-warning' : 'text-white/60',
            )}
          >
            <QualityBars network={network} />
            {callStatus(call, clock)}
          </p>
          {/* who is talking: up here, so the bottom of the window holds only the controls */}
          {call.state !== 'ringing' && other && (
            <span className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-black/40 px-2.5 py-0.5 text-xs backdrop-blur-xl">
              {!other.muted ? (
                <>
                  <TalkingBars /> {other.name.split(' ')[0]}
                </>
              ) : (
                <>
                  {other.name.split(' ')[0]} <MicOff size={11} className="text-danger" aria-label="muted" />
                </>
              )}
            </span>
          )}
        </div>
        <span className={cn('flex', reveal)}>
          {pip ? (
            <BarButton label="Back to the tab" onClick={() => popper.popIn('float')}>
              <AppWindow size={15} strokeWidth={1.75} />
            </BarButton>
          ) : (
            popper.supported && (
              <BarButton label="Pop out (Picture-in-Picture)" onClick={() => void popper.popOut()}>
                <PictureInPicture2 size={15} strokeWidth={1.75} />
              </BarButton>
            )
          )}
          <BarButton label="Minimise call" onClick={() => (pip ? popper.popIn('pill') : a.setView('pill'))}>
            <Minus size={16} strokeWidth={1.75} />
          </BarButton>
          <BarButton label="Expand call" onClick={() => (pip ? popper.popIn('focus') : a.setView('focus'))}>
            <Maximize2 size={15} strokeWidth={1.75} />
          </BarButton>
        </span>
      </div>

      {/* you, picture-in-picture */}
      {call.media === 'video' && (
        <div className="absolute top-16 right-3 h-24 w-[4.5rem] overflow-hidden rounded-xl shadow-xl ring-1 ring-white/20">
          <VideoTile name="You" tone="mint" camera={call.camera} flush />
        </div>
      )}

      {/* who is talking, captions, then the controls */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 bg-gradient-to-t from-black/75 to-transparent px-2 pt-10 pb-2.5">
        {call.captions && call.heard.length > 0 && (
          <p className="mx-1 self-stretch rounded-xl bg-black/50 px-3 py-2 text-xs backdrop-blur-xl">
            <span className="font-semibold text-signal">{call.heard.at(-1)!.who.split(' ')[0]}:</span> {call.heard.at(-1)!.text}
          </p>
        )}
        <div className={reveal}>
          <CallControls call={call} onAdd={onAdd} compact />
        </div>
      </div>

      {call.state === 'reconnecting' && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-sm text-warning backdrop-blur-sm">
          Reconnecting… (up to 20 s)
        </div>
      )}
    </section>
  )
}
