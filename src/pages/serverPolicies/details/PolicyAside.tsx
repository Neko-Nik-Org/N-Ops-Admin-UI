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

/** Right column of the policy view: the summary, "Preview as a role", and links to each section. */

import { useState, type ReactNode } from 'react'
import { SegmentedControl } from '@/components/SegmentedControl'
import { POLICY_MODULES } from '@/constants/serverPolicy'
import { usePolicyRoleProfiles } from '@/hooks/useServerPolicies'
import { useTagOptions } from '@/hooks/useTagOptions'
import type { Command } from '@/types/command'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { cn } from '@/utils/cn'
import { commandAllowed, commandNeedsApproval, countActions, currentPreset, presetName, rolePreview } from '@/utils/serverPolicy'
import { CountBar } from './ModuleCard'

const Card = ({ title, children }: { title: string; children: ReactNode }) => (
  <section aria-label={title} className="flex flex-col gap-3 rounded-xl border border-border bg-surface-raised p-4">
    <h2 className="font-semibold text-text">{title}</h2>
    {children}
  </section>
)

export const PolicyAside = ({
  draft,
  commands,
  tagId,
}: {
  draft: ServerPolicySettings
  commands: readonly Command[]
  tagId: number
}) => {
  const { data: roles } = usePolicyRoleProfiles()
  const { tagName } = useTagOptions()
  const [roleId, setRoleId] = useState<number | null>(null)
  const role = roles?.find((r) => r.roleId === roleId) ?? roles?.[1] ?? roles?.[0]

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
    ['Files run as', draft.fileUser || '(not set)', 'text-text'],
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

      <Card title="Preview as a role">
        <p className="-mt-2 text-xs text-text-muted">
          What someone with this role gets on these servers. Roles themselves are edited in Organization › Roles.
        </p>
        {roles && role && (
          <>
            <SegmentedControl
              label="Role"
              value={String(role.roleId)}
              onChange={(v) => setRoleId(Number(v))}
              options={roles.map((r) => ({ value: String(r.roleId), label: r.name }))}
            />
            <span className="text-xs text-text-muted">
              {role.name} role · Linux users: {role.linuxUsers.join(', ')} ·{' '}
              {role.tagIds.length ? `tags: ${role.tagIds.map(tagName).join(', ')}` : 'all tags'}
            </span>
            <ul aria-label={`What ${role.name} gets`} className="flex flex-col">
              {rolePreview(draft, role, commands, tagId, tagName).map((p) => (
                <li key={p.name} className="flex items-start gap-2.5 border-t border-border py-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-1.5 size-2 shrink-0 rounded-full',
                      p.none ? 'bg-border-strong' : p.can ? 'bg-signal' : 'bg-accent-secondary',
                    )}
                  />
                  <span className="flex min-w-0 flex-col gap-0.5 text-xs">
                    <span className="text-sm font-medium text-text">{p.name}</span>
                    {p.can && <span className="text-text-muted">{p.can}</span>}
                    {p.approval && <span className="text-accent-secondary">With approval: {p.approval}</span>}
                    {p.none && <span className="text-text-muted">{p.none}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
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
