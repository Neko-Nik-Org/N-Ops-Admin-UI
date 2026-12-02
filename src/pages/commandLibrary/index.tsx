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
 * Access › Command library (/command-library): every command a server policy can allow. N-Ops ships
 * the defaults and the organization adds its own. The list sits beside a panel that tests the
 * selected command or adds a new one.
 */

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/Badge'
import { CommandTemplate } from '@/components/CommandTemplate'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { SegmentedControl } from '@/components/SegmentedControl'
import { SearchInput } from '@/components/form/SearchInput'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { useOrgInfo } from '@/hooks/useAccount'
import { useCommands } from '@/hooks/useCommands'
import type { Command } from '@/types/command'
import { cn } from '@/utils/cn'
import { CommandPanel } from './CommandPanel'
import { NewCommandForm } from './NewCommandForm'
import { SourceBadge } from './SourceBadge'

type SourceFilter = 'all' | 'nops' | 'custom'

const Stat = ({ value, label }: { value: number; label: string }) => (
  <span className="rounded-full border border-border bg-ink px-2.5 py-1 text-xs text-text-muted">
    <strong className="font-mono text-text">{value}</strong> {label}
  </span>
)

export const CommandLibraryPage = () => {
  const { data: commands, isLoading, error } = useCommands()
  const { data: org } = useOrgInfo()
  const [search, setSearch] = useState('')
  const [source, setSource] = useState<SourceFilter>('all')
  const [showArchived, setShowArchived] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)

  const all = commands ?? []
  const q = search.trim().toLowerCase()
  const visible = all.filter(
    (c) =>
      (showArchived || !c.archived) &&
      (source === 'all' || c.source === source) &&
      (!q || `${c.template} ${c.description}`.toLowerCase().includes(q)),
  )
  // the first visible command is selected until the user picks one
  const selected = all.find((c) => c.commandId === selectedId) ?? visible[0] ?? all[0]

  const pick = (c: Command) => {
    setSelectedId(c.commandId)
    setCreating(false)
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Command library" mock />

      <section
        aria-label="About the command library"
        className="flex flex-wrap items-end justify-between gap-4 rounded-2xl border border-border bg-surface-raised bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:18px_18px] px-6 py-6"
      >
        <div className="flex max-w-3xl flex-col gap-2.5">
          <span className="font-mono text-[11px] font-semibold tracking-wider text-signal uppercase">Access · org-wide</span>
          <h2 className="text-3xl leading-tight font-bold text-text">Command library</h2>
          <p className="text-sm text-text-muted">
            Every command a policy can allow. N-Ops ships the defaults and your org adds its own. Nothing here runs through a
            shell: each value goes in as one argument, so it can't chain a second command.
          </p>
          {commands && (
            <div className="flex flex-wrap gap-2 pt-1">
              <Stat value={all.filter((c) => !c.archived).length} label="active" />
              <Stat value={all.filter((c) => c.source === 'nops').length} label="N-Ops defaults" />
              <Stat value={all.filter((c) => c.source === 'custom' && !c.archived).length} label="custom" />
              <Stat value={all.filter((c) => c.archived).length} label="archived" />
            </div>
          )}
        </div>
        <LoadingButton icon={<Plus size={16} aria-hidden="true" />} onClick={() => setCreating(true)} disabled={!commands}>
          New command
        </LoadingButton>
      </section>

      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter by command or description"
          label="Filter commands"
          className="w-full sm:w-96"
        />
        <SegmentedControl
          label="Source"
          value={source}
          onChange={setSource}
          options={[
            { value: 'all', label: 'All' },
            { value: 'nops', label: 'N-Ops defaults' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
        <label className="flex items-center gap-2 px-1.5 text-sm text-text-muted">
          <input type="checkbox" checked={showArchived} onChange={() => setShowArchived((v) => !v)} className="accent-signal" />
          Show archived
        </label>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section
          aria-label="Commands"
          className="min-w-0 flex-[1_1_32rem] overflow-hidden rounded-xl border border-border bg-surface-raised"
        >
          <div className="flex gap-4 bg-ink px-4 py-2.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            <span className="flex-1">Command</span>
            <span className="w-28">Source</span>
          </div>
          {isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={8} />
            </div>
          ) : error ? (
            <p className="border-t border-border px-4 py-6 text-sm text-danger">Couldn't load commands: {error.message}</p>
          ) : !visible.length ? (
            <p className="border-t border-border px-4 py-7 text-sm text-text-muted">No commands match this filter.</p>
          ) : (
            <ul>
              {visible.map((c) => {
                const on = !creating && c.commandId === selected?.commandId
                return (
                  <li key={c.commandId}>
                    <button
                      type="button"
                      aria-pressed={on}
                      aria-label={c.template}
                      onClick={() => pick(c)}
                      className={cn(
                        'flex w-full items-center gap-4 border-t border-border px-4 py-3 text-left transition-colors',
                        on ? 'bg-ink shadow-[inset_0_0_0_1px] shadow-signal/30' : 'hover:bg-ink/60',
                        c.archived && 'opacity-55',
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <CommandTemplate template={c.template} />
                        <span className="text-sm text-text-muted">{c.description}</span>
                      </span>
                      <span className="flex w-28 flex-col items-start gap-1">
                        <SourceBadge source={c.source} />
                        {c.streaming && <Badge>streaming</Badge>}
                        {c.archived && <Badge tone="danger">archived</Badge>}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section
          aria-label={creating ? 'New command' : 'Selected command'}
          className="min-w-0 flex-[1_1_26rem] overflow-hidden rounded-xl border border-border bg-surface-raised"
        >
          {creating ? (
            <NewCommandForm
              library={all}
              orgName={org?.organizationName ?? 'your organization'}
              onCancel={() => setCreating(false)}
              onCreated={(c) => {
                setCreating(false)
                setSource('all')
                setSearch('')
                setSelectedId(c.commandId)
              }}
            />
          ) : selected ? (
            <CommandPanel key={selected.commandId} command={selected} />
          ) : (
            <p className="px-5 py-8 text-sm text-text-muted">{isLoading ? 'Loading…' : 'Pick a command to test it.'}</p>
          )}
        </section>
      </div>
    </div>
  )
}
