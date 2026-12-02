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
 * One module of a policy (Files, Logs, Services…): a collapsible card with an Off / Allowed / Needs
 * approval choice per action, bulk buttons for the change actions, and the module's always-on rules.
 * Files and Logs also set their allowed folders.
 */

import { ChevronDown, ShieldCheck, X } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/Badge'
import { Input } from '@/components/form/Input'
import { ACTION_STATES, type PolicyModule } from '@/constants/serverPolicy'
import type { ActionState, ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { actionState, checkAllowedPath, countActions } from '@/utils/serverPolicy'

const COLUMN_TONE: Record<ActionState, string> = {
  off: 'accent-text-muted',
  allowed: 'accent-signal',
  approval: 'accent-accent-secondary',
}

/** A list of allowed paths with remove buttons and an "add" form. */
const PathList = ({
  id,
  title,
  addLabel,
  buttonLabel,
  example,
  note,
  paths,
  onChange,
}: {
  id: string
  title: string
  addLabel: string
  buttonLabel: string
  example: string
  note?: string
  paths: readonly string[]
  onChange: (paths: string[]) => void
}) => {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  return (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold text-text">{title}</span>
      <ul aria-label={title} className="flex flex-wrap gap-1.5">
        {paths.map((p) => (
          <li
            key={p}
            className="flex items-center gap-1 rounded-md border border-border bg-ink py-0.5 pr-1 pl-2 font-mono text-xs text-text"
          >
            {p}
            <button
              type="button"
              aria-label={`Remove ${p}`}
              onClick={() => onChange(paths.filter((x) => x !== p))}
              className="rounded p-0.5 text-text-muted hover:bg-surface-raised hover:text-danger"
            >
              <X size={12} />
            </button>
          </li>
        ))}
        {!paths.length && <li className="text-xs text-text-muted">None yet.</li>}
      </ul>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          const res = checkAllowedPath(value, paths, example)
          setError(res.error)
          if (res.error) return
          onChange([...paths, res.path])
          setValue('')
        }}
      >
        <label htmlFor={id} className="sr-only">
          {addLabel}
        </label>
        <Input
          id={id}
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
          placeholder={example}
          spellCheck={false}
          autoComplete="off"
          hasError={!!error}
          className="max-w-72 py-1.5 font-mono"
        />
        <button type="submit" className="n-btn n-btn--secondary n-btn--sm">
          <span className="n-btn__label">{buttonLabel}</span>
        </button>
      </form>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
      {note && <span className="text-xs text-text-muted">{note}</span>}
    </div>
  )
}

/** Allowed / approval / off proportions as a thin bar. */
export const CountBar = ({ counts }: { counts: { allowed: number; approval: number; off: number } }) => (
  <span aria-hidden="true" className="flex h-1.5 w-full max-w-60 overflow-hidden rounded-full bg-border">
    <span className="bg-signal" style={{ flexGrow: counts.allowed }} />
    <span className="bg-accent-secondary" style={{ flexGrow: counts.approval }} />
    <span style={{ flexGrow: counts.off }} />
  </span>
)

