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
 * The call expanded to the whole window, video first: the active speaker fills the screen and the
 * header, filmstrip, control dock and People / Transcript float over it on dark glass. The header,
 * dock and side buttons fade out when nobody moves the pointer or types, and come back on any
 * movement. The filmstrip shows five people (you included) and a "+N" tile that opens a grid of everyone. Six videos on the web; everyone else is "video paused". With a screen shared, the
 * screen takes the stage. Only one screen per call: others ask to share.
 */

import {
  ArrowLeft,
  LayoutGrid,
  LayoutPanelTop,
  PictureInPicture2,
  MessageSquareText,
  MicOff,
  Minimize2,
  ScreenShare,
  Siren,
  UserRoundPlus,
  UsersRound,
  X,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CallAvatar, QualityBars, TalkingBars, VideoTile } from '@/components/calls/CallBits'
import { CallControls, ControlButton } from '@/components/calls/CallControls'
import { CALL_ICON, FILMSTRIP_MAX, HAND_OVER_MS, VIDEOS_SHOWN } from '@/constants/calls'
import { SHARED_SCREEN } from '@/data/mockCalls'
import { useCallActions, useMyName } from '@/hooks/useCallActions'
import { useCallClock } from '@/hooks/useCallClock'
import { useIdle } from '@/hooks/useIdle'
import { usePip } from '@/hooks/usePip'
import type { ActiveCall, CallParticipant } from '@/types/call'
import { callStatus } from '@/utils/calls'
import { cn } from '@/utils/cn'

const LEVEL_CLASS = { INFO: 'text-signal', WARN: 'text-warning', ERROR: 'text-danger' } as const

/** How long the pointer and keyboard can rest before the header and dock fade away. */
const IDLE_MS = 3000

/** The glass surface everything floating over the video uses. */
const GLASS = 'border border-white/10 bg-black/45 shadow-2xl backdrop-blur-xl'

/** A participant's one-line state in the People list. */
const stateOf = (p: CallParticipant, call: ActiveCall, paused: boolean, starter: string | undefined) => {
  if (p.ringing) return { text: 'Ringing…', tone: 'text-text-muted' }
  if (p.personId === call.speakerId && !p.muted)
    return { text: `Speaking${starter && p.name.startsWith(starter) ? ' · started the call' : ''}`, tone: 'text-signal' }
  if (p.network === 'poor') return { text: 'Weak network · audio only', tone: 'text-warning' }
  const bits = [p.muted ? 'Muted' : paused ? 'Video paused · not in the last 6 speakers' : p.camera ? 'Camera on' : 'Camera off']
  if (p.relayed) bits.push('relayed (TURN)')
  return { text: bits.join(' · '), tone: p.muted ? 'text-danger' : 'text-text-muted' }
}

/** A small glass status chip in the header. */
const Chip = ({ tone, children }: { tone?: 'signal' | 'danger'; children: ReactNode }) => (
  <span
    className={cn(
      'flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium backdrop-blur-xl',
      tone === 'signal' ? 'bg-signal/20 text-signal' : tone === 'danger' ? 'bg-danger/25 text-danger' : 'bg-white/10 text-white',
    )}
  >
    {children}
  </span>
)

