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
 * My vault · Files: folders and files with a path at the top, search, New folder and Upload (or
 * drop files on the page). A file opens in a details panel with its sharing; anything can be shared
 * from its row.
 */

import { ChevronRight, Download, Folder, FolderPlus, Link2, Share, Upload, Users, X } from 'lucide-react'
import { useRef, useState, type DragEvent, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { Input } from '@/components/form/Input'
import { SearchInput } from '@/components/form/SearchInput'
import { useCreateMyFolder, useDeleteMyFile, useUploadMyFile } from '@/hooks/useMyVault'
import type { MyFile, MyFolder, ShareTarget } from '@/types/myVault'
import { cn } from '@/utils/cn'
import { formatBytes, formatDateTime, formatRelative } from '@/utils/format'
import { SharingChips } from './ShareDialog'
import { EXPIRY_LABEL } from './sharing'

const GRID = 'minmax(0,1fr) 12rem 5.5rem 7rem 4.75rem'

/** Tile colours by file type. */
const extTone = (ext: string) =>
  ext === 'PDF'
    ? 'bg-warning/15 text-warning'
    : ['PNG', 'JPG', 'JPEG', 'GIF', 'SVG', 'WEBP'].includes(ext)
      ? 'bg-accent-secondary/15 text-accent-secondary'
      : ['MD', 'XLSX', 'CSV', 'TXT'].includes(ext)
        ? 'bg-signal/15 text-signal'
        : 'bg-text/[0.07] text-text-muted'

const RowButton = ({ label, icon: Icon, onClick }: { label: string; icon: typeof Share; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label.split(' ')[0]}
    className="flex size-8 items-center justify-center rounded-md text-text-muted hover:bg-text/[0.07] hover:text-text"
  >
    <Icon size={16} aria-hidden="true" />
  </button>
)

const FileDetails = ({
  file,
  path,
  onShare,
  onDownload,
  onDelete,
  onClose,
}: {
  file: MyFile
  path: string
  onShare: () => void
  onDownload: () => void
  onDelete: () => void
  onClose: () => void
}) => {
  const link = file.sharing.link?.on ? file.sharing.link : null
  const lines = [
    ...file.sharing.people.map((p) => ({
      key: `u${p.userId}`,
      icon: Users,
      title: p.name,
      sub: p.role === 'edit' ? 'Can edit' : 'Can view',
    })),
    ...(link
      ? [
          {
            key: 'link',
            icon: Link2,
            title: 'Public link',
            sub: [
              link.passwordOn ? 'Password' : 'No password',
              EXPIRY_LABEL[link.expires],
              link.allowDownload ? 'Download on' : 'View only',
            ].join(' · '),
          },
        ]
      : []),
  ]
  return (
    <aside
      aria-label="File details"
      className="flex w-80 shrink-0 flex-col gap-3.5 self-start rounded-xl border border-border bg-surface-raised px-4.5 pt-4 pb-4.5"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">File</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="flex size-7.5 items-center justify-center rounded-md text-text-muted hover:bg-text/[0.07] hover:text-text"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="flex h-35 items-center justify-center rounded-xl bg-ink/60 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [background-size:14px_14px]">
        <span
          className={cn(
            'flex h-19.5 w-16 items-end justify-center rounded-lg border border-border pb-3 font-mono text-xs font-bold',
            extTone(file.ext),
          )}
        >
          {file.ext || 'FILE'}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-[15px] font-semibold break-all text-text">{file.name}</span>
        <span className="text-xs text-text-muted">
          {[file.ext, formatBytes(file.sizeBytes), `modified ${formatRelative(file.updatedAt)}`].filter(Boolean).join(' · ')}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <LoadingButton size="sm" icon={<Share size={14} />} onClick={onShare}>
          Share
        </LoadingButton>
        <LoadingButton size="sm" variant="secondary" icon={<Download size={14} />} onClick={onDownload}>
          Download
        </LoadingButton>
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Sharing</span>
        {!lines.length && <span className="text-sm text-text/85">Only you. Share it with people in your org or by link.</span>}
        {lines.map(({ key, icon: Icon, title, sub }) => (
          <div key={key} className="flex items-center gap-2.5">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-ink text-text-muted">
              <Icon size={14} aria-hidden="true" />
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold text-text">{title}</span>
              <span className="text-xs text-text-muted">{sub}</span>
            </span>
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-2.5 gap-y-2 border-t border-border pt-3 text-sm">
        <dt className="text-text-muted">Folder</dt>
        <dd className="break-all text-text">{path}</dd>
        <dt className="text-text-muted">Modified</dt>
        <dd className="text-text" title={formatDateTime(file.updatedAt)}>
          {formatRelative(file.updatedAt)}
        </dd>
        <dt className="text-text-muted">Owner</dt>
        <dd className="text-text">You</dd>
      </dl>
      <LoadingButton size="sm" variant="ghost" className="self-start border border-danger/40 text-danger" onClick={onDelete}>
        Delete file
      </LoadingButton>
    </aside>
  )
}

export const FilesTab = ({
  folders,
  files,
  onShare,
}: {
  folders: readonly MyFolder[]
  files: readonly MyFile[]
  onShare: (target: ShareTarget) => void
}) => {
  const createFolder = useCreateMyFolder()
  const upload = useUploadMyFile()
  const remove = useDeleteMyFile()
  const picker = useRef<HTMLInputElement>(null)
  const [here, setHere] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<number | null>(null)
  const [newFolder, setNewFolder] = useState<{ name: string; error: string } | null>(null)
  const [deleting, setDeleting] = useState<MyFile | null>(null)
  const [dragging, setDragging] = useState(false)

  const byId = (id: number | null) => folders.find((f) => f.folderId === id) ?? null
  const current = byId(here)
  const hereId = current ? current.folderId : null
  const pathOf = (id: number | null): MyFolder[] => {
    const out: MyFolder[] = []
    for (let f = byId(id); f; f = byId(f.parentId)) out.unshift(f)
    return out
  }
  const pathLabel = (id: number | null) => ['My files', ...pathOf(id).map((f) => f.name)].join(' / ')
  const hereName = current?.name ?? 'My files'

  const q = search.trim().toLowerCase()
  const subFolders = (q ? folders.filter((f) => f.name.toLowerCase().includes(q)) : folders.filter((f) => f.parentId === hereId))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
  const fileRows = (q ? files.filter((f) => f.name.toLowerCase().includes(q)) : files.filter((f) => f.folderId === hereId))
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name))
  const open = files.find((f) => f.fileId === selected) ?? null

  const go = (id: number | null) => {
    setHere(id)
    setSearch('')
    setSelected(null)
  }
  const uploadAll = async (list: FileList | null) => {
    for (const f of Array.from(list ?? [])) {
      try {
        const made = await upload.mutateAsync({ folderId: hereId, name: f.name, sizeBytes: f.size })
        setSelected(made.fileId)
        toast.success(`Uploaded ${f.name} to ${hereName}.`)
      } catch (err) {
        toast.error((err as Error).message)
      }
    }
  }
  const submitFolder = async (e: FormEvent) => {
    e.preventDefault()
    if (!newFolder) return
    try {
      await createFolder.mutateAsync({ name: newFolder.name, parentId: hereId })
      toast.success(`Folder ${newFolder.name.trim()} created.`)
      setNewFolder(null)
    } catch (err) {
      setNewFolder({ ...newFolder, error: (err as Error).message })
    }
  }
  const download = (f: MyFile) => toast.success(`Downloading ${f.name}.`)
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    uploadAll(e.dataTransfer.files)
  }

  return (
    <div
      className="flex items-start gap-4"
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false)
      }}
      onDrop={onDrop}
    >
      <div className="flex min-w-0 flex-auto flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <nav aria-label="Folder path" className="flex min-w-0 flex-[1_1_16rem] flex-wrap items-center gap-0.5">
            {q ? (
              <span aria-current="page" className="px-1.5 text-base font-semibold text-text">
                Search results
              </span>
            ) : (
              [null, ...pathOf(hereId).map((f) => f.folderId)].map((id, i, all) => {
                const last = i === all.length - 1
                return (
                  <span key={id ?? 'root'} className="flex items-center gap-0.5">
                    {i > 0 && <ChevronRight size={14} aria-hidden="true" className="text-text-muted" />}
                    <button
                      type="button"
                      onClick={() => go(id)}
                      aria-current={last ? 'page' : undefined}
                      className={cn(
                        'h-7.5 rounded-md px-1.5 text-base font-semibold',
                        last ? 'text-text' : 'text-text-muted hover:text-text',
                      )}
                    >
                      {id === null ? 'My files' : byId(id)?.name}
                    </button>
                  </span>
                )
              })
            )}
          </nav>
          <SearchInput
            value={search}
            onChange={(v) => {
              setSearch(v)
              setSelected(null)
            }}
            placeholder="Search my files"
            className="w-60"
          />
          <LoadingButton
            size="sm"
            variant="secondary"
            icon={<FolderPlus size={14} />}
            onClick={() => setNewFolder({ name: '', error: '' })}
          >
            New folder
          </LoadingButton>
          <LoadingButton size="sm" icon={<Upload size={14} />} loading={upload.isPending} onClick={() => picker.current?.click()}>
            Upload
          </LoadingButton>
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(e) => {
              uploadAll(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        <div
          role="table"
          aria-label={hereName}
          className={cn(
            'overflow-hidden rounded-xl border bg-surface-raised',
            dragging ? 'border-signal border-dashed' : 'border-border',
          )}
        >
          <div className="overflow-x-auto">
            <div className="min-w-[40rem]">
              <div
                role="row"
                className="grid h-9.5 items-center gap-3 border-b border-border px-3.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase"
                style={{ gridTemplateColumns: GRID }}
              >
                <span role="columnheader">Name</span>
                <span role="columnheader">Sharing</span>
                <span role="columnheader">Size</span>
                <span role="columnheader">Modified</span>
                <span role="columnheader" className="sr-only">
                  Actions
                </span>
              </div>
              {newFolder && (
                <form
                  onSubmit={submitFolder}
                  noValidate
                  className="flex flex-wrap items-center gap-2.5 border-b border-border bg-ink/40 px-3.5 py-2.5"
                >
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
                    <Folder size={17} aria-hidden="true" />
                  </span>
                  <Input
                    value={newFolder.name}
                    onChange={(e) => setNewFolder({ name: e.target.value, error: '' })}
                    aria-label="Folder name"
                    placeholder="Folder name"
                    autoFocus
                    hasError={!!newFolder.error}
                    className="min-w-0 flex-[1_1_12rem]"
                  />
                  <LoadingButton size="sm" type="submit" loading={createFolder.isPending}>
                    Create
                  </LoadingButton>
                  <LoadingButton size="sm" variant="secondary" onClick={() => setNewFolder(null)}>
                    Cancel
                  </LoadingButton>
                  {newFolder.error && (
                    <p role="alert" className="basis-full text-xs text-danger">
                      {newFolder.error}
                    </p>
                  )}
                </form>
              )}
              <div className="max-h-[35rem] overflow-y-auto [&>*+*]:border-t [&>*+*]:border-border/70">
                {subFolders.map((f) => (
                  <div
                    key={`d${f.folderId}`}
                    role="row"
                    className="grid min-h-13 items-center gap-3 px-3.5 hover:bg-text/[0.03]"
                    style={{ gridTemplateColumns: GRID }}
                  >
                    <button
                      type="button"
                      onClick={() => go(f.folderId)}
                      className="flex min-w-0 items-center gap-3 py-2 text-left"
                    >
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-warning/15 text-warning">
                        <Folder size={17} aria-hidden="true" />
                      </span>
                      <span className="truncate text-sm font-semibold text-text">
                        {f.name}
                        {q && <span className="font-normal text-text-muted"> · {pathLabel(f.parentId)}</span>}
                      </span>
                    </button>
                    <SharingChips sharing={f.sharing} />
                    <span className="font-mono text-xs text-text-muted">—</span>
                    <span className="text-xs text-text-muted" title={formatDateTime(f.updatedAt)}>
                      {formatRelative(f.updatedAt)}
                    </span>
                    <span className="flex justify-end gap-0.5">
                      <RowButton
                        label={`Share ${f.name}`}
                        icon={Share}
                        onClick={() => onShare({ kind: 'folder', id: f.folderId })}
                      />
                    </span>
                  </div>
                ))}
                {fileRows.map((f) => {
                  const on = f.fileId === open?.fileId
                  return (
                    <div
                      key={`f${f.fileId}`}
                      role="row"
                      className={cn(
                        'grid min-h-13 items-center gap-3 px-3.5',
                        on ? 'bg-surface shadow-[inset_2px_0_0_var(--color-signal)]' : 'hover:bg-text/[0.03]',
                      )}
                      style={{ gridTemplateColumns: GRID }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelected(on ? null : f.fileId)}
                        aria-pressed={on}
                        className="flex min-w-0 items-center gap-3 py-2 text-left"
                      >
                        <span
                          className={cn(
                            'flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-[9px] font-bold',
                            extTone(f.ext),
                          )}
                        >
                          {f.ext || 'FILE'}
                        </span>
                        <span className="truncate text-sm font-semibold text-text">
                          {f.name}
                          {q && <span className="font-normal text-text-muted"> · {pathLabel(f.folderId)}</span>}
                        </span>
                      </button>
                      <SharingChips sharing={f.sharing} />
                      <span className="font-mono text-xs text-text/85">{formatBytes(f.sizeBytes)}</span>
                      <span className="text-xs text-text-muted" title={formatDateTime(f.updatedAt)}>
                        {formatRelative(f.updatedAt)}
                      </span>
                      <span className="flex justify-end gap-0.5">
                        <RowButton
                          label={`Share ${f.name}`}
                          icon={Share}
                          onClick={() => onShare({ kind: 'file', id: f.fileId })}
                        />
                        <RowButton label={`Download ${f.name}`} icon={Download} onClick={() => download(f)} />
                      </span>
                    </div>
                  )
                })}
                {!subFolders.length && !fileRows.length && (
                  <p className="px-3.5 py-6.5 text-sm text-text-muted">
                    {q ? 'No files or folders match.' : 'This folder is empty. Upload a file or make a folder.'}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
        <p className="text-xs text-text-muted">
          Drop files anywhere on this page to upload them to {hereName}. Sharing a folder shares everything inside it.
        </p>
      </div>

      {open && (
        <FileDetails
          key={open.fileId}
          file={open}
          path={pathLabel(open.folderId)}
          onShare={() => onShare({ kind: 'file', id: open.fileId })}
          onDownload={() => download(open)}
          onDelete={() => setDeleting(open)}
          onClose={() => setSelected(null)}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        title="Delete file"
        confirmLabel="Delete file"
        successMessage={`Deleted ${deleting?.name}.`}
        onConfirm={() => remove.mutateAsync(deleting!.fileId).then(() => setSelected(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-medium text-text">{deleting?.name}</span> from My vault? Anyone you shared it with loses
          access, and its link stops working. This can't be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}
