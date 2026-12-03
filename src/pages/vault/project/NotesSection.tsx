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

/** Notes of a project: a list on the left, the open note (read, edit, share, history) on the right. */

import { Plus } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { useDeleteNote, useNotes } from '@/hooks/useVault'
import type { SecureNote } from '@/types/vault'
import { cn } from '@/utils/cn'
import { formatRelative, plural } from '@/utils/format'
import { NoteForm, NotePanel, NoteShareDialog } from '../NotesView/NotePanels'
import { EmptyRow, ListCard } from '../parts'
import type { SectionProps } from './ProjectPage'

/** Who can see a note, short, for the list. */
const sharingLabel = (n: SecureNote) => {
  if (n.myAccess === 'edit') return 'Shared with you · can edit'
  if (n.myAccess === 'read') return 'Shared with you · read only'
  const parts = [
    n.shares.length && `${n.shares.length} ${n.shares.length === 1 ? 'person' : 'people'}`,
    n.links.length && plural(n.links.length, 'link'),
  ].filter(Boolean)
  return parts.length ? `Shared: ${parts.join(', ')}` : 'Everyone in the project'
}

export const NotesSection = ({ project, header }: SectionProps) => {
  const { data: notes, error } = useNotes(project.projectId)
  const remove = useDeleteNote()
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const [sharing, setSharing] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<SecureNote | null>(null)
  const sorted = [...(notes ?? [])].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const selected = creating ? null : (sorted.find((n) => n.noteId === selectedId) ?? sorted[0] ?? null)

  return (
    <>
      {header(
        <LoadingButton size="sm" icon={<Plus size={14} />} onClick={() => setCreating(true)}>
          New note
        </LoadingButton>,
      )}
      <div>
        {error ? (
          <p className="text-sm text-danger">Couldn't load the notes: {error.message}</p>
        ) : !notes ? (
          <SkeletonText lines={4} />
        ) : !notes.length && !creating ? (
          <ListCard>
            <EmptyRow title="No notes yet.">Write down runbooks, recovery steps and context your team needs.</EmptyRow>
          </ListCard>
        ) : (
          <div className="flex flex-wrap items-start gap-3.5">
            <ListCard label="Notes" className="max-w-80 flex-[1_1_15rem]">
              {sorted.map((n) => {
                const on = n.noteId === selected?.noteId
                return (
                  <button
                    key={n.noteId}
                    type="button"
                    aria-current={on ? 'true' : undefined}
                    onClick={() => {
                      setCreating(false)
                      setSelectedId(n.noteId)
                    }}
                    className={cn(
                      'flex w-full flex-col items-start gap-0.5 px-4 py-3 text-left',
                      on ? 'bg-surface shadow-[inset_2px_0_0_var(--color-signal)]' : 'hover:bg-surface/60',
                    )}
                  >
                    <span className="text-sm font-semibold text-text">{n.title}</span>
                    <span className="text-xs text-text-muted">
                      {formatRelative(n.updatedAt)} by {n.ownerName} · {sharingLabel(n)}
                    </span>
                  </button>
                )
              })}
            </ListCard>
            <div className="flex min-w-0 flex-[999_1_20rem] flex-col rounded-xl border border-border bg-surface-raised px-5 py-4.5">
              {creating ? (
                <>
                  <h3 className="mb-4 font-semibold text-text">New note in {project.projectName}</h3>
                  <NoteForm
                    projectId={project.projectId}
                    onDone={() => setCreating(false)}
                    onSaved={({ noteId }) => {
                      if (noteId !== undefined) setSelectedId(noteId)
                    }}
                  />
                </>
              ) : (
                selected && (
                  <NotePanel
                    key={selected.noteId}
                    note={selected}
                    onShare={() => setSharing(selected.noteId)}
                    onDelete={() => setDeleting(selected)}
                  />
                )
              )}
            </div>
          </div>
        )}
      </div>

      <NoteShareDialog note={notes?.find((n) => n.noteId === sharing) ?? null} onClose={() => setSharing(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete note"
        confirmLabel="Delete note"
        successMessage="Note deleted."
        onConfirm={() => remove.mutateAsync(deleting!.noteId).then(() => setSelectedId(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-medium text-text">{deleting?.title}</span> with all {deleting?.latestVersion} versions? Its
          public links stop working and people it was shared with lose access. This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
