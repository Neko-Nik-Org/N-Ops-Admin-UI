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
 * Send a panic call: who, a backup who rings at 45 s, why (they see it before answering), an
 * optional note and where you are. Hold the button 1.5 s to send, so it can't go by accident.
 * Then the delivery view: every device ringing, through silent mode, until someone answers.
 */

import { useAtom } from 'jotai'
import { Monitor, Siren, Smartphone, Tablet, X } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'react-toastify'
import { CallAvatar } from '@/components/calls/CallBits'
import { Dialog } from '@/components/Dialog'
import { PANIC_BACKUP_S, PANIC_HOLD_MS, SIM } from '@/constants/calls'
import { pageTrail } from '@/constants/routes'
import { useCallActions } from '@/hooks/useCallActions'
import { useCallPeople, usePanicCallsLeft, useSendPanicCall } from '@/hooks/useCalls'
import { panicDialogAtom } from '@/store/call'
import { PANIC_REASONS, type PanicReason } from '@/types/call'
import { cn } from '@/utils/cn'
import { useCallClock, useElapsed } from '@/hooks/useCallClock'

interface Sent {
  callId: string
  auditId: number
  personId: string
  backupId: string | null
  reason: PanicReason
  note: string
  at: number
}

const Delivery = ({ sent, onCancel }: { sent: Sent; onCancel: () => void }) => {
  const { data: people = [] } = useCallPeople()
  const clock = useCallClock(sent.at)
  const elapsed = useElapsed(sent.at)
  const who = people.find((p) => p.personId === sent.personId)
  const backup = people.find((p) => p.personId === sent.backupId)
  const first = who?.name.split(' ')[0] ?? 'They'
  const left = Math.max(0, PANIC_BACKUP_S - elapsed)
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <span className="call-ring rounded-full">{who && <CallAvatar name={who.name} tone={who.tone} size={84} />}</span>
      <div>
        <p className="text-xl font-semibold text-text">Panic call sent</p>
        <p className="text-sm text-text-muted">{first} can&apos;t miss this one. You&apos;ll join the moment they answer.</p>
      </div>
      <p className="font-mono text-sm text-danger">
        Ringing {who?.name} · {clock}
      </p>
      <p className="text-sm text-text">
        <b className="text-danger">{sent.reason}</b>
        {sent.note && ` · ${sent.note}`}
      </p>
      <ul aria-label="Devices" className="w-full divide-y divide-border rounded-xl border border-border text-left text-sm">
        <li className="flex items-center gap-3 px-4 py-2.5">
          <Smartphone size={16} aria-hidden="true" className="text-text-muted" />
          <span className="flex-1 text-text">iPhone · N-Ops app</span>
          <span className="text-danger">Ringing · through silent mode</span>
        </li>
        <li className="flex items-center gap-3 px-4 py-2.5">
          <Monitor size={16} aria-hidden="true" className="text-text-muted" />
          <span className="flex-1 text-text">Web admin · Chrome</span>
          <span className="text-danger">Ringing · full-screen alert</span>
        </li>
        <li className="flex items-center gap-3 px-4 py-2.5">
          <Tablet size={16} aria-hidden="true" className="text-text-muted" />
          <span className="flex-1 text-text">Android tablet</span>
          <span className="text-text-muted">Delivered · not ringing yet</span>
        </li>
      </ul>
      <p className="text-sm text-text-muted">
        {left > 0
          ? `No answer in 0:${String(left).padStart(2, '0')} → ${backup ? `${backup.name} rings too, and ` : ''}${first} rings again.`
          : `${backup ? `${backup.name} is ringing too. ` : ''}${first} rings again every 2 min, 3 times.`}
      </p>
      <p className="text-xs text-text-muted">Audit log #{sent.auditId}</p>
      <button
        type="button"
        onClick={onCancel}
        className="rounded-full border border-border px-5 py-2 text-sm font-medium text-text hover:bg-text/[0.06]"
      >
        Cancel panic
      </button>
    </div>
  )
}

