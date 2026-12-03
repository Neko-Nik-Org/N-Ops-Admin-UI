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
 * Sharing in My vault: the chips a row shows (people, public link, or "Only you") and the Share
 * dialog, which adds people in the org and turns a public link on, with an optional password,
 * expiry and download switch.
 */

import { Link2, Users, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { Input } from '@/components/form/Input'
import {
  useSetPersonRole,
  useShareWithPerson,
  useStopSharing,
  useUnshareWithPerson,
  useUpdateShareLink,
} from '@/hooks/useMyVault'
import { useAtomValue } from 'jotai'
import { currentUserAtom } from '@/store/session'
import type { LinkExpiry, LinkPatch, ShareKind, ShareRole, ShareTarget, Sharing } from '@/types/myVault'
import { EXPIRY_LABEL, initials, shareSummary, suggestLinkPassword } from './sharing'
import { cn } from '@/utils/cn'
import { linkPasswordError } from '@/validation/myVault'
import { copyText } from '@/pages/vault/listing'

/** The Sharing cell of a row: a violet chip for people, a green one for a public link, or "Only you". */
export const SharingChips = ({ sharing }: { sharing: Sharing }) => {
  const s = shareSummary(sharing)
  return (
    <span className="flex flex-wrap gap-1.5">
      {s.people && (
        <span className="inline-flex h-5.5 items-center gap-1 rounded-full bg-accent-secondary/15 px-2 text-[11px] font-semibold text-accent-secondary">
          <Users size={11} aria-hidden="true" />
          {s.people}
        </span>
      )}
      {s.link && (
        <span className="inline-flex h-5.5 items-center gap-1 rounded-full bg-signal/15 px-2 text-[11px] font-semibold text-signal">
          <Link2 size={11} aria-hidden="true" />
          {s.link}
        </span>
      )}
      {s.private && <span className="text-xs text-text-muted">Only you</span>}
    </span>
  )
}

const KIND_LABEL: Record<ShareKind, string> = {
  folder: 'Folder · everything inside it is shared too',
  file: 'File',
  note: 'Note',
}

/** An on/off switch drawn like the design's: a pill with a sliding knob. */
const Toggle = ({ on, label, onChange }: { on: boolean; label: string; onChange: () => void }) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    aria-label={label}
    onClick={onChange}
    className={cn('relative h-6 w-10 shrink-0 rounded-full transition-colors', on ? 'bg-signal' : 'bg-border-strong')}
  >
    <span
      aria-hidden="true"
      className={cn('absolute top-[3px] size-[18px] rounded-full bg-white transition-[left]', on ? 'left-[19px]' : 'left-[3px]')}
    />
  </button>
)

const RoleSelect = ({
  value,
  onChange,
  label,
  small,
}: {
  value: ShareRole
  onChange: (role: ShareRole) => void
  label: string
  small?: boolean
}) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value as ShareRole)}
    aria-label={label}
    className={cn(
      'rounded-md border border-border bg-ink/40 px-2 font-semibold text-text',
      small ? 'h-7.5 text-xs' : 'h-9.5 text-sm',
    )}
  >
    <option value="view">Can view</option>
    <option value="edit">Can edit</option>
  </select>
)

