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

/** The selected command: its badges, template and description, with "Test it" and "Details" tabs. */

import { useState, type ReactNode } from 'react'
import { toast } from 'react-toastify'
import { Badge } from '@/components/Badge'
import { CommandTemplate } from '@/components/CommandTemplate'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { NO_COMMAND_MANAGE } from '@/constants/permissions'
import { Input } from '@/components/form/Input'
import { useArchiveCommand, useUpdateCommandDescription } from '@/hooks/useCommands'
import { useServerPolicies } from '@/hooks/useServerPolicies'
import type { Command } from '@/types/command'
import { DESCRIPTION_MAX_LENGTH, PLACEHOLDER_HINTS, parseTemplate, typeLabel } from '@/utils/commandTemplate'
import { cn } from '@/utils/cn'
import { CommandTester } from './CommandTester'
import { SourceBadge } from './SourceBadge'

type Tab = 'test' | 'details'

/** Label / value rows of the Details tab. */
const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-text-muted">{label}</dt>
    <dd className="min-w-0 text-text">{children}</dd>
  </>
)

const DescriptionEditor = ({ command, canEdit }: { command: Command; canEdit: boolean }) => {
  const [value, setValue] = useState(command.description)
  const { mutateAsync, isPending } = useUpdateCommandDescription()
  if (!canEdit) return <>{command.description}</>
  const changed = value.trim() !== command.description
  const error = !value.trim() ? 'The description is required.' : ''
  const save = async () => {
    if (error) return
    try {
      await mutateAsync({ commandId: command.commandId, description: value })
      toast.success('Description saved.')
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex gap-2">
        <Input
          aria-label="Description"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          maxLength={DESCRIPTION_MAX_LENGTH}
          hasError={!!error}
          aria-invalid={!!error}
          className="py-1.5"
        />
        {changed && (
          <LoadingButton size="sm" loading={isPending} disabled={!!error} onClick={save}>
            Save
          </LoadingButton>
        )}
      </div>
      {error && (
        <span role="alert" className="text-xs text-danger">
          {error}
        </span>
      )}
    </div>
  )
}

export const CommandPanel = ({ command, canManage = true }: { command: Command; canManage?: boolean }) => {
  const [tab, setTab] = useState<Tab>('test')
  const [confirmArchive, setConfirmArchive] = useState(false)
  const archive = useArchiveCommand()
  const { data: policies } = useServerPolicies()
  // policies where this command can run now: ticked under "Selected", or every command under "All"
  const usedBy = (policies ?? []).filter(
    (p) => p.commandMode === 'all' || (p.commandMode === 'selected' && !!p.commands[command.commandId]?.allow),
  )
  const custom = command.source === 'custom'
  const editable = custom && !command.archived
  const placeholders = parseTemplate(command.template).flatMap((p) => (p.placeholder ? [p] : []))

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-3 border-b border-border px-5 pt-5 pb-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <SourceBadge source={command.source} />
          {command.streaming && <Badge>streaming</Badge>}
          {command.archived && <Badge tone="danger">archived</Badge>}
          <span className="flex-1" />
          {editable ? (
            <LoadingButton
              size="sm"
              variant="ghost"
              className="text-danger"
              onClick={() => setConfirmArchive(true)}
              disabled={!canManage}
              title={canManage ? undefined : NO_COMMAND_MANAGE}
            >
              Archive
            </LoadingButton>
          ) : (
            <span className="text-xs text-text-muted">Read-only</span>
          )}
        </div>
        <h2 className="sr-only">{command.template}</h2>
        <CommandTemplate template={command.template} size="lg" />
        <p className="text-sm text-text-muted">{command.description}</p>
      </div>

      <div role="tablist" aria-label="Command panel" className="flex gap-5 border-b border-border px-5">
        {(
          [
            ['test', 'Test it'],
            ['details', 'Details'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => setTab(value)}
            className={cn(
              '-mb-px border-b-2 px-0.5 pt-3 pb-2.5 text-sm font-semibold',
              tab === value ? 'border-signal text-text' : 'border-transparent text-text-muted hover:text-text',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="px-5 pt-4 pb-5">
        {tab === 'test' ? (
          <CommandTester key={command.commandId} command={command} />
        ) : (
          <div className="flex flex-col gap-4">
            <dl className="grid grid-cols-[8rem_minmax(0,1fr)] items-baseline gap-x-4 gap-y-3 text-sm">
              <Row label="Template">
                <code className="font-mono break-all">{command.template}</code>
                <p className="mt-1 text-xs text-text-muted">
                  Locked after creation. To change it, archive this one and add a new one.
                </p>
              </Row>
              <Row label="Description">
                <DescriptionEditor key={command.commandId} command={command} canEdit={editable && canManage} />
              </Row>
              <Row label="Streaming">
                {command.streaming
                  ? 'Yes. Streams output until Stop, 10 minutes at most.'
                  : 'No. Returns when the program exits.'}
              </Row>
              <Row label="Source">
                {custom
                  ? `Custom, added by ${command.createdBy ?? 'an admin'}.`
                  : 'N-Ops default. Every org has it and nobody can change it.'}
              </Row>
            </dl>
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold text-text">Placeholders</h3>
              {!placeholders.length ? (
                <p className="text-sm text-text-muted">None. The command always runs exactly as written.</p>
              ) : (
                <dl className="text-sm">
                  {placeholders.map((p) => (
                    <div key={p.name} className="grid grid-cols-[8rem_6rem_minmax(0,1fr)] gap-3 border-t border-border py-2">
                      <dt className="font-mono text-xs font-semibold text-text">{p.name}</dt>
                      <dd className="font-mono text-xs font-semibold text-signal">{typeLabel(p)}</dd>
                      <dd className="text-text-muted">{PLACEHOLDER_HINTS[p.type]}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmArchive}
        title="Archive this command?"
        confirmLabel="Archive"
        successMessage="Command archived."
        onConfirm={() => archive.mutateAsync(command.commandId)}
        onClose={() => setConfirmArchive(false)}
      >
        <code className="font-mono text-text">{command.template}</code> will stop matching on every server, even where a policy
        allows it. It stays in the library as archived, so past runs still make sense.
        {policies && (
          <span className="mt-2 block">
            {usedBy.length
              ? `Allowed in ${usedBy.length} ${usedBy.length === 1 ? 'policy' : 'policies'}: ${usedBy.map((p) => p.name).join(', ')}.`
              : 'No policy allows it right now.'}
          </span>
        )}
      </ConfirmDialog>
    </div>
  )
}
