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
/** The Env folder: a project's keys, with a preview pane for the selected key. */

import { Download, Eye, EyeOff, History, KeyRound, Lock, PencilLine, Plus, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { Badge } from '@/components/Badge'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { CopyButton } from '@/components/CopyButton'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { vaultPath } from '@/constants/routes'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useSelectedItem } from '@/hooks/useSelectedItem'
import { useTagOptions } from '@/hooks/useTagOptions'
import { useTagFilter } from '@/hooks/useTags'
import { useDeleteSecret, useRevealSecret, useSecrets, useSecretVersions } from '@/hooks/useVault'
import { DetailsList, FolderLayout, FolderPage, ListCard, PreviewCard, SectionToolbar } from '@/pages/vault/ExplorerParts'
import type { SecretKey, VaultProject } from '@/types/vault'
import { formatDateTime, formatRelative, matchesSearch } from '@/utils/format'
import {
  ExportDotenvDialog,
  ImportDotenvDialog,
  SecretDialog,
  SecretHistoryDialog,
  type SecretDialogState,
} from './SecretDialogs'
import { errorStatus } from '@/utils/apiError'

/** A key's preview: its value (reveal / copy, unless hidden), tag, version and actions. */
const KeyPreview = ({
  secret,
  tagName,
  onNewVersion,
  onHistory,
  onDelete,
}: {
  secret: SecretKey
  tagName: (id: number) => string
  /** Absent without `vault:keys:edit`. */
  onNewVersion?: () => void
  onHistory: () => void
  /** Absent without `vault:keys:delete`. */
  onDelete?: () => void
}) => {
  const { mutateAsync: revealVersion } = useRevealSecret()
  const reveal = () => revealVersion({ secretId: secret.secretId, version: secret.currentVersion })
  const [value, setValue] = useState<string | undefined>()
  // the newest version, to tell when the key was rolled back (the key list doesn't say)
  const { data: versions } = useSecretVersions(secret)
  const latestVersion = versions?.[0]?.version

  /** Shows or hides the value; showing it fetches (and audits) the version in use. */
  const toggle = async () => {
    if (value !== undefined) return setValue(undefined)
    try {
      setValue(await reveal())
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {secret.isHidden ? (
          <Lock size={32} className="shrink-0 text-text-muted" aria-hidden="true" />
        ) : (
          <KeyRound size={32} className="shrink-0 text-signal" aria-hidden="true" />
        )}
        <div className="min-w-0">
          <h2 className="truncate font-mono font-semibold text-text">{secret.name}</h2>
          <p className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
            Key ·
            <Badge tone="accent" mono>
              {tagName(secret.tagId)}
            </Badge>
          </p>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-ink/40 p-3">
        <p className="mb-1.5 text-xs text-text-muted">Value (v{secret.currentVersion})</p>
        {secret.isHidden ? (
          <p className="flex items-center gap-1.5 text-sm text-text-muted">
            <Lock size={13} aria-hidden="true" />
            Hidden: it can be used, but not shown, copied or exported.
          </p>
        ) : (
          <div className="flex items-center gap-1">
            <code className="min-w-0 flex-1 font-mono text-xs break-all text-text">{value ?? '••••••••••••'}</code>
            <LoadingButton
              variant="ghost"
              size="sm"
              icon={value !== undefined ? <EyeOff size={14} /> : <Eye size={14} />}
              aria-label={`${value !== undefined ? 'Hide' : 'Reveal'} ${secret.name}`}
              onClick={toggle}
            />
            <CopyButton label={`Copy ${secret.name}`} getText={() => (value !== undefined ? Promise.resolve(value) : reveal())} />
          </div>
        )}
      </div>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
        <dt className="text-text-muted">Version</dt>
        <dd className="text-text">
          v{secret.currentVersion}
          {latestVersion !== undefined && secret.currentVersion !== latestVersion && (
            <Badge tone="warning" className="ml-1.5">
              rolled back from v{latestVersion}
            </Badge>
          )}
        </dd>
        <dt className="text-text-muted">Modified</dt>
        <dd className="text-text" title={formatDateTime(secret.updatedAt)}>
          {formatRelative(secret.updatedAt)}
        </dd>
        <dt className="text-text-muted">Created</dt>
        <dd className="text-text" title={formatDateTime(secret.createdAt)}>
          {formatRelative(secret.createdAt)}
        </dd>
      </dl>

      <div className="flex flex-wrap gap-2 border-t border-border pt-4">
        {onNewVersion && (
          <LoadingButton variant="secondary" size="sm" icon={<PencilLine size={14} />} onClick={onNewVersion}>
            New version
          </LoadingButton>
        )}
        <LoadingButton variant="ghost" size="sm" icon={<History size={14} />} onClick={onHistory}>
          History
        </LoadingButton>
        {onDelete && (
          <LoadingButton
            variant="ghost"
            size="sm"
            icon={<Trash2 size={14} />}
            aria-label={`Delete ${secret.name}`}
            title="Delete"
            onClick={onDelete}
          />
        )}
      </div>
    </div>
  )
}

/** The Env folder: a project's keys. Double-click (or Enter) opens a key's history. */
export const EnvView = ({ project }: { project: VaultProject }) => {
  const navigate = useNavigate()
  const canView = useHasPermissions('vault:keys:view')
  const canCreate = useHasPermissions('vault:keys:view', 'vault:keys:create')
  const canEdit = useHasPermissions('vault:keys:view', 'vault:keys:edit')
  const canDelete = useHasPermissions('vault:keys:view', 'vault:keys:delete')
  const { data: secrets, isLoading: loadingSecrets, error } = useSecrets(canView ? project.projectId : null)
  const isLoading = canView && (loadingSecrets || (!secrets && !error))
  const denied = !canView || errorStatus(error) === 403
  const { tagName } = useTagOptions()
  const tags = useTagFilter()
  const { mutateAsync: remove } = useDeleteSecret()
  const [selectedId, select] = useSelectedItem()
  const [dialog, setDialog] = useState<SecretDialogState>({ kind: 'closed' })
  const [history, setHistory] = useState<SecretKey | null>(null)
  const [deleting, setDeleting] = useState<SecretKey | null>(null)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [search, setSearch] = useState('')
  const defaultTagId = tags.selectedTag?.tagId ?? 0

  const visible = (secrets ?? [])
    .filter((s) => tags.keep(s.tagId) && matchesSearch(search, s.name))
    .sort((a, b) => a.name.localeCompare(b.name) || tagName(a.tagId).localeCompare(tagName(b.tagId)))
  const selected = visible.find((s) => s.secretId === selectedId) ?? null

  return (
    <>
      <FolderPage
        header={
          <SectionToolbar
            actions={
              !denied && (
                <>
                  {canCreate && canEdit && (
                    <LoadingButton variant="ghost" icon={<Upload size={14} />} onClick={() => setImporting(true)}>
                      Import .env
                    </LoadingButton>
                  )}
                  <LoadingButton
                    variant="ghost"
                    icon={<Download size={14} />}
                    disabled={!secrets?.length}
                    onClick={() => setExporting(true)}
                  >
                    Export
                  </LoadingButton>
                  {canCreate && (
                    <LoadingButton icon={<Plus size={15} />} onClick={() => setDialog({ kind: 'create' })}>
                      New key
                    </LoadingButton>
                  )}
                </>
              )
            }
          />
        }
      >
        <FolderLayout
          list={
            <ListCard listOnly title="Keys" count={visible.length} search={search} onSearch={setSearch} note={tags.note}>
              {denied ? (
                <p className="p-4 text-sm text-text-muted">
                  You need the “View secret keys” permission (vault:keys:view) to see this project's keys.
                </p>
              ) : error ? (
                <p className="p-4 text-sm text-danger">Couldn't load the keys: {error.message}</p>
              ) : isLoading ? (
                <SkeletonText lines={6} />
              ) : (
                <DetailsList
                  label="Contents of Env"
                  rows={visible}
                  rowId={(s) => s.secretId}
                  name={(s) => <span className="font-mono">{s.name}</span>}
                  icon={(s) =>
                    s.isHidden ? <Lock size={15} className="text-text-muted" /> : <KeyRound size={15} className="text-signal" />
                  }
                  columns={[
                    ...(tags.show
                      ? [
                          {
                            key: 'tag',
                            label: 'Tag',
                            render: (s: SecretKey) => (
                              <Badge tone="accent" mono>
                                {tagName(s.tagId)}
                              </Badge>
                            ),
                          },
                        ]
                      : []),
                    {
                      key: 'version',
                      label: 'Version',
                      render: (s) => `v${s.currentVersion}`,
                    },
                    {
                      key: 'modified',
                      label: 'Modified',
                      render: (s) => <span title={formatDateTime(s.updatedAt)}>{formatRelative(s.updatedAt)}</span>,
                    },
                  ]}
                  selectedId={selectedId}
                  onSelect={select}
                  onOpen={setHistory}
                  onDelete={canDelete ? setDeleting : undefined}
                  onUp={() => navigate(vaultPath())}
                  empty={
                    secrets?.length
                      ? 'No keys match your search.'
                      : tags.selectedTag
                        ? `No keys with tag ${tags.selectedTag.tagName} yet.`
                        : 'No keys yet. Add one or import a .env file.'
                  }
                />
              )}
            </ListCard>
          }
          preview={
            selected && (
              <PreviewCard onClose={() => select(null)}>
                <KeyPreview
                  key={selected.secretId}
                  secret={selected}
                  tagName={tagName}
                  onNewVersion={canEdit ? () => setDialog({ kind: 'version', secret: selected }) : undefined}
                  onHistory={() => setHistory(selected)}
                  onDelete={canDelete ? () => setDeleting(selected) : undefined}
                />
              </PreviewCard>
            )
          }
        />
      </FolderPage>
      <SecretDialog
        state={dialog}
        project={project}
        defaultTagId={defaultTagId}
        tagName={tagName}
        onClose={() => setDialog({ kind: 'closed' })}
      />
      <SecretHistoryDialog
        // keep the open dialog in step with fresh data (e.g. after a rollback)
        secret={history ? (secrets?.find((s) => s.secretId === history.secretId) ?? history) : null}
        tagName={tagName}
        canRollback={canEdit}
        onClose={() => setHistory(null)}
      />
      <ImportDotenvDialog
        open={importing}
        project={project}
        existing={secrets ?? []}
        defaultTagId={defaultTagId}
        onClose={() => setImporting(false)}
      />
      <ExportDotenvDialog
        open={exporting}
        project={project}
        defaultTagId={defaultTagId}
        tagName={tagName}
        onClose={() => setExporting(false)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete key"
        confirmLabel="Delete key"
        successMessage={`Deleted ${deleting?.name}.`}
        onConfirm={() => remove(deleting!).then(() => select(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{deleting?.name}</span> ({deleting && tagName(deleting.tagId)})
          and all of its versions? Anything reading it will stop getting a value. This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
