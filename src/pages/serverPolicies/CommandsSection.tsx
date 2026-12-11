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

/** A policy's Commands card: block all / selected / allow all, and per-command allow + approval. */

import { SquareTerminal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CommandTemplate } from '@/components/CommandTemplate'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Switch } from '@/components/form/Switch'
import { ROUTES } from '@/constants/routes'
import { COMMAND_MODES } from '@/constants/serverPolicy'
import type { Command } from '@/types/command'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { commandAllowed, commandNeedsApproval } from '@/utils/serverPolicy'

type CommandSettings = Pick<ServerPolicySettings, 'commandMode' | 'commands'>

export const CommandsSection = ({
  draft,
  commands,
  onChange,
  locked,
  error,
}: {
  draft: CommandSettings
  /** The library's commands. */
  commands: readonly Command[]
  onChange: (next: Partial<CommandSettings>) => void
  /** Why the commands can't be changed here; shown above them. Every control is off when set. */
  locked?: string
  /** Why the policy's commands couldn't be loaded. */
  error?: string
}) => {
  const allowed = commands.filter((c) => commandAllowed(draft, c))
  const needApproval = allowed.filter((c) => commandNeedsApproval(draft, c))
  const rule = (id: number) => draft.commands[id] ?? { allow: false, approval: false }

  const toggle = (id: number, field: 'allow' | 'approval') => {
    const cur = { ...rule(id), [field]: !rule(id)[field] }
    if (field === 'allow' && !cur.allow) cur.approval = false
    onChange({ commands: { ...draft.commands, [id]: cur } })
  }
  const setAll = (allow: boolean) =>
    onChange({
      commands: {
        ...draft.commands,
        ...Object.fromEntries(commands.map((c) => [c.commandId, { allow, approval: allow && rule(c.commandId).approval }])),
      },
    })

  return (
    <section
      id="sec-commands"
      aria-labelledby="sec-commands-title"
      className="scroll-mt-20 rounded-xl border border-border bg-surface-raised"
    >
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-4">
        <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-signal/10 text-signal">
          <SquareTerminal size={18} />
        </span>
        <span className="flex flex-1 flex-col">
          <h2 id="sec-commands-title" className="font-semibold text-text">
            Commands
          </h2>
          <span className="text-xs text-text-muted">Run commands from the org's library. No shell, values checked by type.</span>
        </span>
        <SegmentedControl
          label="Command access"
          value={draft.commandMode}
          onChange={(commandMode) => onChange({ commandMode })}
          options={COMMAND_MODES.map((m) => ({ ...m, disabled: !!locked && m.value !== draft.commandMode }))}
        />
      </div>
      <fieldset disabled={!!locked} className="flex min-w-0 flex-col gap-3 px-5 py-4">
        {locked && (
          <p role="note" className="rounded-lg border border-border bg-ink/40 px-3 py-2 text-sm text-text-muted">
            {locked}
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-danger">
            Couldn't load this policy's commands: {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-text-muted">{COMMAND_MODES.find((m) => m.value === draft.commandMode)!.help}</span>
          <Link to={ROUTES.commandLibrary} className="text-sm font-medium text-signal hover:underline">
            Open command library →
          </Link>
        </div>
        {draft.commandMode === 'selected' && !allowed.length && !error && (
          <p role="alert" className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2 text-sm text-warning">
            No commands are ticked, so nothing can run. Tick some below, or choose Block all.
          </p>
        )}
        {draft.commandMode !== 'block' && (
          <div className="overflow-hidden rounded-lg border border-border">
            <div className="flex flex-wrap items-center gap-3 bg-ink px-3.5 py-2 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
              <span className="flex-1">
                Allowed · command{' '}
                <span className="font-normal normal-case">
                  ({allowed.length} of {commands.length} allowed, {needApproval.length} need approval)
                </span>
              </span>
              {draft.commandMode === 'selected' && (
                <span className="flex gap-1 normal-case">
                  <button
                    type="button"
                    onClick={() => setAll(true)}
                    className="rounded px-2 py-0.5 hover:bg-surface-raised hover:text-text"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => setAll(false)}
                    className="rounded px-2 py-0.5 hover:bg-surface-raised hover:text-text"
                  >
                    Clear
                  </button>
                </span>
              )}
              <span>Needs approval</span>
            </div>
            <ul aria-label="Library commands">
              {commands.map((c) => {
                const ok = commandAllowed(draft, c)
                return (
                  <li
                    key={c.commandId}
                    className={cn('flex items-center gap-3 border-t border-border px-3.5 py-2.5', !ok && 'bg-ink/50')}
                  >
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                      <input
                        type="checkbox"
                        checked={ok}
                        disabled={draft.commandMode === 'all'}
                        onChange={() => toggle(c.commandId, 'allow')}
                        aria-label={`Allow ${c.template}`}
                        className="mt-1 accent-signal"
                      />
                      <span className="flex min-w-0 flex-col gap-1">
                        <CommandTemplate template={c.template} muted={!ok} />
                        <span className="text-xs text-text-muted">{c.description}</span>
                      </span>
                    </label>
                    <Switch
                      label={<span className="sr-only">Needs approval: {c.template}</span>}
                      checked={commandNeedsApproval(draft, c)}
                      disabled={!ok || draft.commandMode !== 'selected'}
                      onChange={() => toggle(c.commandId, 'approval')}
                      className={cn('shrink-0', (!ok || draft.commandMode !== 'selected') && 'opacity-40')}
                    />
                  </li>
                )
              })}
            </ul>
          </div>
        )}
      </fieldset>
    </section>
  )
}
