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
/** .env import and export dialogs for a project's variables. */

import { Upload } from 'lucide-react'
import { useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { Input } from '@/components/form/Input'
import { Select } from '@/components/form/Select'
import { Textarea } from '@/components/form/Textarea'
import { LoadingButton } from '@/components/LoadingButton'
import { useAsyncAction } from '@/hooks/useAsyncAction'
import { Dialog } from '@/components/Dialog'
import { FormField } from '@/components/form/FormField'
import { useTagOptions } from '@/hooks/useTagOptions'
import { parseDotenv } from '@/utils/dotenv'
import { useExportDotenv, useImportDotenv } from '@/hooks/useVault'
import type { SecretKey, VaultProject } from '@/types/vault'
import { downloadText } from '@/utils/download'

/** Tag picker shared by these dialogs. */
const TagSelect = ({
  id,
  value,
  onChange,
  error,
}: {
  id: string
  value: number
  onChange: (v: number) => void
  error?: string
}) => {
  const { options } = useTagOptions()
  return (
    <FormField id={id} label="Tag" error={error} required>
      <Select id={id} value={value} onChange={(e) => onChange(Number(e.target.value))} hasError={!!error}>
        <option value={0} disabled>
          {options.length ? 'Pick a tag' : 'No tags yet: create one on the Tags page'}
        </option>
        {options.map((t) => (
          <option key={t.tagId} value={t.tagId}>
            {t.tagName}
          </option>
        ))}
      </Select>
    </FormField>
  )
}

// ── .env import ──────────────────────────────────────────

const ImportForm = ({
  project,
  existing,
  defaultTagId,
  onClose,
}: {
  project: VaultProject
  existing: SecretKey[]
  defaultTagId: number
  onClose: () => void
}) => {
  const [tagId, setTagId] = useState(defaultTagId)
  const [text, setText] = useState('')
  const [note, setNote] = useState('')
  const [tagError, setTagError] = useState<string>()
  const { mutateAsync: runImport } = useImportDotenv()
  const [state, save] = useAsyncAction(() => runImport({ projectId: project.projectId, tagId, text, note }), { successMs: 500 })
  const parsed = useMemo(() => parseDotenv(text), [text])
  const names = new Set(existing.filter((s) => s.tagId === tagId).map((s) => s.name))
  const fresh = parsed.entries.filter((e) => !names.has(e.key)).length

  const loadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) file.text().then(setText)
    e.target.value = ''
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!tagId) {
      setTagError('Pick a tag.')
      return
    }
    setTagError(undefined)
    save()
      .then((r) => {
        toast.success(`Imported: ${r.created} new, ${r.updated} changed, ${r.unchanged} unchanged.`)
        setTimeout(onClose, 500)
      })
      .catch((err: Error) => toast.error(err.message))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TagSelect id="importTag" value={tagId} onChange={setTagId} error={tagError} />
      <FormField
        id="importText"
        required
        label=".env contents"
        labelExtra={
          <label className="flex cursor-pointer items-center gap-1 text-sm text-signal hover:text-signal-strong">
            <Upload size={13} />
            Choose file
            <input type="file" accept=".env,text/plain,*" className="sr-only" onChange={loadFile} />
          </label>
        }
      >
        <Textarea
          id="importText"
          rows={8}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'# Paste a .env file\nDATABASE_URL=postgres://…\nLOG_LEVEL=info'}
          className="font-mono text-xs"
          spellCheck={false}
        />
      </FormField>
      {text.trim() && (
        <p className={parsed.errors.length ? 'text-sm text-danger' : 'text-sm text-text-muted'} role="status">
          {parsed.errors.length
            ? `Line ${parsed.errors[0]!.line}: ${parsed.errors[0]!.message}.`
            : `${parsed.entries.length} keys: ${fresh} new, ${parsed.entries.length - fresh} already here (they get a new version if the value changed).`}
        </p>
      )}
      <FormField id="importNote" label="Reason">
        <Input
          id="importNote"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Imported from .env"
          autoComplete="off"
        />
      </FormField>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton
          type="submit"
          state={state}
          loadingText="Importing"
          successText="Imported"
          disabled={!parsed.entries.length || parsed.errors.length > 0}
        >
          Import
        </LoadingButton>
      </div>
    </form>
  )
}

/** Paste or upload a .env file into `project` under one tag. */
export const ImportDotenvDialog = ({
  open,
  project,
  existing,
  defaultTagId,
  onClose,
}: {
  open: boolean
  project: VaultProject | null
  existing: SecretKey[]
  defaultTagId: number
  onClose: () => void
}) => (
  <Dialog
    open={open && !!project}
    onClose={onClose}
    title={`Import .env into ${project?.projectName}`}
    description="New names become keys; existing ones get a new version."
  >
    {project && <ImportForm project={project} existing={existing} defaultTagId={defaultTagId} onClose={onClose} />}
  </Dialog>
)

// ── .env export ──────────────────────────────────────────

const ExportForm = ({
  project,
  defaultTagId,
  tagName,
  onClose,
}: {
  project: VaultProject
  defaultTagId: number
  tagName: (id: number) => string
  onClose: () => void
}) => {
  const [tagId, setTagId] = useState(defaultTagId)
  const { mutateAsync: runExport } = useExportDotenv()
  const [state, save] = useAsyncAction(() => runExport({ projectId: project.projectId, tagId }), { successMs: 500 })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    save()
      .then(({ body, skippedHidden }) => {
        downloadText(`${project.projectName}.${tagName(tagId)}.env`, body)
        if (skippedHidden.length) {
          toast.info(
            `Left out ${skippedHidden.length} hidden key${skippedHidden.length === 1 ? '' : 's'}: ${skippedHidden.join(', ')}.`,
          )
        }
        setTimeout(onClose, 500)
      })
      .catch((err: Error) => toast.error(err.message))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <TagSelect id="exportTag" value={tagId} onChange={setTagId} />
      <p className="text-sm text-text-muted">Downloads the value in use for every key with this tag, except hidden ones.</p>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" state={state} loadingText="Exporting" successText="Downloaded" disabled={!tagId}>
          Download .env
        </LoadingButton>
      </div>
    </form>
  )
}

/** Downloads one tag's keys from `project` as a .env file. */
export const ExportDotenvDialog = ({
  open,
  project,
  defaultTagId,
  tagName,
  onClose,
}: {
  open: boolean
  project: VaultProject | null
  defaultTagId: number
  tagName: (id: number) => string
  onClose: () => void
}) => (
  <Dialog open={open && !!project} onClose={onClose} title={`Export ${project?.projectName} as .env`}>
    {project && <ExportForm project={project} defaultTagId={defaultTagId} tagName={tagName} onClose={onClose} />}
  </Dialog>
)
