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
 * Access › Command library (/command-library): every command a server policy can allow, from
 * `/command-template/*`. The list sits beside a panel that tests the selected command or adds a new one.
 */

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { Badge } from '@/components/Badge'
import { CommandTemplate } from '@/components/CommandTemplate'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/form/SearchInput'
import { TableSkeleton } from '@/components/loading/Skeleton'
import { useOrgInfo } from '@/hooks/useAccount'
import { useCommands } from '@/hooks/useCommands'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { noCommandPermission } from '@/constants/permissions'
import type { Command } from '@/types/command'
import { cn } from '@/utils/cn'
import { CommandPanel } from './CommandPanel'
import { NewCommandForm } from './NewCommandForm'

export const CommandLibraryPage = () => {
  const { data: commands, isLoading, error } = useCommands()
  const { data: org } = useOrgInfo()
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  // The API checks command_template:* but doesn't hand those out yet, so an org owner (holding every
  // permission it does hand out) may still try; the API's 403 is then explained.
  const canCreate = useHasPlannedPermissions('command_template:create')
  const canEdit = useHasPlannedPermissions('command_template:edit')
  const canDelete = useHasPlannedPermissions('command_template:delete')
  const [formDirty, setFormDirty] = useState(false)
  // what to do once the user agrees to throw away a half-written new command
  const [discard, setDiscard] = useState<(() => void) | null>(null)
  const closeForm = () => {
    setCreating(false)
    setFormDirty(false)
  }
  /** Runs `next` now, or after asking when it would throw away a half-written new command. */
  const leaveForm = (next: () => void) => (creating && formDirty ? setDiscard(() => next) : next())

  const all = commands ?? []
  const q = search.trim().toLowerCase()
  const visible = all.filter((c) => !q || `${c.template} ${c.description}`.toLowerCase().includes(q))
  // the first visible command is selected until the user picks one
  const selected = all.find((c) => c.commandId === selectedId) ?? visible[0] ?? all[0]

  const pick = (c: Command) =>
    leaveForm(() => {
      setSelectedId(c.commandId)
      closeForm()
    })

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Command library" />

      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Filter by command or description"
          label="Filter commands"
          className="w-full sm:w-96"
        />
        {/* .n-btn resets its margin, so the wrapper takes ml-auto */}
        <div className="ml-auto">
          <LoadingButton
            icon={<Plus size={16} aria-hidden="true" />}
            onClick={() => setCreating(true)}
            disabled={!commands || !canCreate}
            title={canCreate ? undefined : noCommandPermission('create')}
          >
            New command
          </LoadingButton>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-4">
        <section
          aria-label="Commands"
          className="min-w-0 flex-[1_1_32rem] overflow-hidden rounded-xl border border-border bg-surface-raised"
        >
          <div className="flex gap-4 bg-ink px-4 py-2.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            <span className="flex-1">Command</span>
            <span className="w-28">Streaming</span>
          </div>
          {isLoading ? (
            <div className="p-4">
              <TableSkeleton rows={8} />
            </div>
          ) : error ? (
            <p className="border-t border-border px-4 py-6 text-sm text-danger">Couldn't load commands: {error.message}</p>
          ) : !visible.length ? (
            <p className="border-t border-border px-4 py-7 text-sm text-text-muted">
              {all.length ? 'No commands match this filter.' : 'The library is empty. Add the first command.'}
            </p>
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
                      )}
                    >
                      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <CommandTemplate template={c.template} />
                        <span className="text-sm text-text-muted">{c.description}</span>
                      </span>
                      <span className="flex w-28 flex-col items-start gap-1">
                        {/* the command table's `streaming` column */}
                        {c.streaming ? (
                          <Badge tone="accent">Streaming</Badge>
                        ) : (
                          <span className="text-sm text-text-muted">No</span>
                        )}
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
              onCancel={() => leaveForm(closeForm)}
              onDirtyChange={setFormDirty}
              onCreated={(c) => {
                closeForm()
                setSearch('')
                setSelectedId(c.commandId)
              }}
            />
          ) : selected ? (
            <CommandPanel
              canEdit={canEdit}
              canDelete={canDelete}
              key={selected.commandId}
              command={selected}
              onDeleted={() => setSelectedId(null)}
            />
          ) : (
            <p className="px-5 py-8 text-sm text-text-muted">
              {isLoading ? 'Loading…' : all.length ? 'Pick a command to test it.' : 'No commands yet.'}
            </p>
          )}
        </section>
      </div>
      <Dialog open={!!discard} title="Discard this command?" onClose={() => setDiscard(null)}>
        <p className="text-sm text-text-muted">The template and description you've written for the new command will be lost.</p>
        <div className="flex justify-end gap-2">
          <LoadingButton variant="ghost" onClick={() => setDiscard(null)}>
            Keep editing
          </LoadingButton>
          <LoadingButton
            variant="danger"
            onClick={() => {
              discard?.()
              setDiscard(null)
            }}
          >
            Discard
          </LoadingButton>
        </div>
      </Dialog>
    </div>
  )
}
