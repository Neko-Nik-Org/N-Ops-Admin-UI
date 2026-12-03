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
/** Config file panels: the opened file beside the list (content, edit, versions, diff), and the new-file dialog. */

import { Download, History, RotateCcw, Upload } from 'lucide-react'
import { useState, type ChangeEvent, type FormEvent, type KeyboardEvent } from 'react'
import { toast } from 'react-toastify'
import { Badge } from '@/components/Badge'
import { Input } from '@/components/form/Input'
import { Select } from '@/components/form/Select'
import { Textarea } from '@/components/form/Textarea'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { useAsyncAction } from '@/hooks/useAsyncAction'
import { Dialog } from '@/components/Dialog'
import { DiffView } from '@/pages/vault/DiffView'
import { FormField } from '@/components/form/FormField'
import { useTagOptions } from '@/hooks/useTagOptions'
import { useConfigContent, useConfigVersions, useCreateConfig, useRollbackConfig, useSaveConfig } from '@/hooks/useVault'
import type { ConfigFile, VaultProject } from '@/types/vault'
import { cn } from '@/utils/cn'
import { downloadText } from '@/utils/download'
import { formatBytes, formatDateTime, formatRelative } from '@/utils/format'
import { MAX_CONFIG_BYTES } from '@/constants/vault'
import { configFormat } from '@/utils/vault'
import { DetailPanel, ValueBox, VersionList, WarnNote } from '../parts'
import { copyText } from '../listing'

