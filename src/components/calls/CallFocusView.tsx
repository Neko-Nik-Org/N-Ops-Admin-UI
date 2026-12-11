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
 * The call expanded to the whole window: the active speaker big, the rest as thumbnails (six
 * videos on the web, everyone else "video paused"), captions, and People / Transcript. With a
 * screen shared, the screen takes the stage. Only one screen per call: others ask to share.
 */

import { ChevronLeft, MicOff, Minimize2, MonitorUp, Plus, Siren } from 'lucide-react'
import { useState } from 'react'
import { CallAvatar, QualityBars, TalkingBars, VideoTile } from '@/components/calls/CallBits'
import { CallControls } from '@/components/calls/CallControls'
import { HAND_OVER_MS, VIDEOS_SHOWN } from '@/constants/calls'
import { SHARED_SCREEN } from '@/data/mockCalls'
import { useCallActions, useMyName } from '@/hooks/useCallActions'
import type { ActiveCall, CallParticipant } from '@/types/call'
import { callStatus } from '@/utils/calls'
import { cn } from '@/utils/cn'
import { useCallClock } from '@/hooks/useCallClock'

const LEVEL_CLASS = { INFO: 'text-signal', WARN: 'text-warning', ERROR: 'text-danger' } as const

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

export const CallFocusView = ({ call, onAdd }: { call: ActiveCall; onAdd: () => void }) => {
  const a = useCallActions()
  const me = useMyName()
  const clock = useCallClock(call.connectedAt)
  const [tab, setTab] = useState<'people' | 'transcript'>('people')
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

  const thumb = (p: CallParticipant, className: string) => (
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
          {p.name}
          {call.share?.by === p.personId && ' · sharing'}
          {p.muted && <MicOff size={11} className="text-danger" aria-label="muted" />}
        </>
      }
    />
  )
  const meTile = (className: string) => (
    <VideoTile
      key="me"
      name={me}
      tone="mint"
      camera={video && call.camera}
      className={className}
      label={<>You{call.muted && <MicOff size={11} className="text-danger" aria-label="muted" />}</>}
    />
  )

  return (
    <section aria-label={`${call.title} call`} className="calls-dark fixed inset-0 z-[45] flex flex-col bg-[#070b10] text-text">
      <header className="flex flex-wrap items-center gap-3 px-6 py-3">
        <button type="button" onClick={() => a.setView('float')} className="flex items-center gap-1 text-sm hover:text-signal">
          <ChevronLeft size={16} aria-hidden="true" /> Back to N-Ops
        </button>
        <span className="h-8 w-px bg-[#1f2a37]" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 truncate font-semibold">
            {call.kind === 'panic' && <Siren size={15} className="text-danger" aria-label="Panic call" />}
            {call.title}
          </h2>
          <p className="font-mono text-xs text-text-muted">
            {call.state === 'connected' ? `${total} in call · ${clock}` : callStatus(call, clock)}
          </p>
        </div>
        {sharer ? (
          <span className="flex items-center gap-1.5 rounded-full border border-signal/40 bg-signal/10 px-3 py-1 text-xs font-medium text-signal">
            <MonitorUp size={13} aria-hidden="true" /> {sharer.name} is sharing
          </span>
        ) : call.share?.by === 'me' ? (
          <span className="flex items-center gap-1.5 rounded-full border border-signal/40 bg-signal/10 px-3 py-1 text-xs font-medium text-signal">
            <MonitorUp size={13} aria-hidden="true" /> You&apos;re sharing your screen
          </span>
        ) : (
          call.transcribing && (
            <span className="flex items-center gap-1.5 rounded-full bg-[#1a2430] px-3 py-1 text-xs font-medium">
              <span className="call-blink size-1.5 rounded-full bg-danger" /> Transcribing · started by {call.transcribing.by}
            </span>
          )
        )}
        {call.kind === 'panic' && call.panicReason && (
          <span className="rounded-full bg-danger/15 px-3 py-1 text-xs font-semibold text-danger">
            Panic · {call.panicReason}
          </span>
        )}
        <span className="ml-auto flex items-center gap-2 text-xs text-text-muted">
          <QualityBars network={call.people.some((p) => p.network === 'poor' && !p.ringing) ? 'fair' : 'good'} />
          {relayed ? 'Some relayed' : 'Direct'}
        </span>
        <button
          type="button"
          aria-label="Minimise call"
          title="Minimise to the top bar"
          onClick={() => a.setView('pill')}
          className="rounded-md p-1.5 hover:bg-text/10"
        >
          <Minimize2 size={17} />
        </button>
      </header>

      {/* hand-over prompts: you asked the sharer, or someone asked you */}
      {call.handOver?.to === 'me' && (
        <div
          role="status"
          className="mx-6 mb-2 flex items-center gap-3 rounded-xl border border-warning/40 bg-warning/10 px-4 py-2 text-sm"
        >
          <span className="flex-1">
            Asked {call.people.find((p) => p.personId === call.handOver!.from)?.name.split(' ')[0] ?? 'the sharer'} to hand over
            the screen · waiting for an answer ({HAND_OVER_MS / 1000} s)
          </span>
          <button type="button" onClick={a.cancelHandOver} className="rounded-full px-3 py-1 font-medium hover:bg-text/10">
            Cancel
          </button>
        </div>
      )}
      {askedBy && (
        <div
          role="alertdialog"
          aria-label="Hand over your screen?"
          className="mx-6 mb-2 flex flex-wrap items-center gap-3 rounded-xl border border-signal/40 bg-signal/10 px-4 py-2 text-sm"
        >
          <span className="flex-1">
            <b>{askedBy.name.split(' ')[0]}</b> wants to share their screen. Only one screen can be shared at a time. If you
            don&apos;t answer in {HAND_OVER_MS / 1000} s, you keep sharing.
          </span>
          <button type="button" onClick={a.cancelHandOver} className="rounded-full bg-[#1a2430] px-3 py-1 font-medium">
            Keep sharing
          </button>
          <button type="button" onClick={a.handOver} className="rounded-full bg-signal px-3 py-1 font-semibold text-ink">
            Hand over
          </button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 gap-4 px-5 pb-2">
        {call.share ? (
          <>
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-[#1f2a37] bg-[#0b1016]">
              <div className="flex items-center gap-2 border-b border-[#1f2a37] px-4 py-2 font-mono text-xs text-text-muted">
                <span aria-hidden="true" className="flex gap-1.5">
                  <span className="size-2.5 rounded-full bg-text/20" />
                  <span className="size-2.5 rounded-full bg-text/20" />
                  <span className="size-2.5 rounded-full bg-text/20" />
                </span>
                {call.share.by === 'me' ? 'Your screen' : SHARED_SCREEN.title}
                {call.share.by !== 'me' && (
                  <button
                    type="button"
                    onClick={a.stopShare}
                    className="ml-auto rounded px-2 py-0.5 text-text-muted hover:bg-text/10 hover:text-text"
                  >
                    Stop their share
                  </button>
                )}
              </div>
              {call.share.by === 'me' ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-3 text-sm text-text-muted">
                  <MonitorUp size={36} aria-hidden="true" />
                  Everyone in the call sees your screen.
                  <button
                    type="button"
                    onClick={a.shareScreen}
                    className="rounded-full bg-danger px-4 py-1.5 font-semibold text-ink"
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
            <div className="hidden w-52 shrink-0 flex-col gap-2 overflow-y-auto md:flex">
              {[...call.people]
                .sort((x, y) => Number(y.personId === call.share!.by) - Number(x.personId === call.share!.by))
                .slice(0, 4)
                .map((p) => thumb(p, 'h-28 shrink-0'))}
              {meTile('h-28 shrink-0')}
              {call.people.length > 4 && (
                <p className="rounded-xl bg-[#121a24] py-2.5 text-center text-xs text-text-muted">
                  +{call.people.length - 4} more · audio
                </p>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 flex-col gap-3">
              {speaker && (
                <div className="relative min-h-0 flex-1">
                  {call.state === 'ringing' ? (
                    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl bg-[#0b1016]">
                      <span className="call-ring rounded-full">
                        <CallAvatar name={speaker.name} tone={speaker.tone} size={112} />
                      </span>
                      <p className="text-text-muted">
                        Ringing {call.people.length > 1 ? `${call.people.length} people` : speaker.name}…
                      </p>
                    </div>
                  ) : (
                    <VideoTile
                      name={speaker.name}
                      tone={speaker.tone}
                      camera={video && speaker.camera && speaker.network !== 'poor'}
                      speaking={!speaker.muted}
                      big
                      className="h-full"
                      label={
                        !speaker.muted ? (
                          <>
                            <TalkingBars /> {speaker.name} · speaking
                          </>
                        ) : (
                          `${speaker.name} · muted`
                        )
                      }
                    />
                  )}
                  {call.captions && call.heard.length > 0 && (
                    <div
                      aria-live="polite"
                      className="absolute inset-x-[12%] bottom-5 rounded-xl bg-black/75 px-4 py-3 text-[15px] leading-7"
                    >
                      {call.heard.slice(-2).map((l, i) => (
                        <p key={i}>
                          <b className={i === call.heard.slice(-2).length - 1 ? 'text-[#b9b1ff]' : 'text-signal'}>
                            {l.who.split(' ')[0]}:
                          </b>{' '}
                          {l.text}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-2 overflow-x-auto pb-1">
                {others.map((p) => thumb(p, 'h-28 w-36 shrink-0'))}
                {meTile('h-28 w-36 shrink-0')}
              </div>
            </div>

            <aside className="hidden w-[19rem] shrink-0 flex-col rounded-2xl border border-[#1f2a37] bg-[#0b1016] lg:flex">
              <div role="tablist" aria-label="Call details" className="flex gap-1 border-b border-[#1f2a37] px-3">
                {(['people', 'transcript'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={tab === t}
                    onClick={() => setTab(t)}
                    className={cn(
                      'border-b-2 px-3 py-3 text-sm',
                      tab === t ? 'border-signal font-semibold' : 'border-transparent text-text-muted hover:text-text',
                    )}
                  >
                    {t === 'people' ? `People · ${total}` : 'Transcript'}
                  </button>
                ))}
              </div>
              {tab === 'people' ? (
                <ul aria-label="People in the call" className="flex-1 overflow-y-auto p-2">
                  {[...(speaker ? [speaker] : []), ...others].map((p) => {
                    const s = stateOf(p, call, paused(p), starter)
                    return (
                      <li key={p.personId} className="flex items-center gap-3 rounded-lg px-2 py-2">
                        <CallAvatar name={p.name} tone={p.tone} size={34} speaking={p.personId === call.speakerId && !p.muted} />
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-medium">{p.name}</span>
                          <span className={cn('text-xs', s.tone)}>{s.text}</span>
                        </span>
                        <QualityBars network={p.network} />
                      </li>
                    )
                  })}
                  <li className="flex items-center gap-3 rounded-lg px-2 py-2">
                    <CallAvatar name={me} tone="mint" size={34} />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="text-sm font-medium">You</span>
                      <span className={cn('text-xs', call.muted ? 'text-danger' : 'text-text-muted')}>
                        {call.muted ? 'Muted' : call.camera ? 'Camera on' : 'Camera off'}
                      </span>
                    </span>
                    <QualityBars network="good" />
                  </li>
                  <li className="mt-2">
                    <button
                      type="button"
                      onClick={onAdd}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#1f2a37] py-2.5 text-sm font-semibold text-signal hover:bg-signal/5"
                    >
                      <Plus size={15} aria-hidden="true" /> Add people
                    </button>
                  </li>
                </ul>
              ) : (
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex-1 overflow-y-auto p-4 text-sm">
                    {call.heard.length ? (
                      call.heard.map((l, i) => (
                        <p key={i} className="mb-2">
                          <span className="font-mono text-xs text-text-muted">{l.at}</span> <b>{l.who.split(' ')[0]}:</b> {l.text}
                        </p>
                      ))
                    ) : (
                      <p className="text-text-muted">
                        {call.transcribing
                          ? 'Listening…'
                          : 'Not transcribing. Start it and everyone in the call sees that it is on.'}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 border-t border-[#1f2a37] p-3 text-xs text-text-muted">
                    {call.kind !== 'panic' && (
                      <button
                        type="button"
                        onClick={a.toggleTranscribing}
                        className="self-start rounded-full bg-[#1a2430] px-3 py-1.5 font-medium text-text hover:bg-[#223040]"
                      >
                        {call.transcribing ? 'Stop transcribing' : 'Start transcribing'}
                      </button>
                    )}
                    <p>Only people in this call see it. Nothing is kept after the call ends.</p>
                  </div>
                </div>
              )}
            </aside>
          </>
        )}
      </div>

      <div className="py-4">
        <CallControls call={call} onAdd={onAdd} />
      </div>
    </section>
  )
}
