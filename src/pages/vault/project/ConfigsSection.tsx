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

/** Config files of one environment, as a table; opening one shows it beside the list (content, edit, versions). */

import { Copy, Plus } from 'lucide-react'
import { useState } from 'react'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { useConfigs, useDeleteConfig } from '@/hooks/useVault'
import type { ConfigFile } from '@/types/vault'
import { formatDateTime, formatRelative } from '@/utils/format'
import { configFormat } from '@/utils/vault'
import { ConfigFilePanel, NewConfigDialog } from '../ConfView/ConfigFilePanels'
import { Cell, DataList, DataRow, IconButton, ListEmpty, Pill, ToolbarSelect, type ListColumn } from '../parts'
import { copyText, SORT_OPTIONS, type SortKey } from '../listing'
import type { SectionProps } from './ProjectPage'

const COLUMNS: readonly ListColumn[] = [
  { label: 'Path', width: 'minmax(0,1fr)' },
  { label: 'Format', width: '5rem' },
  { label: 'Version', width: '4rem' },
  { label: 'Updated', width: '9rem' },
]
const ACTIONS_WIDTH = '2.25rem'

export const ConfigsSection = ({ project, env, header }: SectionProps) => {
  const tag = env!
  const { data: configs, error } = useConfigs(project.projectId)
  const remove = useDeleteConfig()
  const [openId, setOpenId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<ConfigFile | null>(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('az')
  const all = (configs ?? []).filter((c) => c.tagId === tag.tagId)
  const q = search.trim().toLowerCase()
  const rows = all
    .filter((c) => !q || c.fileName.toLowerCase().includes(q))
    .sort((a, b) => (sort === 'az' ? a.fileName.localeCompare(b.fileName) : b.updatedAt.localeCompare(a.updatedAt)))
  const open = all.find((c) => c.fileId === openId) ?? null

  return (
    <>
      {header(
        <LoadingButton size="sm" icon={<Plus size={14} />} onClick={() => setAdding(true)}>
          Add config file
        </LoadingButton>,
      )}
      {error ? (
        <p className="text-sm text-danger">Couldn't load the config files: {error.message}</p>
      ) : !configs ? (
        <SkeletonText lines={4} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <DataList
            label={`Config files in ${tag.tagName}`}
            className="flex-[999_1_30rem]"
            search={search}
            onSearch={setSearch}
            searchLabel="Filter paths"
            select={<ToolbarSelect label="Sort" value={sort} onChange={(v) => setSort(v as SortKey)} options={SORT_OPTIONS} />}
            count={`${all.length} ${all.length === 1 ? 'file' : 'files'}`}
            columns={COLUMNS}
            actionsWidth={ACTIONS_WIDTH}
            minWidth="38rem"
            empty={
              !rows.length && (
                <ListEmpty>
                  {all.length
                    ? 'No path matches this filter.'
                    : `No config files in ${tag.tagName} yet. Add one and servers and API keys for ${tag.tagName} can read it.`}
                </ListEmpty>
              )
            }
          >
            {rows.map((c) => (
              <DataRow
                key={c.fileId}
                label={c.fileName}
                columns={COLUMNS}
                actionsWidth={ACTIONS_WIDTH}
                selected={c.fileId === open?.fileId}
                onSelect={() => setOpenId(c.fileId === open?.fileId ? null : c.fileId)}
                actions={
                  <IconButton label={`Copy path of ${c.fileName}`} icon={Copy} onClick={() => copyText(c.fileName, c.fileName)} />
                }
              >
                <Cell mono strong>
                  {c.fileName}
                </Cell>
                <Pill>{configFormat(c.fileName)}</Pill>
                <Cell mono>v{c.currentVersion}</Cell>
                <Cell muted>
                  <span title={formatDateTime(c.updatedAt)}>
                    {formatRelative(c.updatedAt)}
                    {c.updatedBy && ` · ${c.updatedBy}`}
                  </span>
                </Cell>
              </DataRow>
            ))}
          </DataList>
          {open && (
            <ConfigFilePanel
              key={open.fileId}
              file={open}
              env={tag.tagName}
              onDelete={() => setDeleting(open)}
              onClose={() => setOpenId(null)}
            />
          )}
        </div>
      )}

      <NewConfigDialog
        open={adding}
        project={project}
        defaultTagId={tag.tagId}
        onClose={() => setAdding(false)}
        onCreated={(f) => {
          setAdding(false)
          setOpenId(f.fileId)
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete config file"
        confirmLabel="Delete file"
        successMessage={`Deleted ${deleting?.fileName}.`}
        onConfirm={() => remove.mutateAsync(deleting!.fileId).then(() => setOpenId(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{deleting?.fileName}</span> from {tag.tagName}, with all of its
          versions? Servers reading it will stop getting it. This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
