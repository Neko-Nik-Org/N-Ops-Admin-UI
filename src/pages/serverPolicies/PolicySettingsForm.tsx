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
 * A server policy's settings: presets, commands, SSH and metrics, and every module's actions, with
 * the summary beside them. Used by the New policy page and by a policy's own page, which locks the
 * commands when it couldn't read them.
 */

import { Activity, Terminal } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/Badge'
import { Switch } from '@/components/form/Switch'
import { POLICY_MODULES, POLICY_PRESETS } from '@/constants/serverPolicy'
import type { Command } from '@/types/command'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { applyPreset, currentPreset, presetName } from '@/utils/serverPolicy'
import { CommandsSection } from './CommandsSection'
import { ModuleCard } from './ModuleCard'
import { PolicyAside } from './PolicyAside'

export const PolicySettingsForm = ({
  value,
  onChange,
  commands,
  disabled = false,
  commandsLocked,
  commandsError,
}: {
  value: ServerPolicySettings
  onChange: (next: ServerPolicySettings) => void
  /** The library's commands. */
  commands: readonly Command[]
  /** Read-only: every control is off and every module shows open. */
  disabled?: boolean
  /** Why the commands can't be changed; presets then leave them alone. */
  commandsLocked?: string
  commandsError?: string
}) => {
  // accordion: at most one module card is open at a time
  const [open, setOpen] = useState<string | null>('files')
  const change = (next: Partial<ServerPolicySettings>) => onChange({ ...value, ...next })
  // with locked commands, the preset compares (and sets) only what can still change
  const preset = currentPreset(commandsLocked ? { ...value, commandMode: undefined } : value)

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* a disabled fieldset turns every control inside it off */}
      <fieldset disabled={disabled} className="flex min-w-0 flex-col gap-4">
        <section id="sec-presets" aria-labelledby="sec-presets-title" className="scroll-mt-20 flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="sec-presets-title" className="font-semibold text-text">
              Start from a preset
            </h2>
            <span className="text-xs text-text-muted">
              Now: <strong className="text-text">{presetName(preset)}</strong>
            </span>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {POLICY_PRESETS.map((p) => {
              const on = preset === p.key
              return (
                <button
                  key={p.key}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange(applyPreset(value, p.key, { commands: !commandsLocked }))}
                  className={cn(
                    'flex flex-col gap-2 rounded-xl border bg-surface-raised p-4 text-left transition-shadow',
                    on ? 'border-signal/40 ring-3 ring-signal/10' : 'border-border hover:border-border-strong',
                  )}
                >
                  <span className="flex items-center justify-between">
                    <span className="font-semibold text-text">{p.name}</span>
                    <span
                      aria-hidden="true"
                      className={cn('size-3.5 rounded-full border-2', on ? 'border-signal bg-signal' : 'border-border')}
                    />
                  </span>
                  <span className="text-xs text-text-muted">{p.description}</span>
                  <span className="flex flex-wrap gap-1.5">
                    {(commandsLocked ? p.chips.slice(1) : p.chips).map((c) => (
                      <Badge key={c}>{c}</Badge>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <CommandsSection draft={value} commands={commands} onChange={change} locked={commandsLocked} error={commandsError} />

        <div id="sec-ssh" className="grid scroll-mt-20 gap-4 md:grid-cols-2">
          <section aria-label="SSH" className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised px-5 py-4">
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-text-muted"
              >
                <Terminal size={18} />
              </span>
              <Switch
                label={<span className="font-semibold">SSH</span>}
                description="Full interactive shell"
                aria-label="Allow SSH"
                checked={value.ssh}
                onChange={() => change({ ssh: !value.ssh })}
                className="flex-1"
              />
            </div>
            {value.ssh && (
              <label className="flex items-center gap-2 text-sm text-text">
                <input
                  type="checkbox"
                  checked={value.sshApproval}
                  onChange={() => change({ sshApproval: !value.sshApproval })}
                  className="accent-accent-secondary"
                />
                Each session needs approval
              </label>
            )}
            <span className="text-xs text-text-muted">Every session is logged and recorded. Always on.</span>
          </section>
          <section
            aria-label="Metrics"
            className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised px-5 py-4"
          >
            <div className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-ink text-text-muted"
              >
                <Activity size={18} />
              </span>
              <Switch
                label={<span className="font-semibold">Metrics</span>}
                description="Read-only, so just on or off"
                aria-label="Allow metrics"
                checked={value.metrics}
                onChange={() => change({ metrics: !value.metrics })}
                className="flex-1"
              />
            </div>
            <span className="text-xs text-text-muted">CPU, memory, swap, disks, disk IO, network and SMART health.</span>
          </section>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
          <h2 className="font-semibold text-text">Modules</h2>
          <span className="flex gap-3 text-xs text-text-muted">
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-signal" />
              Allowed
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-accent-secondary" />
              Needs approval
            </span>
            <span className="flex items-center gap-1.5">
              <span aria-hidden="true" className="size-2 rounded-full bg-border-strong" />
              Off
            </span>
          </span>
        </div>
        {POLICY_MODULES.map((m) => (
          <ModuleCard
            key={m.key}
            module={m}
            draft={value}
            open={disabled || open === m.key}
            onToggle={() => setOpen((o) => (o === m.key ? null : m.key))}
            onChange={change}
          />
        ))}
      </fieldset>

      <PolicyAside draft={value} commands={commands} />
    </div>
  )
}