export const PanicDialog = () => {
  const [dialog, setDialog] = useAtom(panicDialogAtom)
  const { data: people = [] } = useCallPeople()
  const { pathname } = useLocation()
  const send = useSendPanicCall()
  const a = useCallActions()
  const left = usePanicCallsLeft()
  const [personIds, setPersonIds] = useState<string[]>([])
  const [backupId, setBackupId] = useState<string | null>(null)
  const [reason, setReason] = useState<PanicReason>('Prod down')
  const [note, setNote] = useState('')
  const [attach, setAttach] = useState(true)
  const [adding, setAdding] = useState('')
  const [holding, setHolding] = useState(false)
  const [sent, setSent] = useState<Sent | null>(null)
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null)
  const open = !!dialog

  const trail = pageTrail(pathname)
  const where = dialog?.where ?? (trail.length ? trail.join(' › ') : null)

  // a fresh form each time it opens
  useEffect(() => {
    if (!dialog) return
    setPersonIds(dialog.personIds)
    setBackupId(null)
    setReason('Prod down')
    setNote('')
    setAttach(true)
    setSent(null)
  }, [dialog])

  // sample data: they answer and you join the call
  useEffect(() => {
    if (!sent) return
    const t = setTimeout(() => {
      a.panicAnswered(sent.personId, sent.reason, sent.callId)
      setDialog(null)
    }, SIM.panicAnswer)
    return () => clearTimeout(t)
    // a.panicAnswered changes every render; the timer is per sent call
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, setDialog])

  useEffect(() => () => void (hold.current && clearTimeout(hold.current)), [])

  const close = () => {
    if (hold.current) clearTimeout(hold.current)
    setHolding(false)
    setDialog(null)
  }

  const chosen = personIds.map((id) => people.find((p) => p.personId === id)).filter((p) => !!p)
  const backupChoices = people.filter((p) => !personIds.includes(p.personId))
  const backup = backupId ?? backupChoices[0]?.personId ?? null
  const ready = chosen.length > 0 && (reason !== 'Other' || note.trim().length > 0) && left > 0 && !send.isPending

  const fire = () => {
    setHolding(false)
    send.mutate(
      { personIds, backupId: backup, reason, note: note.trim(), where: attach ? where : null },
      {
        onSuccess: (r) => setSent({ ...r, personId: personIds[0]!, backupId: backup, reason, note: note.trim(), at: Date.now() }),
        onError: (e) => toast.error(e instanceof Error ? e.message : 'The panic call did not go through.'),
      },
    )
  }
  const startHold = () => {
    if (!ready || hold.current) return
    setHolding(true)
    hold.current = setTimeout(() => {
      hold.current = null
      fire()
    }, PANIC_HOLD_MS)
  }
  const stopHold = () => {
    if (!hold.current) return
    clearTimeout(hold.current)
    hold.current = null
    setHolding(false)
  }
  const onKey = (e: KeyboardEvent, down: boolean) => {
    if (e.key !== ' ' && e.key !== 'Enter') return
    e.preventDefault()
    if (down && !e.repeat) startHold()
    if (!down) stopHold()
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title="Panic call"
      description={sent ? undefined : "For when it can't wait. It rings through silent mode."}
    >
      {sent ? (
        <Delivery
          sent={sent}
          onCancel={() => {
            toast.info('Panic call cancelled.')
            close()
          }}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <div>
            <p className="mb-1.5 text-sm font-semibold text-text">Who</p>
            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface-raised p-2">
              {chosen.map((p) => (
                <span
                  key={p.personId}
                  className="flex items-center gap-1.5 rounded-full bg-text/[0.07] py-1 pr-1.5 pl-1 text-sm text-text"
                >
                  <CallAvatar name={p.name} tone={p.tone} size={22} />
                  {p.name}
                  <button
                    type="button"
                    aria-label={`Remove ${p.name}`}
                    onClick={() => setPersonIds((l) => l.filter((x) => x !== p.personId))}
                    className="rounded-full p-0.5 text-text-muted hover:text-text"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              <select
                aria-label="Add someone"
                value={adding}
                onChange={(e) => {
                  if (e.target.value) setPersonIds((l) => [...l, e.target.value])
                  setAdding('')
                }}
                className="min-w-32 flex-1 bg-transparent py-1 text-sm text-text-muted"
              >
                <option value="">Add someone…</option>
                {people
                  .filter((p) => !personIds.includes(p.personId))
                  .map((p) => (
                    <option key={p.personId} value={p.personId}>
                      {p.name}
                    </option>
                  ))}
              </select>
            </div>
            <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-text-muted">
              If nobody answers in <b className="font-mono text-text">{PANIC_BACKUP_S} s</b>, also ring
              <select
                aria-label="Backup person"
                value={backup ?? ''}
                onChange={(e) => setBackupId(e.target.value || null)}
                className="rounded-md border border-border bg-surface-raised px-2 py-1 text-sm text-text"
              >
                {backupChoices.map((p) => (
                  <option key={p.personId} value={p.personId}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold text-text">Why (they see this before they answer)</legend>
            <div className="flex flex-wrap gap-2">
              {PANIC_REASONS.map((r) => (
                <label
                  key={r}
                  className={cn(
                    'cursor-pointer rounded-full border px-3.5 py-1.5 text-sm font-medium has-[:focus-visible]:outline-2',
                    reason === r ? 'border-danger/60 bg-danger/15 text-danger' : 'border-border text-text hover:bg-text/[0.04]',
                  )}
                >
                  <input
                    type="radio"
                    name="panic-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="sr-only"
                  />
                  {r}
                </label>
              ))}
            </div>
          </fieldset>

          <input
            aria-label="What's wrong"
            placeholder={reason === 'Other' ? "What's wrong? (needed for Other)" : "What's wrong? (optional)"}
            value={note}
            maxLength={140}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-xl border border-border bg-surface-raised px-3 py-2.5 text-sm text-text placeholder:text-text-muted"
          />
          {where && (
            <label className="flex items-center gap-2 text-sm text-text-muted">
              <input type="checkbox" checked={attach} onChange={(e) => setAttach(e.target.checked)} className="accent-danger" />
              Attach where I am: <span className="font-mono text-text">{where}</span>
            </label>
          )}

          <button
            type="button"
            disabled={!ready}
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onKeyDown={(e) => onKey(e, true)}
            onKeyUp={(e) => onKey(e, false)}
            aria-describedby="panic-hold-hint"
            className="relative h-14 overflow-hidden rounded-xl bg-danger/15 font-semibold text-danger select-none disabled:opacity-50"
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 bg-danger/35"
              style={{ width: holding ? '100%' : '0%', transition: holding ? `width ${PANIC_HOLD_MS}ms linear` : 'none' }}
            />
            <span className="relative flex items-center justify-center gap-2">
              <Siren size={18} aria-hidden="true" />
              {send.isPending ? 'Sending…' : holding ? 'Keep holding…' : 'Hold to send panic call'}
            </span>
          </button>
          <p id="panic-hold-hint" className="text-xs text-text-muted">
            {left > 0
              ? `Rings every device ${chosen[0]?.name.split(' ')[0] ?? 'they'} use${chosen.length ? 's' : ''}, loudly, even on silent or Do not disturb. Transcribed and logged in the Audit log. For anything less urgent, use a normal call. ${left} of 3 left this hour.`
              : "You've sent 3 panic calls in the last hour. Use a normal call, or ask an admin."}
          </p>
        </div>
      )}
    </Dialog>
  )
}
