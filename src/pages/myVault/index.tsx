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
 * My vault (/my-vault): the signed-in user's own files and notes, apart from the org vault. Two tabs,
 * Files (folders, uploads, sharing) and Notes (a list and an editor). Everything is private until it's
 * shared, with people in the org or by a public link, from the Share dialog.
 */

import { FileText, NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { SkeletonText } from '@/components/loading/Skeleton'
import { useMyVaultContents } from '@/hooks/useMyVault'
import type { ShareTarget } from '@/types/myVault'
import { Tabs, VaultPageHead } from '@/pages/vault/parts'
import { FilesTab } from './FilesTab'
import { NotesTab } from './NotesTab'
import { ShareDialog } from './ShareDialog'

type Tab = 'files' | 'notes'

export const MyVaultPage = () => {
  const { data, error } = useMyVaultContents()
  const [tab, setTab] = useState<Tab>('files')
  const [noteId, setNoteId] = useState<number | null>(null)
  const [sharing, setSharing] = useState<ShareTarget | null>(null)

  const shared =
    sharing && data
      ? sharing.kind === 'folder'
        ? data.folders.find((f) => f.folderId === sharing.id)
        : sharing.kind === 'file'
          ? data.files.find((f) => f.fileId === sharing.id)
          : data.notes.find((n) => n.noteId === sharing.id)
      : undefined
  const sharedName = shared ? ('name' in shared ? shared.name : shared.title || 'Untitled') : ''

  return (
    <div className="flex flex-col gap-5">
      <VaultPageHead
        eyebrow="Vault · My vault"
        title="My vault"
        description="Your own files and notes. Private until you share them, with people in your org or by link."
        mock
      />

      <Tabs
        label="My vault"
        current={tab}
        onSelect={(t) => {
          setTab(t)
          setNoteId(null)
        }}
        items={[
          { key: 'files', label: 'Files', icon: FileText },
          { key: 'notes', label: 'Notes', icon: NotebookPen },
        ]}
      />

      {error ? (
        <p className="text-sm text-danger">Couldn't open My vault: {error.message}</p>
      ) : !data ? (
        <SkeletonText lines={6} />
      ) : tab === 'files' ? (
        <FilesTab folders={data.folders} files={data.files} onShare={setSharing} />
      ) : (
        <NotesTab notes={data.notes} openId={noteId} onOpen={setNoteId} onShare={setSharing} />
      )}

      <ShareDialog
        target={shared ? sharing : null}
        name={sharedName}
        sharing={shared?.sharing ?? null}
        onClose={() => setSharing(null)}
      />
    </div>
  )
}
