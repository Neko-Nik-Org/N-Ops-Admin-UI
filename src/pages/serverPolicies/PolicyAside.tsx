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

/** Right column of a policy: its summary and links to each section. */

import type { ReactNode } from 'react'
import { POLICY_MODULES } from '@/constants/serverPolicy'
import type { Command } from '@/types/command'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { commandAllowed, commandNeedsApproval, countActions, currentPreset, presetName } from '@/utils/serverPolicy'
import { CountBar } from './ModuleCard'

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4">
    <h2 className="font-semibold text-text">{title}</h2>
    {children}
  </section>
)

export const PolicyAside = ({ draft, commands }: { draft: ServerPolicySettings; commands: readonly Command[] }) => {
  const counts = countActions(draft)
  const ok = commands.filter((c) => commandAllowed(draft, c))
  const appr = ok.filter((c) => commandNeedsApproval(draft, c))
  const summary: Array<[string, string, string]> = [
    ['Preset', presetName(currentPreset(draft)), 'text-text'],
    [
      'Commands',
      draft.commandMode === 'block' ? 'Blocked' : `${ok.length} allowed${appr.length ? `, ${appr.length} with approval` : ''}`,
      draft.commandMode === 'block' ? 'text-text-muted' : 'text-text',
    ],
    [
      'SSH',
      !draft.ssh ? 'Off' : draft.sshApproval ? 'With approval' : 'Allowed',
      !draft.ssh ? 'text-text-muted' : draft.sshApproval ? 'text-accent-secondary' : 'text-signal',
    ],
    ['Metrics', draft.metrics ? 'On' : 'Off', draft.metrics ? 'text-signal' : 'text-text-muted'],
  ]
  const toc: Array<[string, string, string]> = [
    ['Presets', '#sec-presets', ''],
    ['Commands', '#sec-commands', `${ok.length}/${commands.length}`],
    ['SSH and metrics', '#sec-ssh', ''],
    ...POLICY_MODULES.map((m): [string, string, string] => [m.name, `#mod-${m.key}`, String(m.actions.length)]),
  ]

  return (
    <aside aria-label="Policy summary" className="flex flex-col gap-4 lg:sticky lg:top-20">
      <Card title="Summary">
        <div className="flex flex-col gap-2">
          <CountBar counts={counts} />
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm">
            <span>
              <strong className="text-signal">{counts.allowed}</strong> allowed
            </span>
            <span>
              <strong className="text-accent-secondary">{counts.approval}</strong> approval
            </span>
            <span>
              <strong className="text-text-muted">{counts.off}</strong> off
            </span>
          </div>
          <span className="text-xs text-text-muted">Across {counts.allowed + counts.approval + counts.off} module actions</span>
        </div>
        <dl className="flex flex-col text-sm">
          {summary.map(([k, v, tone]) => (
            <div key={k} className="flex justify-between gap-3 border-t border-border py-1.5">
              <dt className="text-text-muted">{k}</dt>
              <dd className={cn('text-right font-medium', tone)}>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="On this page">
        <nav aria-label="On this page" className="-mx-2 flex flex-col">
          {toc.map(([label, href, meta]) => (
            <a
              key={href}
              href={href}
              className="flex justify-between rounded-md px-2 py-1.5 text-sm text-text-muted hover:bg-ink hover:text-text"
            >
              <span>{label}</span>
              <span className="font-mono text-xs">{meta}</span>
            </a>
          ))}
        </nav>
      </Card>
    </aside>
  )
}
