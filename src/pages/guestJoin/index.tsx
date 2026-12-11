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
 * The public page behind a broadcast's guest link (/live/<code>), outside the admin: a name, the
 * password the host sent separately, and the lobby. Guests only watch, so the browser never asks
 * for their camera or microphone. 5 wrong passwords lock the link for this device for 10 minutes.
 */

import { Captions, Lock, MicOff, ShieldCheck } from 'lucide-react'
import moment from 'moment'
import { useState, type FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { CallAvatar } from '@/components/calls/CallBits'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { NLogo } from '@/components/NLogo'
import { GUEST_LOCK_MIN, GUEST_TRIES } from '@/constants/calls'
import { useGuestBroadcast, useJoinAsGuest } from '@/hooks/useCalls'

export const GuestJoinPage = () => {
  const { code = '' } = useParams()
  const { data: live, isPending } = useGuestBroadcast(code)
  const join = useJoinAsGuest()
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [consent, setConsent] = useState(false)
  const [tried, setTried] = useState(false)
  const [waiting, setWaiting] = useState<string | null>(null)

  const nameError = tried && !name.trim() ? 'Enter your name.' : undefined
  const passwordError = tried && !password.trim() ? 'Enter the password.' : undefined

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (!name.trim() || !password.trim() || !consent) return
    join.mutate({ code, name: name.trim(), password }, { onSuccess: () => setWaiting(name.trim()) })
  }

  return (
    <div className="calls-dark flex min-h-screen flex-col bg-[#070b10] bg-[radial-gradient(#1f2a37_1px,transparent_1px)] [background-size:22px_22px] text-text">
      <header className="flex items-center gap-3 px-8 py-5">
        <NLogo size={28} />
        <span className="font-semibold">{live?.organization ?? 'N-Ops'}</span>
        <span className="text-sm text-text-muted">· live on N-Ops</span>
        <span className="ml-auto hidden items-center gap-1.5 text-xs text-text-muted sm:flex">
          <Lock size={12} aria-hidden="true" /> {window.location.host}/live/{code}
        </span>
      </header>

      <main className="flex flex-1 items-center justify-center p-4">
        {isPending ? (
          <p className="text-text-muted">Opening the broadcast…</p>
        ) : !live ? (
          <section className="max-w-md rounded-2xl border border-[#1f2a37] bg-[#0b1016] p-8 text-center">
            <h1 className="text-2xl font-bold">This link has ended</h1>
            <p className="mt-2 text-sm text-text-muted">
              The broadcast is over, or the link is wrong. Ask the person who invited you for a new one.
            </p>
          </section>
        ) : (
          <section className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#1f2a37] md:grid-cols-2">
            <div className="flex flex-col gap-5 bg-[#05080c] p-9">
              <span className="flex w-fit items-center gap-1.5 rounded-md bg-live px-2.5 py-1 text-xs font-bold tracking-wider text-ink">
                <span className="call-blink size-1.5 rounded-full bg-ink" /> LIVE NOW
              </span>
              <h1 className="text-3xl font-bold">{live.title}</h1>
              <p className="flex items-center gap-2.5 text-text-muted">
                <CallAvatar name={live.host} tone="mint" size={32} />
                Hosted by {live.host} · started {moment(live.startedAt).fromNow()}
              </p>
              <p className="text-sm text-text-muted">
                <b className="text-text">{live.watching}</b> watching
              </p>
              <ul className="flex flex-col gap-3 rounded-xl border border-[#1f2a37] bg-[#0b1016] p-4 text-sm">
                <li className="flex gap-3">
                  <MicOff size={16} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
                  You join to watch. Your camera and microphone stay off, and the browser won&apos;t ask for them.
                </li>
                <li className="flex gap-3">
                  <Captions size={16} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />
                  This broadcast is transcribed. Questions you ask show your name to the hosts.
                </li>
                <li className="flex gap-3">
                  <ShieldCheck size={16} className="mt-0.5 shrink-0 text-signal" aria-hidden="true" />A host lets you in from the
                  lobby.
                </li>
              </ul>
            </div>

            <div className="bg-[#0b1016] p-9">
              {waiting ? (
                <div role="status" className="flex h-full flex-col items-center justify-center gap-4 text-center">
                  <span className="call-ring rounded-full">
                    <CallAvatar name={waiting} tone="grey" size={72} />
                  </span>
                  <h2 className="text-2xl font-semibold">You&apos;re in the lobby</h2>
                  <p className="text-sm text-text-muted">A host will let you in shortly, {waiting}. Keep this page open.</p>
                </div>
              ) : (
                <form noValidate onSubmit={submit} className="flex flex-col gap-4">
                  <h2 className="text-2xl font-semibold">Join as a guest</h2>
                  <FormField id="guest-name" label="Your name" required error={nameError}>
                    <Input
                      id="guest-name"
                      autoComplete="name"
                      maxLength={60}
                      placeholder="As the hosts will see it"
                      value={name}
                      hasError={!!nameError}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </FormField>
                  <FormField id="guest-password" label="Password" required error={passwordError}>
                    <Input
                      id="guest-password"
                      type="password"
                      autoComplete="off"
                      placeholder="From the person who invited you"
                      className="font-mono"
                      value={password}
                      hasError={!!passwordError}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                  </FormField>
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(e) => setConsent(e.target.checked)}
                      className="size-4 accent-signal"
                    />
                    I understand this broadcast is transcribed.
                  </label>
                  {tried && !consent && (
                    <p role="alert" className="-mt-2 text-sm text-danger">
                      Tick the box to join.
                    </p>
                  )}
                  {join.error && (
                    <p role="alert" className="rounded-lg bg-danger/10 px-3 py-2 text-sm text-danger">
                      {join.error.message}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={join.isPending}
                    className="rounded-xl bg-signal py-3 font-semibold text-ink hover:brightness-105 disabled:opacity-60"
                  >
                    {join.isPending ? 'Joining…' : 'Join'}
                  </button>
                  <div className="flex flex-col gap-1.5 rounded-xl border border-[#1f2a37] p-3 text-xs">
                    <span className="flex items-center gap-2">
                      <span className="size-1.5 rounded-full bg-signal" /> Network check: can reach the stream
                    </span>
                    <span className="flex items-center gap-2 text-text-muted">
                      <span className="size-1.5 shrink-0 rounded-full bg-warning" /> Through a relay on port 443 if your network
                      blocks the direct route
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    {GUEST_TRIES} wrong passwords lock this link for you for {GUEST_LOCK_MIN} minutes. The link stops working when
                    the broadcast ends.
                  </p>
                </form>
              )}
            </div>
          </section>
        )}
      </main>
    </div>
  )
}