const ShareForm = ({
  target,
  name,
  sharing,
  onClose,
}: {
  target: ShareTarget
  name: string
  sharing: Sharing
  onClose: () => void
}) => {
  const user = useAtomValue(currentUserAtom)
  const share = useShareWithPerson()
  const setRole = useSetPersonRole()
  const unshare = useUnshareWithPerson()
  const updateLink = useUpdateShareLink()
  const stop = useStopSharing()
  const [query, setQuery] = useState('')
  const [role, setRoleDraft] = useState<ShareRole>('view')
  const [error, setError] = useState('')
  const link = sharing.link
  const [password, setPassword] = useState(link?.password ?? '')
  const [pwError, setPwError] = useState('')

  const run = async (p: Promise<unknown>) => {
    try {
      await p
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  const patchLink = (patch: LinkPatch) => run(updateLink.mutateAsync({ target, patch }))

  const add = async (e: FormEvent) => {
    e.preventDefault()
    try {
      const next = await share.mutateAsync({ target, query, role })
      const added = next.people[next.people.length - 1]
      setQuery('')
      if (added) toast.success(`${added.name} can now open ${name}.`)
    } catch (err) {
      setError((err as Error).message)
    }
  }
  const commitPassword = () => {
    if (link && password !== link.password) patchLink({ password })
  }
  const done = () => {
    const err = link?.on ? linkPasswordError(link.passwordOn, password) : ''
    if (err) return setPwError(err)
    commitPassword()
    onClose()
  }

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="People in your org" className="flex flex-col gap-2.5">
        <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">People in your org</span>
        <form onSubmit={add} noValidate className="flex gap-2">
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setError('')
            }}
            aria-label="Name or email"
            placeholder="Add a name or email"
            autoComplete="off"
            hasError={!!error}
            className="min-w-0 flex-1"
          />
          <RoleSelect value={role} onChange={setRoleDraft} label="Access" />
          <LoadingButton type="submit" loading={share.isPending}>
            Add
          </LoadingButton>
        </form>
        {error && (
          <p role="alert" className="text-xs text-danger">
            {error}
          </p>
        )}
        <div className="overflow-hidden rounded-xl border border-border [&>*+*]:border-t [&>*+*]:border-border/70">
          <div className="flex items-center gap-2.5 px-3 py-2.5">
            <span className="flex size-7.5 shrink-0 items-center justify-center rounded-full bg-accent-secondary/15 text-[11px] font-bold text-accent-secondary">
              {initials(user?.displayName ?? 'You')}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm font-semibold text-text">{user?.displayName ?? 'You'} (you)</span>
              {user?.primaryEmail && <span className="truncate text-xs text-text-muted">{user.primaryEmail}</span>}
            </span>
            <span className="text-xs text-text-muted">Owner</span>
          </div>
          {sharing.people.map((p) => (
            <div key={p.userId} className="flex items-center gap-2.5 px-3 py-2.5">
              <span className="flex size-7.5 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-text-muted">
                {initials(p.name)}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold text-text">{p.name}</span>
                <span className="truncate text-xs text-text-muted">{p.email}</span>
              </span>
              <RoleSelect
                small
                value={p.role}
                label={`Access for ${p.name}`}
                onChange={(r) => run(setRole.mutateAsync({ target, userId: p.userId, role: r }))}
              />
              <button
                type="button"
                aria-label={`Remove ${p.name}`}
                title="Remove"
                onClick={() => run(unshare.mutateAsync({ target, userId: p.userId }))}
                className="flex size-7.5 items-center justify-center rounded-md text-text-muted hover:bg-text/[0.07] hover:text-text"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Public link" className="flex flex-col gap-3 rounded-xl border border-border bg-ink/40 p-3.5">
        <div className="flex items-center gap-3">
          <span className="flex size-8.5 shrink-0 items-center justify-center rounded-lg bg-signal/15 text-signal">
            <Link2 size={17} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-sm font-semibold text-text">Public link</span>
            <span className="text-xs text-text-muted">
              {link?.on
                ? `Anyone with the link${link.passwordOn ? ' and the password' : ''} can open it, even outside your org.`
                : 'Off. Only you and the people above can open it.'}
            </span>
          </span>
          <Toggle on={!!link?.on} label="Public link" onChange={() => patchLink({ on: !link?.on })} />
        </div>
        {link?.on && (
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <span className="flex h-9.5 min-w-0 flex-1 items-center truncate rounded-md border border-border bg-surface-raised px-2.5 font-mono text-sm text-text">
                {link.url}
              </span>
              <LoadingButton
                variant="secondary"
                onClick={() => {
                  copyText(link.url, 'the link')
                  if (link.passwordOn) toast.info('Send the password separately.')
                }}
              >
                Copy link
              </LoadingButton>
            </div>
            <label className="flex items-center gap-2 text-sm text-text">
              <input
                type="checkbox"
                checked={link.passwordOn}
                onChange={() => {
                  setPwError('')
                  patchLink({ passwordOn: !link.passwordOn })
                }}
                className="size-4 accent-[var(--color-signal)]"
              />
              Require a password
            </label>
            {link.passwordOn && (
              <div className="-mt-1 flex flex-col gap-1.5 pl-6">
                <div className="flex gap-2">
                  <Input
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value)
                      setPwError('')
                    }}
                    onBlur={commitPassword}
                    aria-label="Link password"
                    placeholder="Set a password"
                    autoComplete="off"
                    hasError={!!pwError}
                    className="min-w-0 flex-1 font-mono"
                  />
                  <LoadingButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const pw = suggestLinkPassword()
                      setPassword(pw)
                      setPwError('')
                      patchLink({ password: pw })
                    }}
                  >
                    Generate
                  </LoadingButton>
                </div>
                {pwError && (
                  <p role="alert" className="text-xs text-danger">
                    {pwError}
                  </p>
                )}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-4">
              <label className="flex items-center gap-2 text-sm text-text">
                Expires
                <select
                  value={link.expires}
                  onChange={(e) => patchLink({ expires: e.target.value as LinkExpiry })}
                  className="h-8 rounded-md border border-border bg-surface-raised px-1.5 text-xs font-semibold text-text"
                >
                  <option value="never">Never</option>
                  <option value="1d">In 1 day</option>
                  <option value="7d">In 7 days</option>
                  <option value="30d">In 30 days</option>
                </select>
              </label>
              {target.kind !== 'note' && (
                <label className="flex items-center gap-2 text-sm text-text">
                  <input
                    type="checkbox"
                    checked={link.allowDownload}
                    onChange={() => patchLink({ allowDownload: !link.allowDownload })}
                    className="size-4 accent-[var(--color-signal)]"
                  />
                  Allow download
                </label>
              )}
            </div>
            <span className="text-xs text-text-muted">
              {link.views ? `Opened ${link.views} ${link.views === 1 ? 'time' : 'times'}` : 'Not opened yet'} ·{' '}
              {EXPIRY_LABEL[link.expires]}. Every open is in the audit log.
            </span>
          </div>
        )}
      </section>

      <div className="flex items-center gap-2">
        {(sharing.people.length > 0 || !!link?.on) && (
          <LoadingButton
            variant="ghost"
            className="border border-danger/40 text-danger"
            loading={stop.isPending}
            onClick={async () => {
              await run(stop.mutateAsync(target))
              toast.success(`${name} is private again. The old link stops working.`)
              onClose()
            }}
          >
            Stop sharing
          </LoadingButton>
        )}
        <span className="flex-1" />
        <LoadingButton onClick={done}>Done</LoadingButton>
      </div>
    </div>
  )
}

/** Shares a folder, file or note of My vault. `sharing` is read live from the vault's contents. */
export const ShareDialog = ({
  target,
  name,
  sharing,
  onClose,
}: {
  target: ShareTarget | null
  name: string
  sharing: Sharing | null
  onClose: () => void
}) => (
  <Dialog
    open={!!target && !!sharing}
    title={`Share ${name}`}
    description={target ? KIND_LABEL[target.kind] : undefined}
    onClose={onClose}
  >
    {target && sharing && (
      <ShareForm key={`${target.kind}:${target.id}`} target={target} name={name} sharing={sharing} onClose={onClose} />
    )}
  </Dialog>
)
