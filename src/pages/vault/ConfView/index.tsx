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
/** The Conf folder: a project's config files; the preview pane is the file's editor. */

import { FileCode2, FilePlus2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/Badge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { vaultPath } from '@/constants/routes'
import { useSelectedItem } from '@/hooks/useSelectedItem'
import { useTagOptions } from '@/hooks/useTagOptions'
import { useTagFilter } from '@/hooks/useTags'
import { useConfigs, useDeleteConfig } from '@/hooks/useVault'
import {
  DetailsList,
  FolderLayout,
  FolderPage,
  ListCard,
  LocalOnlyBadge,
  PreviewCard,
  SectionToolbar,
} from '@/pages/vault/ExplorerParts'
import type { ConfigFile, VaultProject } from '@/types/vault'
import { formatBytes, formatRelative, matchesSearch } from '@/utils/format'
import { ConfigFilePanel, NewConfigDialog } from './ConfigFilePanels'

/** The Conf folder: a project's config files; the preview pane is the file's editor. */
export const ConfView = ({ project }: { project: VaultProject }) => {
  const navigate = useNavigate()
  const { data: files, isLoading } = useConfigs(project.projectId)
  const { tagName } = useTagOptions()
  const tags = useTagFilter()
  const { mutateAsync: remove } = useDeleteConfig()
  const [selectedId, select] = useSelectedItem()
  const [creating, setCreating] = useState(false)
  const [deleting, setDeleting] = useState<ConfigFile | null>(null)
  const [search, setSearch] = useState('')

  const visible = (files ?? [])
    .filter((f) => tags.keep(f.tagId) && matchesSearch(search, f.fileName))
    .sort((a, b) => a.fileName.localeCompare(b.fileName) || tagName(a.tagId).localeCompare(tagName(b.tagId)))
  const selected = visible.find((f) => f.fileId === selectedId) ?? null

  return (
    <>
      <FolderPage
        header={
          <SectionToolbar
            badge={<LocalOnlyBadge />}
            actions={
              <LoadingButton icon={<FilePlus2 size={15} />} onClick={() => setCreating(true)}>
                New file
              </LoadingButton>
            }
          />
        }
      >
        <FolderLayout
          wide
          list={
            <ListCard listOnly title="Files" count={visible.length} search={search} onSearch={setSearch} note={tags.note}>
              {isLoading ? (
                <SkeletonText lines={6} />
              ) : (
                <DetailsList
                  label="Contents of Conf"
                  rows={visible}
                  rowId={(f) => f.fileId}
                  name={(f) => <span className="font-mono">{f.fileName}</span>}
                  icon={() => <FileCode2 size={15} className="text-accent-secondary" />}
                  columns={[
                    ...(tags.show
                      ? [
                          {
                            key: 'tag',
                            label: 'Tag',
                            render: (f: ConfigFile) => (
                              <Badge tone="accent" mono>
                                {tagName(f.tagId)}
                              </Badge>
                            ),
                          },
                        ]
                      : []),
                    { key: 'version', label: 'Version', render: (f) => `v${f.currentVersion}` },
                    { key: 'size', label: 'Size', render: (f) => formatBytes(f.sizeBytes) },
                    { key: 'modified', label: 'Modified', render: (f) => formatRelative(f.updatedAt) },
                  ]}
                  selectedId={selectedId}
                  onSelect={select}
                  onDelete={setDeleting}
                  onUp={() => navigate(vaultPath())}
                  empty={files?.length ? 'No files match your search or tag.' : 'No config files yet.'}
                />
              )}
            </ListCard>
          }
          preview={
            selected && (
              <PreviewCard onClose={() => select(null)}>
                <ConfigFilePanel key={selected.fileId} file={selected} onDelete={() => setDeleting(selected)} />
              </PreviewCard>
            )
          }
        />
      </FolderPage>
      <NewConfigDialog
        open={creating}
        project={project}
        defaultTagId={tags.selectedTag?.tagId ?? 0}
        onClose={() => setCreating(false)}
        onCreated={(f) => select(f.fileId)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete config file"
        confirmLabel="Delete file"
        successMessage={`Deleted ${deleting?.fileName}.`}
        onConfirm={() => remove(deleting!.fileId).then(() => select(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{deleting?.fileName}</span> (
          {deleting && tagName(deleting.tagId)}) and all {deleting?.latestVersion} of its versions? This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
