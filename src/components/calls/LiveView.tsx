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
 * The broadcast you host or watch, over the whole window. Hosts: backstage, then live, with the
 * lobby, raised hands, questions and server load beside the stage. Viewers: the stage, captions,
 * questions with votes and (team only) raise hand. Viewers never send audio or video.
 */

import { useAtomValue } from 'jotai'
import { Captions, Hand, Lock, LockOpen, Mic, MicOff, ScreenShare, ScreenShareOff, ThumbsUp, Video, VideoOff } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { CallAvatar, VideoTile } from '@/components/calls/CallBits'
import { ControlButton, ControlDock } from '@/components/calls/CallControls'
import { CAPACITY, CALL_ICON } from '@/constants/calls'
import { useCallActions, useMyName } from '@/hooks/useCallActions'
import { useCallPeople } from '@/hooks/useCalls'
import { liveSessionAtom } from '@/store/call'
import type { LiveSession } from '@/types/call'
import { cn } from '@/utils/cn'
import { useCallClock } from '@/hooks/useCallClock'

const ago = (since: number) => {
  const s = Math.max(1, Math.round((Date.now() - since) / 1_000))
  return s < 60 ? `${s} s` : `${Math.round(s / 60)} min`
}

const Card = ({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) => (
  <section aria-label={title} className="rounded-2xl border border-border bg-surface p-4">
    <div className="mb-2 flex items-center justify-between gap-2">
      <h3 className="font-semibold">{title}</h3>
      {action}
    </div>
    {children}
  </section>
)

const Meter = ({ label, value, pct }: { label: string; value: string; pct: number }) => (
  <div className="mb-2.5">
    <div className="flex justify-between text-sm">
      <span>{label}</span>
      <span className="font-mono text-xs">{value}</span>
    </div>
    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-text/10">
      <div className={cn('h-full rounded-full', pct >= 70 ? 'bg-warning' : 'bg-signal')} style={{ width: `${pct}%` }} />
    </div>
  </div>
)

const Questions = ({ live, canVote }: { live: LiveSession; canVote: boolean }) => {
  const a = useCallActions()
  const [text, setText] = useState('')
  const sorted = [...live.questions].sort((x, y) => y.votes - x.votes)
  return (
    <Card title={`Questions · ${live.questions.length}`}>
      <ul className="flex flex-col gap-2.5">
        {sorted.map((q) => (
          <li key={q.questionId} className="flex gap-3">
            <button
              type="button"
              disabled={!canVote}
              aria-pressed={q.voted ?? false}
              aria-label={`${q.votes} votes. ${q.voted ? 'Remove your vote' : 'Vote for this question'}`}
              onClick={() => a.vote(q.questionId)}
              className={cn(
                'flex w-11 shrink-0 flex-col items-center rounded-lg py-1 text-sm font-semibold',
                q.voted ? 'bg-signal/15 text-signal' : 'bg-text/[0.08]',
                canVote && 'hover:bg-text/[0.12]',
              )}
            >
              {canVote && <ThumbsUp size={11} aria-hidden="true" />}
              {q.votes}
              <span className="text-[9px] font-normal text-text-muted">votes</span>
            </button>
            <span className="min-w-0 text-sm">
              {q.text}
              <span className="block text-xs text-text-muted">
                {q.guest ? 'Guest' : 'Team'} · {q.by}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {canVote && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            if (!text.trim()) return
            a.ask(text)
            setText('')
          }}
        >
          <input
            aria-label="Ask a question"
            placeholder="Ask a question"
            value={text}
            maxLength={200}
            onChange={(e) => setText(e.target.value)}
            className="min-w-0 flex-1 rounded-lg border border-border bg-ink px-3 py-1.5 text-sm"
          />
          <button type="submit" className="rounded-lg bg-signal px-3 text-sm font-semibold text-ink">
            Ask
          </button>
        </form>
      )}
    </Card>
  )
}

export const LiveView = () => {
  const live = useAtomValue(liveSessionAtom)
  const a = useCallActions()
  const me = useMyName()
  const { data: people = [] } = useCallPeople()
  const clock = useCallClock(live?.startedAt ?? null)
  const [mic, setMic] = useState(true)
  const [cam, setCam] = useState(true)
  const [captions, setCaptions] = useState(true)
  if (!live) return null

  const host = live.role === 'host'
  const isLive = live.state === 'live'
  const guests = live.setup.audience === 'guests'
  const person = (id: string) => people.find((p) => p.personId === id)
  const stage = live.setup.stage
  const capacity = CAPACITY[live.setup.quality]
  const load = Math.min(99, Math.round((live.watching / (capacity * 1.67)) * 100))

  return (
    <section aria-label={`Broadcast: ${live.title}`} className="calls-dark fixed inset-0 z-[45] flex flex-col bg-ink text-text">
      <header className="flex flex-wrap items-center gap-3 px-5 py-3">
        {isLive ? (
          <span className="flex items-center gap-2 rounded-full bg-live px-3 py-1 font-mono text-xs font-bold text-ink">
            <span className="call-blink size-1.5 rounded-full bg-ink" /> LIVE {clock}
          </span>
        ) : (
          <span className="rounded-full bg-text/[0.08] px-3 py-1 font-mono text-xs font-bold text-text-muted">BACKSTAGE</span>
        )}
        <h2 className="truncate text-lg font-semibold">{live.title}</h2>
        <span className="text-sm text-text-muted">
          {isLive ? (
            <>
              <b className="text-text">{live.watching}</b> watching
              {guests ? ` · ${live.guests} guests · ${live.watching - live.guests} team` : ''}
            </>
          ) : (
            'Viewers see “Starting soon” until you go live'
          )}
        </span>
        <span className="ml-auto flex flex-wrap gap-2">
          {host && guests && (
            <>
              <button
                type="button"
                onClick={a.toggleLock}
                className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-sm hover:bg-text/[0.06]"
              >
                {live.locked ? <LockOpen size={14} aria-hidden="true" /> : <Lock size={14} aria-hidden="true" />}
                {live.locked ? 'Unlock room' : 'Lock room'}
              </button>
              <button
                type="button"
                onClick={a.rotatePassword}
                className="rounded-full border border-border px-3 py-1.5 text-sm hover:bg-text/[0.06]"
              >
                New password
              </button>
            </>
          )}
          {host && !isLive && (
            <button
              type="button"
              onClick={a.goLiveNow}
              className="rounded-full bg-live px-4 py-1.5 text-sm font-semibold text-ink hover:brightness-110"
            >
              Go live
            </button>
          )}
          <button
            type="button"
            onClick={a.endBroadcast}
            className="rounded-full bg-danger px-4 py-1.5 text-sm font-semibold text-ink hover:brightness-110"
          >
            {host ? (isLive ? 'End broadcast' : 'Cancel') : 'Leave'}
          </button>
        </span>
      </header>
      {live.locked && (
        <p className="mx-5 mb-2 rounded-lg bg-warning/10 px-3 py-1.5 text-sm text-warning">
          Room locked: no new guests can join. People already in stay.
        </p>
      )}

      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 pb-4 lg:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="relative flex min-h-[22rem] flex-1 gap-3 rounded-2xl border border-border bg-surface p-4">
            <div className="relative min-w-0 flex-1">
              {live.sharing && host ? (
                <div className="p-8">
                  <p className="font-mono text-xs font-semibold tracking-widest text-signal uppercase">What&apos;s new</p>
                  <p className="mt-3 max-w-xl text-4xl font-bold">{live.title}</p>
                  <div className="mt-8 grid grid-cols-3 gap-4">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-28 rounded-xl border border-border bg-surface-raised" />
                    ))}
                  </div>
                  <span className="absolute bottom-0 left-0 rounded bg-black/55 px-2 py-0.5 text-xs">
                    Your screen · everyone sees this
                  </span>
                </div>
              ) : (
                <VideoTile
                  name={host ? me : (person(stage[0] ?? '')?.name ?? 'Host')}
                  tone={host ? 'mint' : (person(stage[0] ?? '')?.tone ?? 'violet')}
                  camera={host ? cam : true}
                  speaking
                  big
                  className="h-full min-h-[18rem]"
                  label={host ? 'You · host' : `${person(stage[0] ?? '')?.name ?? 'Host'} · host`}
                />
              )}
              {captions && live.caption && (
                <p aria-live="polite" className="absolute inset-x-[10%] bottom-8 rounded-xl bg-black/75 px-4 py-2.5 text-[15px]">
                  <b className="text-signal">{live.caption.who === 'You' ? me : live.caption.who}:</b> {live.caption.text}
                </p>
              )}
            </div>
            <div className="flex w-48 shrink-0 flex-col gap-2">
              {stage
                .filter((id) => (host ? id !== 'me' || live.sharing : id !== stage[0]))
                .map((id) => {
                  const p = id === 'me' ? null : person(id)
                  return (
                    <div key={id} className="relative">
                      <VideoTile
                        name={p?.name ?? me}
                        tone={p?.tone ?? 'mint'}
                        camera={id === 'me' ? cam : true}
                        speaking={id === 'me'}
                        className="h-28"
                        label={id === 'me' ? 'You · host' : `${p?.name ?? id} · ${host ? 'co-host' : 'on stage'}`}
                      />
                      {host && id !== 'me' && (
                        <button
                          type="button"
                          onClick={() => a.takeOffStage(id)}
                          className="absolute top-1.5 right-1.5 rounded bg-black/60 px-1.5 py-0.5 text-[10px] hover:bg-black/80"
                        >
                          Off stage
                        </button>
                      )}
                    </div>
                  )
                })}
            </div>
          </div>

          <div className="flex justify-center">
            <ControlDock label="Broadcast controls">
              {host ? (
                <>
                  <ControlButton label={mic ? 'Mute microphone' : 'Unmute microphone'} off={!mic} onClick={() => setMic(!mic)}>
                    {mic ? <Mic {...CALL_ICON} /> : <MicOff {...CALL_ICON} />}
                  </ControlButton>
                  <ControlButton label={cam ? 'Turn camera off' : 'Turn camera on'} off={!cam} onClick={() => setCam(!cam)}>
                    {cam ? <Video {...CALL_ICON} /> : <VideoOff {...CALL_ICON} />}
                  </ControlButton>
                  <ControlButton
                    wide
                    label={live.sharing ? 'Stop sharing' : 'Share your screen'}
                    onClick={a.toggleLiveShare}
                    on={live.sharing}
                  >
                    {live.sharing ? <ScreenShareOff {...CALL_ICON} /> : <ScreenShare {...CALL_ICON} />}
                  </ControlButton>
                </>
              ) : (
                live.setup.raiseHand && (
                  <ControlButton
                    wide
                    label={live.handRaised ? 'Lower hand' : 'Raise hand'}
                    on={live.handRaised}
                    onClick={a.raiseHand}
                  >
                    <Hand {...CALL_ICON} />
                  </ControlButton>
                )
              )}
              {live.setup.captions && (
                <ControlButton
                  label={captions ? 'Hide captions' : 'Show captions'}
                  on={captions}
                  onClick={() => setCaptions(!captions)}
                >
                  <Captions {...CALL_ICON} />
                </ControlButton>
              )}
            </ControlDock>
          </div>
          {!host && (
            <p className="text-center text-xs text-text-muted">
              You&apos;re watching: no camera or microphone is used. Encrypted to your server.
            </p>
          )}
        </div>

        <div className="flex w-full shrink-0 flex-col gap-3 lg:w-[21rem]">
          {host && guests && live.setup.lobby && (
            <Card
              title={`Lobby · ${live.lobby.length} waiting`}
              action={
                live.lobby.length > 0 && (
                  <button
                    type="button"
                    onClick={() => a.admit(live.lobby.map((g) => g.guestId))}
                    className="rounded-lg bg-signal px-3 py-1 text-sm font-semibold text-ink"
                  >
                    Admit all
                  </button>
                )
              }
            >
              <ul className="flex flex-col gap-2">
                {live.lobby.map((g) => (
                  <li key={g.guestId} className="flex items-center gap-2.5">
                    <CallAvatar name={g.name} tone="grey" size={30} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 text-sm">
                        {g.name}{' '}
                        <span className="rounded bg-text/[0.08] px-1 text-[9px] font-semibold text-text-muted">GUEST</span>
                      </span>
                      <span className="block truncate text-xs text-text-muted">
                        {g.from} · waiting {ago(g.since)}
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => a.deny(g.guestId)}
                      className="px-1.5 text-sm text-text-muted hover:text-text"
                    >
                      Deny
                    </button>
                    <button
                      type="button"
                      onClick={() => a.admit([g.guestId])}
                      className="rounded-md border border-border px-2 py-0.5 text-sm font-medium text-signal"
                    >
                      Admit
                    </button>
                  </li>
                ))}
                {!live.lobby.length && <li className="text-sm text-text-muted">Nobody waiting.</li>}
              </ul>
            </Card>
          )}

          {host && live.setup.raiseHand && (
            <Card title={`Raised hands · ${live.hands.length}`}>
              <ul className="flex flex-col gap-2">
                {live.hands.map((h) => {
                  const p = person(h.personId)
                  if (!p) return null
                  return (
                    <li key={h.personId} className="flex items-center gap-2.5">
                      <CallAvatar name={p.name} tone={p.tone} size={30} />
                      <span className="flex-1 text-sm">
                        {p.name} · {ago(h.since)}
                      </span>
                      <button
                        type="button"
                        onClick={() => a.bringOnStage(h.personId)}
                        className="rounded-md border border-border px-2 py-0.5 text-sm font-medium text-signal"
                      >
                        Bring on stage
                      </button>
                    </li>
                  )
                })}
                {!live.hands.length && (
                  <li className="text-sm text-text-muted">
                    {isLive ? 'No hands up.' : 'Team viewers can raise a hand once you are live.'}
                  </li>
                )}
              </ul>
            </Card>
          )}

          {live.setup.questions && <Questions live={live} canVote={!host} />}

          {host && (
            <Card title="Server load">
              <Meter label="Media workers (8)" value={`${load}%`} pct={load} />
              <Meter label="Uplink" value={`${((load / 100) * 0.91).toFixed(2)} / 1 Gbit/s`} pct={Math.round(load * 0.91)} />
              <Meter
                label="TURN relays"
                value={`${Math.round(live.watching * 0.045)} viewers`}
                pct={Math.min(100, Math.round(live.watching * 0.014))}
              />
              <p className={cn('text-xs', load >= 70 ? 'text-warning' : 'text-text-muted')}>
                {load >= 90
                  ? 'Over 90%: the room shows Full to new guests.'
                  : load >= 70
                    ? 'Over 70%: new guests start at 360p. At 90% the room shows Full to new guests.'
                    : 'At 70% new guests start at 360p; at 90% the room shows Full.'}
              </p>
            </Card>
          )}
        </div>
      </div>
    </section>
  )
}
