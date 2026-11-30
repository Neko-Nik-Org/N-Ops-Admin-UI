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
/** The Notes folder: notes you own or that are shared with you. Not tagged. */

import { Plus, StickyNote } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { vaultPath } from '@/constants/routes'
import { useSelectedItem } from '@/hooks/useSelectedItem'
import { useDeleteNote, useNotes } from '@/hooks/useVault'
import {
  DetailsList,
  FolderLayout,
  FolderPage,
  ListCard,
  LocalOnlyBadge,
  PreviewCard,
  SectionToolbar,
} from '@/pages/vault/ExplorerParts'
import type { SecureNote, VaultProject } from '@/types/vault'
import { formatRelative, matchesSearch, plural } from '@/utils/format'
import { NoteForm, NotePanel, NoteShareDialog } from './NotePanels'

/** Who can see a note, short, for the list. */
const sharingLabel = (n: SecureNote) => {
  if (n.myAccess === 'edit') return 'Shared with you · can edit'
  if (n.myAccess === 'read') return 'Shared with you · read only'
  const parts = [
    n.shares.length && `${n.shares.length} ${n.shares.length === 1 ? 'person' : 'people'}`,
    n.links.length && plural(n.links.length, 'link'),
  ].filter(Boolean)
  return parts.length ? `Shared: ${parts.join(', ')}` : 'Private'
}

/** The Notes folder: notes you own or that are shared with you. Not tagged. */
export const NotesView = ({ project }: { project: VaultProject }) => {
  const navigate = useNavigate()
  const { data: notes, isLoading } = useNotes(project.projectId)
  const { mutateAsync: remove } = useDeleteNote()
  const [selectedId, select] = useSelectedItem()
  const [creating, setCreating] = useState(false)
  const [sharing, setSharing] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<SecureNote | null>(null)
  const [search, setSearch] = useState('')

  const visible = (notes ?? []).filter((n) => matchesSearch(search, n.title, n.ownerName))
  const selected = visible.find((n) => n.noteId === selectedId) ?? null

  return (
    <>
      <FolderPage
        header={
          <SectionToolbar
            badge={<LocalOnlyBadge />}
            actions={
              <LoadingButton icon={<Plus size={15} />} onClick={() => setCreating(true)}>
                New note
              </LoadingButton>
            }
          />
        }
      >
        <FolderLayout
          wide
          list={
            <ListCard
              listOnly
              title="Notes"
              count={visible.length}
              search={search}
              onSearch={setSearch}
              note="Yours and those shared with you. Notes aren't tagged."
            >
              {isLoading ? (
                <SkeletonText lines={6} />
              ) : (
                <DetailsList
                  label="Contents of Notes"
                  rows={visible}
                  rowId={(n) => n.noteId}
                  name={(n) => n.title}
                  icon={(n) => (
                    <StickyNote
                      size={15}
                      className={
                        n.myAccess === 'owner' && !n.shares.length && !n.links.length ? 'text-warning' : 'text-accent-secondary'
                      }
                    />
                  )}
                  columns={[
                    { key: 'owner', label: 'Owner', render: (n) => (n.myAccess === 'owner' ? 'You' : n.ownerName) },
                    { key: 'sharing', label: 'Sharing', render: sharingLabel },
                    { key: 'modified', label: 'Modified', render: (n) => formatRelative(n.updatedAt) },
                  ]}
                  selectedId={creating ? null : selectedId}
                  onSelect={(id) => {
                    setCreating(false)
                    select(id)
                  }}
                  onDelete={(n) => n.myAccess === 'owner' && setDeleting(n)}
                  onUp={() => navigate(vaultPath())}
                  empty={notes?.length ? 'No notes match your search.' : 'No notes yet. Yours stay private until you share them.'}
                />
              )}
            </ListCard>
          }
          preview={
            (creating || selected) && (
              <PreviewCard onClose={creating ? () => setCreating(false) : selected ? () => select(null) : undefined}>
                {creating ? (
                  <>
                    <h2 className="mb-4 font-semibold text-text">New note in {project.projectName}</h2>
                    <NoteForm
                      projectId={project.projectId}
                      onDone={() => setCreating(false)}
                      onSaved={({ noteId }) => {
                        if (noteId !== undefined) select(noteId)
                      }}
                    />
                  </>
                ) : selected ? (
                  <NotePanel
                    key={selected.noteId}
                    note={selected}
                    onShare={() => setSharing(selected.noteId)}
                    onDelete={() => setDeleting(selected)}
                  />
                ) : null}
              </PreviewCard>
            )
          }
        />
      </FolderPage>
      <NoteShareDialog note={notes?.find((n) => n.noteId === sharing) ?? null} onClose={() => setSharing(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete note"
        confirmLabel="Delete note"
        successMessage={`Deleted "${deleting?.title}".`}
        onConfirm={() => remove(deleting!.noteId).then(() => select(null))}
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
