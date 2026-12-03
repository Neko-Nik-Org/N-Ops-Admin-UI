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
 * Vault files (/vault/files): files for the whole organization (keystores, service accounts,
 * archives), not tied to any project or environment. Each is encrypted with the org key before it
 * reaches storage; a file can be set to need approval before it's downloaded.
 */

import { Download, Link2, ShieldCheck, ShieldOff, Trash2, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Select } from '@/components/form/Select'
import { Switch } from '@/components/form/Switch'
import { ROUTES } from '@/constants/routes'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useDeleteFile, useFiles, useRevealAccess, useSetFileApproval, useUploadFile } from '@/hooks/useVault'
import type { VaultFile } from '@/types/vault'
import { formatBytes, formatDateTime, formatRelative } from '@/utils/format'
import { fileRef, guessFileType } from '@/utils/vault'
import { FILE_TYPES, MAX_FILE_BYTES, fileNameError } from '@/validation/vault'
import {
  Cell,
  DataList,
  DataRow,
  IconButton,
  ListEmpty,
  Pill,
  RevealRequestDialog,
  ToolbarSelect,
  VaultPageHead,
  type ListColumn,
  type RevealTarget,
} from '../parts'
import { copyText } from '../listing'

const COLUMNS: readonly ListColumn[] = [
  { label: 'Name', width: 'minmax(0,1fr)' },
  { label: 'Type', width: '5.5rem' },
  { label: 'Size', width: '5rem' },
  { label: 'Uploaded', width: '9.5rem' },
]

const UploadForm = ({ onClose }: { onClose: () => void }) => {
  const [file, setFile] = useState<File | null>(null)
  const [name, setName] = useState('')
  const [type, setType] = useState<string>('Archive')
  const [approval, setApproval] = useState(false)
  const [errors, setErrors] = useState<{ file?: string; name?: string }>({})
  const upload = useUploadFile()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = {
      file: !file
        ? 'Pick a file.'
        : file.size === 0
          ? 'The file is empty.'
          : file.size > MAX_FILE_BYTES
            ? 'Files can be at most 100 MB.'
            : undefined,
      name: fileNameError(name) || undefined,
    }
    setErrors(next)
    if (next.file || next.name) return
    try {
      await upload.mutateAsync({ name: name.trim(), type, sizeBytes: file!.size, needsApproval: approval })
      toast.success(`${name.trim()} uploaded and encrypted with the org key.`)
      onClose()
    } catch (err) {
      setErrors({ name: (err as Error).message })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        Org-wide, not tied to any project. Encrypted with the org key before it reaches storage. Up to 100 MB.
      </p>
      <FormField id="file-pick" label="File" required error={errors.file}>
        <Input
          id="file-pick"
          type="file"
          hasError={!!errors.file}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null
            setFile(f)
            if (f) {
              setName(f.name)
              setType(guessFileType(f.name))
            }
            setErrors({})
          }}
        />
      </FormField>
      <FormField id="file-name" label="File name" required error={errors.name}>
        <Input
          id="file-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setErrors((x) => ({ ...x, name: undefined }))
          }}
          placeholder="backup-2026-12.tar.gz"
          autoComplete="off"
          spellCheck={false}
          maxLength={128}
          hasError={!!errors.name}
          className="font-mono"
        />
      </FormField>
      <FormField id="file-type" label="Type">
        <Select id="file-type" value={type} onChange={(e) => setType(e.target.value)}>
          {FILE_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </Select>
      </FormField>
      <Switch label="Needs approval to download" checked={approval} onChange={(e) => setApproval(e.target.checked)} />
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={upload.isPending}>
          Upload
        </LoadingButton>
      </div>
    </form>
  )
}

