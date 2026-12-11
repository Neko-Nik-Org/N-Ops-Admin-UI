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
 * A panic call ringing you: a full-screen red takeover that rings through silent mode and Do not
 * disturb. Declining needs a one-tap reason, which the caller sees right away.
 */

import { useAtomValue } from 'jotai'
import { MapPin, Phone, Siren } from 'lucide-react'
import { useEffect, useState } from 'react'
import { CallAvatar } from '@/components/calls/CallBits'
import { PANIC_BACKUP_S } from '@/constants/calls'
import { useCallActions } from '@/hooks/useCallActions'
import { incomingPanicAtom } from '@/store/call'
import { useCallClock, useElapsed } from '@/hooks/useCallClock'

const DECLINE_REASONS = ["Can't right now, ring the backup", 'Driving', 'Calling you back in 2 min'] as const

/** A short two-tone alarm while it rings, if the browser allows sound; silent where it doesn't. */
const useAlarm = (on: boolean) => {
  useEffect(() => {
    if (!on || import.meta.env.MODE === 'test') return
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    let ctx: AudioContext | null = null
    try {
      ctx = new Ctx()
    } catch {
      return
    }
    const beep = () => {
      if (!ctx || ctx.state !== 'running') return
      ;[0, 0.25].forEach((at, i) => {
        const o = ctx!.createOscillator()
        const g = ctx!.createGain()
        o.frequency.value = i ? 660 : 880
        g.gain.setValueAtTime(0.08, ctx!.currentTime + at)
        g.gain.exponentialRampToValueAtTime(0.0001, ctx!.currentTime + at + 0.22)
        o.connect(g).connect(ctx!.destination)
        o.start(ctx!.currentTime + at)
        o.stop(ctx!.currentTime + at + 0.24)
      })
    }
    ctx.resume().catch(() => undefined)
    beep()
    const t = setInterval(beep, 1_500)
    return () => {
      clearInterval(t)
      ctx?.close().catch(() => undefined)
    }
  }, [on])
}

export const PanicTakeover = () => {
  const panic = useAtomValue(incomingPanicAtom)
  const a = useCallActions()
  const [declining, setDeclining] = useState(false)
  const clock = useCallClock(panic?.since ?? null)
  const elapsed = useElapsed(panic?.since ?? null)
  useAlarm(!!panic)
  if (!panic) return null
  const left = Math.max(0, PANIC_BACKUP_S - elapsed)
  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-label={`Panic call from ${panic.from}`}
      className="calls-dark call-alarm fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 bg-[#2a0710] p-6 text-center text-text"
    >
      <span className="flex items-center gap-2 rounded-full bg-danger/20 px-3 py-1 text-xs font-bold tracking-wider text-danger uppercase">
        <Siren size={14} aria-hidden="true" /> Panic call · {panic.reason}
      </span>
      <span className="call-ring rounded-full">
        <CallAvatar name={panic.from} tone="violet" size={112} />
      </span>
      <div>
        <h2 className="text-3xl font-bold">{panic.from} needs you now</h2>
        {panic.note && <p className="mt-2 text-lg text-text">&ldquo;{panic.note}&rdquo;</p>}
        {panic.where && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-text-muted">
            <MapPin size={14} aria-hidden="true" /> {panic.where}
          </p>
        )}
        <p className="mt-3 font-mono text-sm text-text-muted">
          Ringing {clock} · {left > 0 ? `${panic.backup} rings too in ${left} s` : `${panic.backup} is ringing too`}
        </p>
      </div>

      {declining ? (
        <div className="flex w-full max-w-md flex-col gap-2" role="group" aria-label="Why can't you answer?">
          <p className="text-sm text-text-muted">{panic.from} sees your reason right away.</p>
          {DECLINE_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setDeclining(false)
                a.declinePanic(r)
              }}
              className="rounded-xl border border-danger/40 bg-ink/40 px-4 py-3 text-left font-medium hover:bg-ink/60"
            >
              {r}
            </button>
          ))}
          <button type="button" onClick={() => setDeclining(false)} className="py-2 text-sm text-text-muted hover:text-text">
            Back
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            autoFocus
            onClick={a.answerPanic}
            className="flex items-center gap-2 rounded-full bg-signal px-10 py-4 text-lg font-bold text-ink hover:brightness-105"
          >
            <Phone size={22} aria-hidden="true" /> Answer now
          </button>
          <button type="button" onClick={() => setDeclining(true)} className="text-sm text-text-muted underline hover:text-text">
            Can&apos;t answer
          </button>
        </div>
      )}
      <p className="max-w-md text-xs text-text-muted">
        Panic calls ring through silent mode and Do not disturb. This call is transcribed and logged in the Audit log.
      </p>
    </div>
  )
}