export const ModuleCard = ({
  module: m,
  draft,
  open,
  onToggle,
  onChange,
}: {
  module: PolicyModule
  draft: ServerPolicySettings
  open: boolean
  onToggle: () => void
  onChange: (next: Partial<ServerPolicySettings>) => void
}) => {
  const counts = countActions(draft, [m])
  const changeActions = m.actions.filter((a) => !a.view)
  const setAction = (key: string, v: ActionState) => onChange({ actions: { ...draft.actions, [`${m.key}.${key}`]: v } })
  const setChanges = (v: ActionState) =>
    onChange({ actions: { ...draft.actions, ...Object.fromEntries(changeActions.map((a) => [`${m.key}.${a.key}`, v])) } })
  const Icon = m.icon
  const panelId = `mod-${m.key}-panel`

  return (
    <section id={`mod-${m.key}`} aria-label={m.name} className="scroll-mt-20 rounded-xl border border-border bg-surface-raised">
      <div className="flex flex-wrap items-center gap-3 px-5 py-4">
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={open}
          aria-controls={panelId}
          className="flex min-w-0 flex-[1_1_20rem] items-center gap-3 text-left"
        >
          <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-text-muted">
            <Icon size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-baseline gap-2">
              <span className="font-semibold text-text">{m.name}</span>
              <span className="text-xs text-text-muted">
                {counts.allowed} allowed · {counts.approval} approval · {counts.off} off
              </span>
            </span>
            <span className="text-xs text-text-muted">{m.description}</span>
            <CountBar counts={counts} />
          </span>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={cn('shrink-0 text-text-muted transition-transform', open && 'rotate-180')}
          />
        </button>
        {changeActions.length > 0 && (
          <div role="group" aria-label={`Set every change action in ${m.name}`} className="flex items-center gap-1 text-xs">
            <span className="mr-1 text-text-muted">All changes</span>
            {(['off', 'approval', 'allowed'] as const).map((v) => {
              const all = changeActions.every((a) => actionState(draft, m, a.key) === v)
              return (
                <button
                  key={v}
                  type="button"
                  aria-pressed={all}
                  onClick={() => setChanges(v)}
                  className={cn(
                    'rounded-md border border-border px-2 py-1 font-semibold',
                    all ? 'bg-ink text-text' : 'text-text-muted hover:text-text',
                  )}
                >
                  {v === 'off' ? 'Off' : v === 'approval' ? 'Approval' : 'Allowed'}
                </button>
              )
            })}
          </div>
        )}
      </div>

      {open && (
        <div id={panelId} className="flex flex-col gap-4 border-t border-border px-5 py-4">
          <table aria-label={`${m.name} actions`} className="w-full text-sm">
            <thead>
              <tr className="text-[11px] tracking-wider text-text-muted uppercase">
                <th className="pb-2 text-left font-semibold">Action</th>
                {ACTION_STATES.map((s) => (
                  <th key={s.value} className="w-24 pb-2 text-center font-semibold">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {m.actions.map((a) => {
                const st = actionState(draft, m, a.key)
                return (
                  <tr key={a.key} className="border-t border-border">
                    <td className="py-2 pr-3">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="text-text">{a.label}</span>
                        <Badge tone={a.view ? 'neutral' : 'warning'}>{a.view ? 'View' : 'Change'}</Badge>
                      </span>
                    </td>
                    {ACTION_STATES.map((s) => (
                      <td key={s.value} className="py-2 text-center">
                        <input
                          type="radio"
                          name={`pv-${m.key}.${a.key}`}
                          checked={st === s.value}
                          onChange={() => setAction(a.key, s.value)}
                          aria-label={`${a.label}: ${s.label}`}
                          className={cn('size-4 cursor-pointer', COLUMN_TONE[s.value])}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>

          {m.key === 'files' && (
            <div className="grid gap-4 rounded-lg border border-border bg-ink/40 p-4 md:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pv-file-user" className="text-sm font-semibold text-text">
                  Run file actions as
                </label>
                <Input
                  id="pv-file-user"
                  value={draft.fileUser}
                  onChange={(e) => onChange({ fileUser: e.target.value })}
                  spellCheck={false}
                  autoComplete="off"
                  className="max-w-60 py-1.5 font-mono"
                />
                <span className="text-xs text-text-muted">
                  One fixed OS user for every file action. Files it can't open stay blocked.
                </span>
              </div>
              <PathList
                id="pv-new-folder"
                title="Allowed folders"
                addLabel="Add an allowed folder"
                buttonLabel="Add folder"
                example="/opt/app"
                paths={draft.folders}
                onChange={(folders) => onChange({ folders })}
              />
            </div>
          )}

          {m.key === 'logs' && (
            <div className="grid gap-4 rounded-lg border border-border bg-ink/40 p-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <span className="text-sm font-semibold text-text">"Read logs" covers all of these</span>
                <ul className="flex flex-wrap gap-1.5">
                  {[
                    'Read a log',
                    'Live tail, like tail -f',
                    'Live tail + grep filter',
                    'Grep search',
                    'Search across multiple files',
                  ].map((t) => (
                    <li key={t}>
                      <Badge>{t}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
              <PathList
                id="pv-new-log-path"
                title="Allowed log paths"
                addLabel="Add an allowed log path"
                buttonLabel="Add path"
                example="/var/log/nginx"
                note="A folder or a single file. journald is always included."
                paths={draft.logPaths}
                onChange={(logPaths) => onChange({ logPaths })}
              />
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Always on · set by N-Ops</span>
            <ul className="flex flex-col gap-1">
              {m.safety.map((t) => (
                <li key={t} className="flex items-start gap-2 text-xs text-text-muted">
                  <ShieldCheck size={13} aria-hidden="true" className="mt-px shrink-0 text-signal" />
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  )
}