/** A round icon button on the glass header. */
const GlassIcon = ({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white backdrop-blur-xl transition hover:bg-white/20"
  >
    {children}
  </button>
)

type Panel = 'people' | 'transcript' | null

export const CallFocusView = ({ call, onAdd }: { call: ActiveCall; onAdd: () => void }) => {
  const a = useCallActions()
  const me = useMyName()
  const clock = useCallClock(call.connectedAt)
  const [panel, setPanel] = useState<Panel>(null)
  // everyone in a grid, opened from the filmstrip's "+N" tile or the layout button
  const [grid, setGrid] = useState(false)
  const idle = useIdle(IDLE_MS)
  const popper = usePip()
  const hidden = idle && !panel
  const video = call.media === 'video'
  const speaker = call.people.find((p) => p.personId === call.speakerId) ?? call.people[0]
  const others = call.people.filter((p) => p !== speaker)
  // the server forwards six videos: the speaker, you, and the next people in line; the rest pause
  const withVideo = new Set(
    [speaker?.personId, ...others.filter((p) => p.network !== 'poor').map((p) => p.personId)].slice(0, VIDEOS_SHOWN - 1),
  )
  const paused = (p: CallParticipant) => video && p.camera && p.network !== 'poor' && !withVideo.has(p.personId)
  const sharer = call.share ? (call.share.by === 'me' ? null : call.people.find((p) => p.personId === call.share!.by)) : null
  const askedBy = call.handOver?.from === 'me' ? call.people.find((p) => p.personId === call.handOver!.to) : null
  const starter = call.transcribing?.by
  const relayed = call.people.some((p) => p.relayed && !p.ringing)
  const total = call.people.filter((p) => !p.ringing).length + 1
  const toggle = (p: Exclude<Panel, null>) => setPanel(panel === p ? null : p)
  // with a screen on the stage the speaker joins the filmstrip, first in line after the sharer
  const strip = call.share
    ? [...call.people].sort((x, y) => Number(y.personId === call.share!.by) - Number(x.personId === call.share!.by))
    : others
  const fade = cn('transition-opacity duration-300', hidden && 'pointer-events-none opacity-0')
  // five tiles with yours: four other people, then "+N" for the rest
  const shown = strip.slice(0, FILMSTRIP_MAX - 1)
  // smaller tiles beside a shared screen, so it keeps most of the view
  const stripSize = call.share ? 'h-20 w-32' : 'h-24 w-40'
  const more = strip.length - shown.length
  // the grid: the speaker first, then everyone else, then you
  const everyone = [...(speaker ? [speaker] : []), ...others]
  const cells = everyone.length + 1
  const cols = cells <= 1 ? 1 : cells <= 4 ? 2 : cells <= 9 ? 3 : cells <= 16 ? 4 : 5

  const tile = (p: CallParticipant, className: string, full?: boolean) => (
    <VideoTile
      key={p.personId}
      name={p.name}
      tone={p.tone}
      camera={video && p.camera && p.network !== 'poor' && !paused(p) && !p.ringing}
      speaking={p.personId === call.speakerId && !p.muted}
      corner={p.ringing ? 'ringing' : p.network === 'poor' ? 'audio only' : paused(p) ? 'video paused' : undefined}
      className={className}
      label={
        <>
          {full ? p.name : p.name.split(' ')[0]}
          {call.share?.by === p.personId && ' · sharing'}
          {p.muted && <MicOff size={11} className="text-danger" aria-label="muted" />}
        </>
      }
    />
  )

  return (
    <section
      aria-label={`${call.title} call`}
      className={cn('calls-dark fixed inset-0 z-[45] overflow-hidden bg-black text-white', hidden && 'cursor-none')}
    >
      {/* the stage: everyone in a grid, the shared screen, the person ringing, or the speaker, edge to edge */}
      {grid ? (
        <div className="absolute inset-0 bg-ink px-5 pt-20 pb-28">
          <ul
            aria-label="Everyone in the call"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            className="grid h-full auto-rows-fr gap-2 max-sm:!grid-cols-2"
          >
            {everyone.map((p) => (
              <li key={p.personId} className="min-h-0">
                {tile(p, 'h-full ring-1 ring-white/10', true)}
              </li>
            ))}
            <li className="min-h-0">
              <VideoTile
                name={me}
                tone="mint"
                camera={video && call.camera}
                className="h-full ring-1 ring-white/10"
                label={<>You{call.muted && <MicOff size={11} className="text-danger" aria-label="muted" />}</>}
              />
            </li>
          </ul>
        </div>
      ) : call.share ? (
        <div className="absolute inset-0 flex items-center justify-center bg-ink">
          {/* the shared screen gets 90% of the view; the header, dock and filmstrip float over it and fade when idle */}
          <div className="flex h-[90%] w-[90%] flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2 font-mono text-xs text-text-muted">
              <ScreenShare size={13} strokeWidth={1.75} aria-hidden="true" />
              {call.share.by === 'me' ? 'Your screen' : SHARED_SCREEN.title}
              {call.share.by !== 'me' && (
                <button
                  type="button"
                  onClick={a.stopShare}
                  className="ml-auto rounded-full px-2.5 py-0.5 text-text-muted hover:bg-white/10 hover:text-white"
                >
                  Stop their share
                </button>
              )}
            </div>
            {call.share.by === 'me' ? (
              <div className="flex flex-1 flex-col items-center justify-center gap-4 text-sm text-text-muted">
                <span className="flex size-16 items-center justify-center rounded-full bg-signal/15 text-signal">
                  <ScreenShare size={28} strokeWidth={1.5} aria-hidden="true" />
                </span>
                Everyone in the call sees your screen.
                <button
                  type="button"
                  onClick={a.shareScreen}
                  className="rounded-full bg-danger px-5 py-2 font-semibold text-ink hover:brightness-110"
                >
                  Stop sharing
                </button>
              </div>
            ) : (
              <pre className="flex-1 overflow-auto p-4 font-mono text-[13px] leading-6">
                {SHARED_SCREEN.lines.map(([at, level, text]) => (
                  <div key={at + text} className={cn('rounded px-1', level === 'ERROR' && 'bg-danger/10')}>
                    <span className="text-text-muted">{at}</span> <span className={LEVEL_CLASS[level]}>{level}</span> {text}
                  </div>
                ))}
              </pre>
            )}
          </div>
        </div>
      ) : call.state === 'ringing' && speaker ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 bg-[radial-gradient(circle_at_center,var(--color-surface-raised),var(--color-ink)_70%)]">
          <span className="call-ring rounded-full">
            <CallAvatar name={speaker.name} tone={speaker.tone} size={128} />
          </span>
          <p className="text-lg text-white/80">
            Ringing {call.people.length > 1 ? `${call.people.length} people` : speaker.name}…
          </p>
        </div>
      ) : (
        speaker && (
          <div className="absolute inset-0">
            <VideoTile
              name={speaker.name}
              tone={speaker.tone}
              camera={video && speaker.camera && speaker.network !== 'poor'}
              big
              flush
            />
          </div>
        )
      )}

      {/* header, over a soft gradient */}
      <header
        className={cn(
          'absolute inset-x-0 top-0 flex flex-wrap items-center gap-x-3 gap-y-2 bg-gradient-to-b from-black/70 to-transparent px-5 pt-4 pb-12',
          fade,
        )}
      >
        <GlassIcon label="Back to N-Ops" onClick={() => a.setView('float')}>
          <ArrowLeft size={18} strokeWidth={1.75} />
        </GlassIcon>
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 truncate font-semibold">
            {call.kind === 'panic' && <Siren size={15} className="text-danger" aria-label="Panic call" />}
            {call.title}
          </h2>
          <p className="font-mono text-xs text-white/60">
            {call.state === 'connected' ? `${total} in call · ${clock}` : callStatus(call, clock)}
          </p>
        </div>
        {sharer ? (
          <Chip tone="signal">
            <ScreenShare size={13} strokeWidth={1.75} aria-hidden="true" /> {sharer.name} is sharing
          </Chip>
        ) : call.share?.by === 'me' ? (
          <Chip tone="signal">
            <ScreenShare size={13} strokeWidth={1.75} aria-hidden="true" /> You&apos;re sharing your screen
          </Chip>
        ) : (
          call.transcribing && (
            <Chip>
              <span className="call-blink size-1.5 rounded-full bg-danger" /> Transcribing · started by {call.transcribing.by}
            </Chip>
          )
        )}
        {call.kind === 'panic' && call.panicReason && <Chip tone="danger">Panic · {call.panicReason}</Chip>}
        <span className="ml-auto flex items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white/70 backdrop-blur-xl">
          <QualityBars network={call.people.some((p) => p.network === 'poor' && !p.ringing) ? 'fair' : 'good'} />
          {relayed ? 'Some relayed' : 'Direct'}
        </span>
        {popper.supported && (
          <GlassIcon label="Pop out (Picture-in-Picture)" onClick={() => void popper.popOut()}>
            <PictureInPicture2 size={16} strokeWidth={1.75} />
          </GlassIcon>
        )}
        <GlassIcon label="Minimise call" onClick={() => a.setView('pill')}>
          <Minimize2 size={16} strokeWidth={1.75} />
        </GlassIcon>
      </header>

      {/* hand-over prompts: you asked the sharer, or someone asked you */}
      {(call.handOver?.to === 'me' || askedBy) && (
        <div className="absolute inset-x-0 top-20 flex justify-center px-5">
          {call.handOver?.to === 'me' && (
            <div role="status" className={cn('flex items-center gap-3 rounded-full py-1.5 pr-1.5 pl-4 text-sm', GLASS)}>
              <span className="size-2 shrink-0 rounded-full bg-warning" aria-hidden="true" />
              <span>
                Asked {call.people.find((p) => p.personId === call.handOver!.from)?.name.split(' ')[0] ?? 'the sharer'} to hand
                over the screen · waiting for an answer ({HAND_OVER_MS / 1000} s)
              </span>
              <button type="button" onClick={a.cancelHandOver} className="rounded-full px-3 py-1 font-medium hover:bg-white/10">
                Cancel
              </button>
            </div>
          )}
          {askedBy && (
            <div
              role="alertdialog"
              aria-label="Hand over your screen?"
              className={cn('flex max-w-2xl flex-wrap items-center gap-3 rounded-3xl px-4 py-3 text-sm', GLASS)}
            >
              <CallAvatar name={askedBy.name} tone={askedBy.tone} size={32} />
              <span className="min-w-0 flex-1">
                <b>{askedBy.name.split(' ')[0]}</b> wants to share their screen. Only one screen can be shared at a time. If you
                don&apos;t answer in {HAND_OVER_MS / 1000} s, you keep sharing.
              </span>
              <button
                type="button"
                onClick={a.cancelHandOver}
                className="rounded-full bg-white/10 px-3 py-1.5 font-medium hover:bg-white/20"
              >
                Keep sharing
              </button>
              <button type="button" onClick={a.handOver} className="rounded-full bg-signal px-3 py-1.5 font-semibold text-ink">
                Hand over
              </button>
            </div>
          )}
        </div>
      )}

      {/* who is talking, and captions, just above the filmstrip */}
      <div
        className={cn(
          'pointer-events-none absolute inset-x-0 flex flex-col items-center gap-3 px-[12%] transition-[bottom] duration-300',
          hidden ? 'bottom-36' : 'bottom-52',
        )}
      >
        {call.captions && call.heard.length > 0 && (
          <div
            aria-live="polite"
            className="rounded-2xl bg-black/60 px-5 py-3 text-center text-[15px] leading-7 backdrop-blur-xl"
          >
            {call.heard.slice(-2).map((l, i) => (
              <p key={i}>
                <b className={i === call.heard.slice(-2).length - 1 ? 'text-[#b9b1ff]' : 'text-signal'}>{l.who.split(' ')[0]}:</b>{' '}
                {l.text}
              </p>
            ))}
          </div>
        )}
        {!grid && !call.share && call.state !== 'ringing' && speaker && (
          <span className="flex items-center gap-2 rounded-full bg-black/45 px-3 py-1 text-sm backdrop-blur-xl">
            {!speaker.muted ? (
              <>
                <TalkingBars /> {speaker.name} · speaking
              </>
            ) : (
              <>
                <MicOff size={13} className="text-danger" aria-hidden="true" /> {speaker.name} · muted
              </>
            )}
          </span>
        )}
      </div>

      {/* the filmstrip: four people, you, then "+N" for the rest (opens the grid). Along the bottom under
          the speaker; while a screen is shared, a slim column on the right that fades with the controls */}
      {!grid && (
        <div
          className={cn(
            'absolute flex transition-[bottom,opacity] duration-300',
            call.share
              ? cn('top-1/2 right-4 -translate-y-1/2', fade)
              : cn('inset-x-0 justify-center px-5', hidden ? 'bottom-5' : 'bottom-24'),
          )}
        >
          <div
            className={cn('flex gap-2 p-1', call.share ? 'max-h-[80vh] flex-col overflow-y-auto' : 'max-w-full overflow-x-auto')}
          >
            {shown.map((p) => tile(p, cn(stripSize, 'shrink-0 shadow-xl ring-1 ring-white/10')))}
            <VideoTile
              key="me"
              name={me}
              tone="mint"
              camera={video && call.camera}
              className={cn(stripSize, 'shrink-0 shadow-xl ring-1 ring-white/10')}
              label={<>You{call.muted && <MicOff size={11} className="text-danger" aria-label="muted" />}</>}
            />
            {more > 0 && (
              <button
                type="button"
                onClick={() => setGrid(true)}
                aria-label={`Show everyone (${more} more)`}
                title="Show everyone"
                className={cn(
                  stripSize,
                  'flex shrink-0 flex-col items-center justify-center gap-0.5 rounded-2xl bg-white/10 shadow-xl ring-1 ring-white/10 backdrop-blur-xl transition hover:bg-white/20',
                )}
              >
                <span className={cn('font-semibold', call.share ? 'text-xl' : 'text-2xl')}>+{more}</span>
                <span className="text-xs text-white/60">Show everyone</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* the dock, and People / Transcript on its right */}
      <div className={cn('absolute inset-x-0 bottom-5 flex flex-wrap items-center justify-center gap-2 px-5', fade)}>
        <CallControls call={call} onAdd={onAdd} />
        <div className={cn('flex items-center gap-1.5 rounded-full p-2 md:absolute md:right-5', GLASS)}>
          <ControlButton label={grid ? 'Speaker view' : 'Show everyone'} on={grid} onClick={() => setGrid(!grid)}>
            {grid ? <LayoutPanelTop {...CALL_ICON} /> : <LayoutGrid {...CALL_ICON} />}
          </ControlButton>
          <ControlButton label={`People · ${total}`} on={panel === 'people'} onClick={() => toggle('people')}>
            <UsersRound {...CALL_ICON} />
          </ControlButton>
          <ControlButton label="Transcript" on={panel === 'transcript'} onClick={() => toggle('transcript')}>
            <MessageSquareText {...CALL_ICON} />
          </ControlButton>
        </div>
      </div>

      {/* People / Transcript, a glass sheet on the right */}
      {panel && (
        <aside
          aria-label="Call details"
          className={cn(
            'call-in absolute top-4 right-4 bottom-24 flex w-[min(22rem,calc(100%-2rem))] flex-col rounded-3xl',
            GLASS,
          )}
        >
          <div className="flex items-center gap-2 p-2">
            <div role="tablist" aria-label="Call details" className="flex flex-1 gap-1 rounded-full bg-white/5 p-1">
              {(['people', 'transcript'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={panel === t}
                  onClick={() => setPanel(t)}
                  className={cn(
                    'flex-1 rounded-full px-3 py-1.5 text-sm transition-colors',
                    panel === t ? 'bg-white/15 font-medium text-white' : 'text-white/60 hover:text-white',
                  )}
                >
                  {t === 'people' ? `People · ${total}` : 'Transcript'}
                </button>
              ))}
            </div>
            <button
              type="button"
              aria-label="Close call details"
              title="Close"
              onClick={() => setPanel(null)}
              className="rounded-full p-2 text-white/60 hover:bg-white/10 hover:text-white"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          </div>
          {panel === 'people' ? (
            <ul aria-label="People in the call" className="flex-1 overflow-y-auto px-2 pb-2">
              {[...(speaker ? [speaker] : []), ...others].map((p) => {
                const s = stateOf(p, call, paused(p), starter)
                return (
                  <li key={p.personId} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white/5">
                    <CallAvatar name={p.name} tone={p.tone} size={34} speaking={p.personId === call.speakerId && !p.muted} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-sm font-medium">{p.name}</span>
                      <span className={cn('text-xs', s.tone)}>{s.text}</span>
                    </span>
                    <QualityBars network={p.network} />
                  </li>
                )
              })}
              <li className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-white/5">
                <CallAvatar name={me} tone="mint" size={34} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-sm font-medium">You</span>
                  <span className={cn('text-xs', call.muted ? 'text-danger' : 'text-text-muted')}>
                    {call.muted ? 'Muted' : call.camera ? 'Camera on' : 'Camera off'}
                  </span>
                </span>
                <QualityBars network="good" />
              </li>
              <li className="mt-1">
                <button
                  type="button"
                  onClick={onAdd}
                  className="flex w-full items-center gap-3 rounded-2xl px-2 py-2 text-sm font-medium text-white/60 hover:bg-white/5 hover:text-white"
                >
                  <span className="flex size-[34px] items-center justify-center rounded-full border border-dashed border-white/25">
                    <UserRoundPlus size={15} strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  Add people
                </button>
              </li>
            </ul>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 overflow-y-auto px-4 py-2 text-sm">
                {call.heard.length ? (
                  call.heard.map((l, i) => (
                    <p key={i} className="mb-2">
                      <span className="font-mono text-xs text-text-muted">{l.at}</span> <b>{l.who.split(' ')[0]}:</b> {l.text}
                    </p>
                  ))
                ) : (
                  <p className="text-text-muted">
                    {call.transcribing ? 'Listening…' : 'Not transcribing. Start it and everyone in the call sees that it is on.'}
                  </p>
                )}
              </div>
              <div className="flex flex-col gap-2 border-t border-white/10 p-3 text-xs text-text-muted">
                {call.kind !== 'panic' && (
                  <button
                    type="button"
                    onClick={a.toggleTranscribing}
                    className="self-start rounded-full bg-white/10 px-3 py-1.5 font-medium text-white hover:bg-white/20"
                  >
                    {call.transcribing ? 'Stop transcribing' : 'Start transcribing'}
                  </button>
                )}
                <p>Only people in this call see it. Nothing is kept after the call ends.</p>
              </div>
            </div>
          )}
        </aside>
      )}
    </section>
  )
}
