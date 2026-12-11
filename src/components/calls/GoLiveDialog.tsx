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
 * Go live: set up a broadcast. One host and up to 4 people on stage; everyone else watches and
 * never sends audio or video. Team only, or team + guests with a link, a password and a lobby.
 * "Open backstage" lets the speakers meet before viewers see anything.
 */

import { useAtom } from 'jotai'
import { Plus, Radio, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { CopyButton } from '@/components/CopyButton'
import { Dialog } from '@/components/Dialog'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Switch } from '@/components/form/Switch'
import { CAPACITY, STAGE_LIMIT } from '@/constants/calls'
import { newGuestPassword, newLinkCode, useCallActions } from '@/hooks/useCallActions'
import { useCallPeople } from '@/hooks/useCalls'
import { goLiveOpenAtom } from '@/store/call'
import type { GoLiveInput } from '@/types/call'
import { cn } from '@/utils/cn'

const QUALITY_LABELS: Record<GoLiveInput['quality'], string> = { '720p': 'Auto · 720p', '360p': '360p', audio: 'Audio only' }

const fresh = (): GoLiveInput => ({
  title: '',
  audience: 'team',
  quality: '720p',
  lobby: true,
  emailCode: false,
  requireName: true,
  maxGuests: 500,
  stage: ['me', 'arjun'],
  captions: true,
  questions: true,
  raiseHand: true,
  chat: false,
})

const Chip = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: string }) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={cn(
      'rounded-full px-3 py-1.5 text-sm font-medium',
      on ? 'bg-signal/15 text-signal' : 'bg-text/[0.06] text-text-muted hover:text-text',
    )}
  >
    {on ? `✓ ${children}` : `${children} off`}
  </button>
)