export const VaultFilesPage = () => {
  const { data: files, error } = useFiles()
  const canEdit = useHasPermissions('vault:project:view', 'vault:project:edit')
  const access = useRevealAccess()
  const setApproval = useSetFileApproval()
  const remove = useDeleteFile()
  const [uploading, setUploading] = useState(false)
  const [deleting, setDeleting] = useState<VaultFile | null>(null)
  const [request, setRequest] = useState<RevealTarget | null>(null)
  const [search, setSearch] = useState('')
  const [type, setType] = useState('all')

  const all = files ?? []
  const types = [...new Set(all.map((f) => f.type))].sort()
  const q = search.trim().toLowerCase()
  const rows = all
    .filter((f) => (type === 'all' || f.type === type) && (!q || f.name.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))

  const download = (f: VaultFile) => {
    const a = access(fileRef(f.fileId), f.needsApproval)
    if (a.allowed) return toast.success(`Downloading ${f.name}. Logged in the audit log.`)
    if (a.pending) return toast.info(`Still waiting for an approver on ${f.name}.`)
    setRequest({ itemRef: fileRef(f.fileId), itemName: f.name, projectName: 'the organization', action: 'download' })
  }
  const toggleApproval = async (f: VaultFile) => {
    try {
      await setApproval.mutateAsync({ fileId: f.fileId, on: !f.needsApproval })
      toast.success(f.needsApproval ? `${f.name} no longer needs approval.` : `${f.name} now needs approval to download.`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  const actionsWidth = canEdit ? '8.5rem' : '4.5rem'

  return (
    <div className="flex flex-col gap-5">
      <VaultPageHead
        eyebrow="Vault · Files"
        title="Files"
        mock
        description="Files for the whole organization, not tied to any project or environment. Encrypted with the org key before they reach storage."
        actions={
          canEdit && (
            <LoadingButton icon={<Upload size={16} />} onClick={() => setUploading(true)}>
              Upload file
            </LoadingButton>
          )
        }
      />

      {error ? (
        <p className="text-sm text-danger">Couldn't load the files: {error.message}</p>
      ) : !files ? (
        <SkeletonText lines={6} />
      ) : (
        <DataList
          label="Files"
          search={search}
          onSearch={setSearch}
          searchLabel={`Filter ${all.length} files`}
          select={
            <ToolbarSelect
              label="Type"
              value={type}
              onChange={setType}
              options={[{ value: 'all', label: 'All types' }, ...types.map((t) => ({ value: t, label: t }))]}
            />
          }
          count={`${rows.length} of ${all.length} files`}
          columns={COLUMNS}
          actionsWidth={actionsWidth}
          minWidth="42rem"
          empty={
            !rows.length && (
              <ListEmpty>
                {all.length
                  ? 'No file matches this filter.'
                  : 'No files yet. Upload keystores, backups and other files your team needs.'}
              </ListEmpty>
            )
          }
        >
          {rows.map((f) => {
            const a = access(fileRef(f.fileId), f.needsApproval)
            return (
              <DataRow
                key={f.fileId}
                label={f.name}
                columns={COLUMNS}
                actionsWidth={actionsWidth}
                onSelect={() => download(f)}
                actions={
                  <>
                    <IconButton label={`Download ${f.name}`} icon={Download} onClick={() => download(f)} />
                    <IconButton
                      label={`Copy link to ${f.name}`}
                      icon={Link2}
                      onClick={() =>
                        copyText(`${window.location.origin}${ROUTES.vaultFiles}?file=${f.fileId}`, `the link to ${f.name}`)
                      }
                    />
                    {canEdit && (
                      <IconButton
                        label={
                          f.needsApproval ? `Stop asking for approval on ${f.name}` : `Ask for approval to download ${f.name}`
                        }
                        icon={f.needsApproval ? ShieldOff : ShieldCheck}
                        onClick={() => toggleApproval(f)}
                      />
                    )}
                    {canEdit && (
                      <IconButton
                        label={`Delete ${f.name}`}
                        icon={Trash2}
                        onClick={() => setDeleting(f)}
                        className="hover:text-danger"
                      />
                    )}
                  </>
                }
              >
                <span className="flex min-w-0 items-center gap-2">
                  <Cell mono strong>
                    {f.name}
                  </Cell>
                  {a.pending ? (
                    <Pill dashed>Waiting for approver</Pill>
                  ) : a.open ? (
                    <Pill tone="ok">Open</Pill>
                  ) : f.needsApproval ? (
                    <Pill tone="violet">Needs approval</Pill>
                  ) : null}
                </span>
                <Pill>{f.type}</Pill>
                <Cell mono>{formatBytes(f.sizeBytes)}</Cell>
                <Cell muted>
                  <span title={formatDateTime(f.createdAt)}>
                    {formatRelative(f.createdAt)} · {f.createdBy}
                  </span>
                </Cell>
              </DataRow>
            )
          })}
        </DataList>
      )}
      <p className="text-xs text-text-muted">
        The database keeps the name, size and hash. The encrypted file itself lives in blob storage. Every download is in the
        audit log, and a link only works for people your policies allow.
      </p>

      <Dialog open={uploading} title="Upload file" onClose={() => setUploading(false)}>
        {uploading && <UploadForm onClose={() => setUploading(false)} />}
      </Dialog>
      <RevealRequestDialog target={request} onClose={() => setRequest(null)} />
      <ConfirmDialog
        open={!!deleting}
        title="Delete file"
        confirmLabel="Delete file"
        successMessage={`Deleted ${deleting?.name}.`}
        onConfirm={() => remove.mutateAsync(deleting!.fileId)}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{deleting?.name}</span> from the vault? This can't be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}