/** Version list plus a diff of the picked version against the one in use. */
const ConfigHistory = ({ file, current }: { file: ConfigFile; current: string }) => {
  const { data: versions } = useConfigVersions(file.fileId)
  const [picked, setPicked] = useState<number | null>(null)
  const { data: pickedVersion, isLoading } = useConfigContent(file.fileId, picked)
  const { mutateAsync: rollback } = useRollbackConfig()
  const [state, run] = useAsyncAction((version: number) => rollback({ fileId: file.fileId, version }), { successMs: 600 })

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-[240px_1fr]">
      <ol className="flex flex-col gap-1" aria-label="Versions">
        {versions?.map((v) => (
          <li key={v.version}>
            <button
              type="button"
              onClick={() => setPicked(v.version)}
              aria-pressed={picked === v.version}
              className={cn(
                'w-full rounded-md border px-3 py-2 text-left transition-colors',
                picked === v.version ? 'border-signal bg-signal/10' : 'border-transparent hover:bg-ink',
              )}
            >
              <span className="flex items-center gap-2">
                <span className="font-mono text-sm font-semibold text-text">v{v.version}</span>
                {v.version === file.currentVersion && <Badge tone="signal">In use</Badge>}
              </span>
              <span className="block truncate text-xs text-text-muted" title={formatDateTime(v.createdAt)}>
                {v.createdBy} · {formatRelative(v.createdAt)}
              </span>
              {v.note && <span className="block truncate text-xs text-text-muted">{v.note}</span>}
            </button>
          </li>
        ))}
      </ol>
      <div className="min-w-0">
        {picked === null ? (
          <p className="py-6 text-sm text-text-muted">Pick a version to compare it with the one in use.</p>
        ) : isLoading || !pickedVersion ? (
          <SkeletonText lines={6} />
        ) : (
          <div className="flex flex-col gap-3">
            <DiffView
              before={pickedVersion.content}
              after={current}
              beforeLabel={`v${picked}`}
              afterLabel={`v${file.currentVersion} (in use)`}
            />
            <div className="flex flex-wrap justify-end gap-2">
              <LoadingButton
                variant="ghost"
                size="sm"
                icon={<Download size={14} />}
                onClick={() => downloadText(`${file.fileName}.v${picked}`, pickedVersion.content)}
              >
                Download v{picked}
              </LoadingButton>
              {picked !== file.currentVersion && (
                <LoadingButton
                  variant="secondary"
                  size="sm"
                  icon={<RotateCcw size={13} />}
                  state={state}
                  onClick={() =>
                    run(picked)
                      .then(() => toast.success(`${file.fileName} now uses v${picked}.`))
                      .catch((e: Error) => toast.error(e.message))
                  }
                >
                  Use v{picked}
                </LoadingButton>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

/** The opened file's body: its content (or the editor), its buttons, and its versions. */
const ConfigBody = ({ file, content, onDelete }: { file: ConfigFile; content: string; onDelete: () => void }) => {
  const { data: versions } = useConfigVersions(file.fileId)
  const { mutateAsync: rollback } = useRollbackConfig()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(content)
  const [note, setNote] = useState('')
  const [comparing, setComparing] = useState(false)
  const { mutateAsync: saveVersion } = useSaveConfig()
  const [state, save] = useAsyncAction(() => saveVersion({ fileId: file.fileId, content: draft, note }), { successMs: 600 })
  const next = file.latestVersion + 1

  const submit = () => {
    if (draft === content || state !== 'idle') return
    save()
      .then(() => {
        toast.success(`Saved ${file.fileName} as v${next}.`)
        setEditing(false)
      })
      .catch((e: Error) => toast.error(e.message))
  }
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 's') {
      e.preventDefault()
      submit()
    }
  }
  const roll = (version: number) =>
    rollback({ fileId: file.fileId, version })
      .then(() => toast.success(`${file.fileName} now uses v${version}.`))
      .catch((e: Error) => toast.error(e.message))

  return (
    <>
      {file.currentVersion !== file.latestVersion && (
        <WarnNote>Rolled back: v{file.latestVersion} is newer than the version in use.</WarnNote>
      )}
      {editing ? (
        <div className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-text-muted">
            New content
            <Textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={onKeyDown}
              rows={Math.min(24, Math.max(9, draft.split('\n').length + 1))}
              className="font-mono text-xs leading-5"
              spellCheck={false}
              wrap="off"
              autoFocus
            />
          </label>
          <Input
            aria-label="Reason for the change"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What changed? (optional)"
          />
          <span className="text-xs text-text-muted">Saving creates v{next}. Servers and apps get it on their next read.</span>
          <div className="flex gap-2">
            <LoadingButton
              size="sm"
              state={state}
              loadingText="Saving"
              successText="Saved"
              disabled={draft === content}
              onClick={submit}
            >
              Save v{next}
            </LoadingButton>
            <LoadingButton
              size="sm"
              variant="secondary"
              onClick={() => {
                setDraft(content)
                setEditing(false)
              }}
            >
              Cancel
            </LoadingButton>
          </div>
        </div>
      ) : (
        <>
          <ValueBox
            label="Content"
            value={content || '(empty)'}
            muted={!content}
            onCopy={() => copyText(content, `the contents of ${file.fileName}`)}
          />
          <div className="flex flex-wrap gap-2">
            <LoadingButton size="sm" onClick={() => setEditing(true)}>
              Edit
            </LoadingButton>
            <LoadingButton
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              onClick={() => downloadText(file.fileName.split('/').pop() || file.fileName, content)}
            >
              Download
            </LoadingButton>
            <LoadingButton
              size="sm"
              variant="ghost"
              className="border border-danger/40 text-danger"
              aria-label={`Delete ${file.fileName}`}
              onClick={onDelete}
            >
              Delete
            </LoadingButton>
          </div>
        </>
      )}
      <VersionList
        items={versions?.map((v) => {
          const current = v.version === file.currentVersion
          return {
            version: v.version,
            current,
            title: formatDateTime(v.createdAt),
            sub: [formatRelative(v.createdAt), v.createdBy, v.note].filter(Boolean).join(' · '),
            onRollback: current ? undefined : () => roll(v.version),
          }
        })}
      />
      {versions && versions.length > 1 && (
        <button
          type="button"
          onClick={() => setComparing(true)}
          className="flex items-center gap-1.5 self-start text-xs font-semibold text-signal hover:text-signal-strong"
        >
          <History size={13} aria-hidden="true" />
          Compare versions
        </button>
      )}
      <Dialog open={comparing} size="xl" title={`Versions of ${file.fileName}`} onClose={() => setComparing(false)}>
        {comparing && <ConfigHistory file={file} current={content} />}
      </Dialog>
    </>
  )
}

/** The opened config file, beside the list: loads the version in use and shows it. */
export const ConfigFilePanel = ({
  file,
  env,
  onDelete,
  onClose,
}: {
  file: ConfigFile
  env: string
  onDelete: () => void
  onClose: () => void
}) => {
  const { data, isLoading, error } = useConfigContent(file.fileId, null, file.currentVersion)
  return (
    <DetailPanel
      wide
      kind={`Config file · ${env}`}
      title={file.fileName}
      meta={
        <span title={formatDateTime(file.updatedAt)}>
          {configFormat(file.fileName)} · v{file.currentVersion} · {formatBytes(file.sizeBytes)} · updated{' '}
          {formatRelative(file.updatedAt)}
          {file.updatedBy && ` by ${file.updatedBy}`}
        </span>
      }
      onClose={onClose}
    >
      {isLoading ? (
        <SkeletonText lines={8} />
      ) : error || !data ? (
        <p className="text-sm text-text-muted">
          Couldn't open {file.fileName}: {error?.message}
        </p>
      ) : (
        <ConfigBody key={`${file.fileId}-${file.currentVersion}`} file={file} content={data.content} onDelete={onDelete} />
      )}
    </DetailPanel>
  )
}

// ── New file ─────────────────────────────────────────────

const NewConfigForm = ({
  project,
  defaultTagId,
  onClose,
  onCreated,
}: {
  project: VaultProject
  defaultTagId: number
  onClose: () => void
  onCreated: (file: ConfigFile) => void
}) => {
  const { options } = useTagOptions()
  const [fileName, setFileName] = useState('')
  const [tagId, setTagId] = useState(defaultTagId)
  const [content, setContent] = useState('')
  const [errors, setErrors] = useState<{ name?: string; tag?: string }>({})
  const { mutateAsync: create } = useCreateConfig()
  const [state, save] = useAsyncAction(
    () => create({ projectId: project.projectId, input: { fileName, tagId, content, note: '' } }),
    { successMs: 400 },
  )

  const loadFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_CONFIG_BYTES) {
      toast.error(`Files can be up to ${MAX_CONFIG_BYTES / 1024} KB.`)
      return
    }
    if (!fileName) setFileName(file.name)
    file.text().then(setContent)
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: typeof errors = {}
    if (!/^[\w.-]{1,100}$/.test(fileName)) next.name = 'Use letters, numbers, dots, dashes or underscores (no folders).'
    if (!tagId) next.tag = 'Pick a tag.'
    setErrors(next)
    if (Object.keys(next).length) return
    save()
      .then((file) => {
        toast.success(`Created ${file.fileName}.`)
        onCreated(file)
        setTimeout(onClose, 400)
      })
      .catch((err: Error) => toast.error(err.message))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[3fr_2fr]">
        <FormField id="configName" required label="File name" error={errors.name}>
          <Input
            id="configName"
            value={fileName}
            onChange={(e) => setFileName(e.target.value)}
            placeholder="nginx.conf"
            className="font-mono"
            autoComplete="off"
            spellCheck={false}
            autoFocus
            hasError={!!errors.name}
          />
        </FormField>
        <FormField id="configTag" required label="Tag" error={errors.tag}>
          <Select id="configTag" value={tagId} onChange={(e) => setTagId(Number(e.target.value))} hasError={!!errors.tag}>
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
      </div>
      <FormField
        id="configContent"
        label="Contents"
        labelExtra={
          <label className="flex cursor-pointer items-center gap-1 text-sm text-signal hover:text-signal-strong">
            <Upload size={13} />
            Upload file
            <input type="file" className="sr-only" onChange={loadFile} />
          </label>
        }
      >
        <Textarea
          id="configContent"
          rows={10}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="font-mono text-xs"
          spellCheck={false}
          wrap="off"
        />
      </FormField>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" state={state} loadingText="Creating" successText="Created">
          Create file
        </LoadingButton>
      </div>
    </form>
  )
}

/** Creates a config file in `project`, typed in or uploaded. */
export const NewConfigDialog = ({
  open,
  project,
  defaultTagId,
  onClose,
  onCreated,
}: {
  open: boolean
  project: VaultProject | null
  defaultTagId: number
  onClose: () => void
  onCreated: (file: ConfigFile) => void
}) => (
  <Dialog
    open={open && !!project}
    onClose={onClose}
    size="lg"
    title={`New config file in ${project?.projectName}`}
    description="Text files up to 256 KB. Each save keeps the previous version."
  >
    {project && <NewConfigForm project={project} defaultTagId={defaultTagId} onClose={onClose} onCreated={onCreated} />}
  </Dialog>
)