const GoLiveForm = ({ onDone }: { onDone: () => void }) => {
  const a = useCallActions()
  const { data: people = [] } = useCallPeople()
  const [s, setS] = useState<GoLiveInput>(fresh)
  const [password, setPassword] = useState(newGuestPassword)
  const [code] = useState(newLinkCode)
  const [picking, setPicking] = useState(false)
  const [touched, setTouched] = useState(false)
  const set = <K extends keyof GoLiveInput>(k: K, v: GoLiveInput[K]) => setS((x) => ({ ...x, [k]: v }))
  const guests = s.audience === 'guests'
  const capacity = CAPACITY[s.quality]
  const over = guests && s.maxGuests > capacity
  const link = `${window.location.origin}/live/${code}`
  const titleError = touched && !s.title.trim() ? 'Give the broadcast a title.' : undefined
  const nameOf = (id: string) => (id === 'me' ? 'You' : (people.find((p) => p.personId === id)?.name ?? id))
  const toneOf = (id: string) => (id === 'me' ? 'mint' : (people.find((p) => p.personId === id)?.tone ?? 'grey'))

  const submit = () => {
    setTouched(true)
    if (!s.title.trim()) return
    a.openBackstage(s, password, code)
    onDone()
  }

  return (
    <div className="grid gap-6 md:grid-cols-[1fr_22rem]">
      <div className="flex flex-col gap-4">
        <FormField id="live-title" label="Title" required error={titleError}>
          <Input
            id="live-title"
            autoFocus
            value={s.title}
            maxLength={80}
            placeholder="Release v2.5 walkthrough"
            hasError={!!titleError}
            onChange={(e) => set('title', e.target.value)}
          />
        </FormField>

        <fieldset>
          <legend className="mb-1.5 text-sm text-text-muted">Who can watch</legend>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['team', 'Team only', 'Signed-in N-Ops users'],
                ['guests', 'Team + guests', 'Outsiders join with link + password'],
              ] as const
            ).map(([v, label, hint]) => (
              <label
                key={v}
                className={cn(
                  'cursor-pointer rounded-xl border px-3 py-2.5 has-[:focus-visible]:outline-2',
                  s.audience === v
                    ? v === 'guests'
                      ? 'border-live/50 bg-live/10'
                      : 'border-signal/50 bg-signal/10'
                    : 'border-border',
                )}
              >
                <input
                  type="radio"
                  name="live-audience"
                  className="sr-only"
                  checked={s.audience === v}
                  onChange={() => set('audience', v)}
                />
                <span className="block text-sm font-semibold text-text">{label}</span>
                <span className="block text-xs text-text-muted">{hint}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {guests && (
          <section aria-label="Guest security" className="flex flex-col gap-3 rounded-xl border border-border p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-text">
              <ShieldCheck size={15} className="text-signal" aria-hidden="true" /> Guest security
            </h3>
            <div className="flex items-center gap-2">
              <span className="w-28 text-sm text-text">Password</span>
              <span
                className="flex-1 rounded-md border border-border bg-surface-raised px-3 py-1.5 font-mono tracking-wider text-text"
                aria-label="Guest password"
              >
                {password}
              </span>
              <button
                type="button"
                onClick={() => setPassword(newGuestPassword())}
                className="rounded-md border border-border px-3 py-1.5 text-sm text-text hover:bg-text/[0.05]"
              >
                New one
              </button>
            </div>
            <Switch
              label="Hold guests in a lobby"
              description="You or a co-host admit them, one by one or all at once"
              checked={s.lobby}
              onChange={(e) => set('lobby', e.target.checked)}
            />
            <Switch
              label="Ask guests for an email code"
              description="Only addresses at domains you allow can join"
              checked={s.emailCode}
              onChange={(e) => set('emailCode', e.target.checked)}
            />
            <Switch
              label="Guests must give a name"
              description="Shown to hosts next to every question they ask"
              checked={s.requireName}
              onChange={(e) => set('requireName', e.target.checked)}
            />
            <label className="flex items-center justify-between gap-3 text-sm text-text">
              Most guests at once
              <input
                type="number"
                min={1}
                max={10_000}
                value={s.maxGuests}
                onChange={(e) => set('maxGuests', Math.max(1, Number(e.target.value) || 1))}
                className="w-28 rounded-md border border-border bg-surface-raised px-3 py-1.5 text-right font-mono text-text"
              />
            </label>
          </section>
        )}

        <div>
          <p className="mb-1.5 text-sm text-text-muted">On stage (up to {STAGE_LIMIT})</p>
          <div className="flex flex-wrap items-center gap-2">
            {s.stage.map((id) => (
              <span key={id} className="flex items-center gap-1.5 rounded-full bg-text/[0.06] py-1 pr-3 pl-1 text-sm text-text">
                <CallAvatar name={nameOf(id)} tone={toneOf(id)} size={24} />
                {nameOf(id)} · {id === 'me' ? 'host' : 'co-host'}
                {id !== 'me' && (
                  <button
                    type="button"
                    aria-label={`Take ${nameOf(id)} off stage`}
                    onClick={() =>
                      set(
                        'stage',
                        s.stage.filter((x) => x !== id),
                      )
                    }
                    className="ml-1 text-text-muted hover:text-text"
                  >
                    ×
                  </button>
                )}
              </span>
            ))}
            {s.stage.length < STAGE_LIMIT &&
              (picking ? (
                <select
                  autoFocus
                  aria-label="Add speaker"
                  defaultValue=""
                  onBlur={() => setPicking(false)}
                  onChange={(e) => {
                    if (e.target.value) set('stage', [...s.stage, e.target.value])
                    setPicking(false)
                  }}
                  className="rounded-full border border-border bg-surface-raised px-3 py-1.5 text-sm text-text"
                >
                  <option value="">Pick a speaker…</option>
                  {people
                    .filter((p) => !s.stage.includes(p.personId))
                    .map((p) => (
                      <option key={p.personId} value={p.personId}>
                        {p.name}
                      </option>
                    ))}
                </select>
              ) : (
                <button
                  type="button"
                  onClick={() => setPicking(true)}
                  className="flex items-center gap-1 rounded-full border border-dashed border-border px-3 py-1.5 text-sm font-medium text-signal"
                >
                  <Plus size={14} aria-hidden="true" /> Add speaker
                </button>
              ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Chip on={s.captions} onClick={() => set('captions', !s.captions)}>
            Captions + transcript
          </Chip>
          <Chip on={s.questions} onClick={() => set('questions', !s.questions)}>
            Questions (Q&A)
          </Chip>
          <Chip on={s.raiseHand} onClick={() => set('raiseHand', !s.raiseHand)}>
            Raise hand · team only
          </Chip>
          <Chip on={s.chat} onClick={() => set('chat', !s.chat)}>
            Chat
          </Chip>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <section aria-label="Video quality for viewers" className="rounded-xl border border-border p-4">
          <h3 className="mb-2 text-sm font-semibold text-text">Video quality for viewers</h3>
          <div role="radiogroup" aria-label="Video quality" className="grid grid-cols-3 gap-1 rounded-lg bg-surface-raised p-1">
            {(Object.keys(QUALITY_LABELS) as GoLiveInput['quality'][]).map((q) => (
              <button
                key={q}
                type="button"
                role="radio"
                aria-checked={s.quality === q}
                onClick={() => set('quality', q)}
                className={cn(
                  'rounded-md py-1.5 text-xs font-medium',
                  s.quality === q ? 'bg-text/10 text-text' : 'text-text-muted hover:text-text',
                )}
              >
                {QUALITY_LABELS[q]}
              </button>
            ))}
          </div>
          <p className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-text">~{capacity.toLocaleString('en')}</span>
            <span className="text-sm text-text-muted">viewers this server can carry</span>
          </p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-text/10">
            <div
              className={cn('h-full rounded-full', over ? 'bg-warning' : 'bg-signal')}
              style={{ width: `${Math.min(100, ((guests ? s.maxGuests : 120) / capacity) * 100)}%` }}
            />
          </div>
          {over && (
            <p className="mt-2 text-xs text-warning">
              Your {s.maxGuests.toLocaleString('en')}-guest limit is above what this server can carry at this quality. Pick 360p
              or audio only, or lower the limit. Viewers past the limit get a &ldquo;Full&rdquo; page with an audio-only seat if
              one is free.
            </p>
          )}
          <p className="mt-2 text-xs text-text-muted">
            Estimate from this server: 8 media workers (roughly 500 streams each), 1 Gbit/s uplink, TURN on the same box.
          </p>
        </section>

        {guests && (
          <section aria-label="Guest invite" className="rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold text-text">Guest invite</h3>
            <p className="mt-1 font-mono text-sm break-all text-text">{link}</p>
            <p className="mt-1 text-xs text-text-muted">Send the password separately. The link dies when the broadcast ends.</p>
            <div className="mt-3 flex gap-2">
              <CopyButton text={link} label="Copy link" />
              <CopyButton text={password} label="Copy password" />
            </div>
          </section>
        )}

        <button
          type="button"
          onClick={submit}
          className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-live py-3.5 font-semibold text-ink hover:brightness-105"
        >
          <Radio size={17} aria-hidden="true" /> Open backstage
        </button>
        <p className="text-center text-xs text-text-muted">
          Speakers meet backstage first. Viewers see &ldquo;Starting soon&rdquo; until you press Go live.
        </p>
      </div>
    </div>
  )
}

export const GoLiveDialog = () => {
  const [open, setOpen] = useAtom(goLiveOpenAtom)
  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      size="xl"
      title="Go live"
      description="One host, up to 4 people on stage, everyone else watches. Viewers never send audio or video."
    >
      {open && <GoLiveForm onDone={() => setOpen(false)} />}
    </Dialog>
  )
}
