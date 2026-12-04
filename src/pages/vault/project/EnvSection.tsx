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
 * Variables of one environment, as a table: key, masked value, version and last change. Reveal and
 * copy are logged. Opening a row shows it beside the list: its value, a new version, delete, and its
 * versions with view and roll back.
 */

import { Copy, Download, Eye, EyeOff, Plus, Upload } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { Input } from '@/components/form/Input'
import { Switch } from '@/components/form/Switch'
import { Textarea } from '@/components/form/Textarea'
import { SECRET_NAME } from '@/constants/vault'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useTagOptions } from '@/hooks/useTagOptions'
import {
  useAddSecretVersion,
  useCreateVariable,
  useDeleteSecret,
  useEnvSecrets,
  useRevealSecret,
  useRollbackSecret,
  useSecretVersions,
} from '@/hooks/useVault'
import type { SecretKey } from '@/types/vault'
import { errorStatus } from '@/utils/apiError'
import { formatDateTime, formatRelative } from '@/utils/format'
import { secretValueError } from '@/validation/vault'
import { ExportDotenvDialog, ImportDotenvDialog } from '../EnvView/SecretDialogs'
import {
  Cell,
  DataList,
  DataRow,
  DetailPanel,
  EmptyRow,
  IconButton,
  ListCard,
  ListEmpty,
  Pill,
  ToolbarSelect,
  ValueBox,
  VersionList,
  type ListColumn,
} from '../parts'
import { copyText, SORT_OPTIONS, type SortKey } from '../listing'
import type { SectionProps } from './ProjectPage'

const MASK = '••••••••••••••••'

const COLUMNS: readonly ListColumn[] = [
  { label: 'Key', width: 'minmax(0,1fr)' },
  { label: 'Secret value', width: 'minmax(0,1.2fr)' },
  { label: 'Current version', width: '7.5rem' },
  { label: 'Updated at', width: '8rem' },
]
const ACTIONS_WIDTH = '4.5rem'

// ── Add a variable ───────────────────────────────────────────

const AddVariable = ({
  projectId,
  tagId,
  env,
  existing,
  onDone,
  onSaved,
}: {
  projectId: number
  tagId: number
  env: string
  existing: readonly SecretKey[]
  onDone: () => void
  /** Called with the new variable's name once it's saved. */
  onSaved: (name: string) => void
}) => {
  const [name, setName] = useState('')
  const [value, setValue] = useState('')
  const [hidden, setHidden] = useState(false)
  const [error, setError] = useState('')
  const create = useCreateVariable()

  const save = async (e: FormEvent) => {
    e.preventDefault()
    const key = name.trim()
    const err = !key
      ? 'Enter a name.'
      : !SECRET_NAME.test(key)
        ? 'Use letters, numbers and underscores, not starting with a number.'
        : existing.some((s) => s.name === key)
          ? `${key} already exists in ${env}. Open it and add a new version instead.`
          : !value
            ? 'Enter a value.'
            : secretValueError(value)
    if (err) return setError(err)
    try {
      await create.mutateAsync({
        projectId,
        input: { name: key, tagId, value, note: 'Created', isHidden: hidden },
      })
      toast.success(`${key} added to ${env} as v1.`)
      onSaved(key)
      onDone()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <form
      onSubmit={save}
      noValidate
      aria-label={`New variable in ${env}`}
      className="flex flex-col gap-3 rounded-xl border border-signal/40 bg-surface-raised p-4"
    >
      <span className="text-sm font-semibold text-text">
        New variable in <span className="font-mono text-signal">{env}</span>
      </span>
      <div className="flex flex-wrap gap-2.5">
        <Input
          aria-label="Variable name"
          value={name}
          onChange={(e) => {
            setName(e.target.value.toUpperCase().replace(/\s+/g, '_'))
            setError('')
          }}
          placeholder="STRIPE_SECRET_KEY"
          autoComplete="off"
          spellCheck={false}
          maxLength={100}
          autoFocus
          className="flex-[1_1_12rem] font-mono"
        />
        <Input
          aria-label="Value"
          value={value}
          onChange={(e) => {
            setValue(e.target.value)
            setError('')
          }}
          placeholder="Value"
          autoComplete="off"
          spellCheck={false}
          className="flex-[2_1_16rem] font-mono"
        />
      </div>
      <Switch
        label="Hidden"
        description="Servers and API keys can read it, but nobody can reveal, copy or export it here."
        checked={hidden}
        onChange={(e) => setHidden(e.target.checked)}
      />
      {error && (
        <p role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <LoadingButton size="sm" variant="ghost" onClick={onDone}>
          Cancel
        </LoadingButton>
        <LoadingButton size="sm" type="submit" loading={create.isPending}>
          Save variable
        </LoadingButton>
      </div>
    </form>
  )
}

// ── One variable, opened ─────────────────────────────────────

const VariablePanel = ({
  secret,
  env,
  value,
  canEdit,
  canDelete,
  onReveal,
  onCopy,
  onViewVersion,
  onDelete,
  onClose,
}: {
  secret: SecretKey
  env: string
  /** The revealed value, or undefined while it's masked. */
  value: string | undefined
  canEdit: boolean
  canDelete: boolean
  onReveal: () => void
  onCopy: () => void
  /** An older version's value; undefined when it couldn't be read. */
  onViewVersion: (version: number) => Promise<string | undefined>
  onDelete: () => void
  onClose: () => void
}) => {
  const { data: versions } = useSecretVersions(secret)
  const rollback = useRollbackSecret()
  const addVersion = useAddSecretVersion()
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  // the new version starts as hidden as the current one
  const [hidden, setHidden] = useState(secret.isHidden)
  const [error, setError] = useState('')
  // older versions' values the user chose to view
  const [viewed, setViewed] = useState<Record<number, string>>({})
  const latest = versions?.[0]?.version ?? secret.currentVersion
  const next = latest + 1

  const roll = async (version: number) => {
    try {
      await rollback.mutateAsync({ secretId: secret.secretId, version })
      toast.success(`${secret.name} rolled back to v${version}.`)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  const toggleVersion = async (version: number) => {
    if (viewed[version] !== undefined) {
      const { [version]: _, ...rest } = viewed
      return setViewed(rest)
    }
    const value = await onViewVersion(version)
    if (value !== undefined) setViewed((x) => ({ ...x, [version]: value }))
  }
  const save = async () => {
    const err = !draft ? 'Paste a new value first.' : secretValueError(draft)
    if (err) return setError(err)
    try {
      await addVersion.mutateAsync({ secret, value: draft, note: '', isHidden: hidden })
      toast.success(`${secret.name} saved as v${next}.`)
      setEditing(false)
      setDraft('')
    } catch (err) {
      setError((err as Error).message)
    }
  }
  return (
    <DetailPanel
      kind={`Variable · ${env}`}
      title={secret.name}
      meta={
        <span title={formatDateTime(secret.updatedAt)}>
          v{secret.currentVersion} · updated {formatRelative(secret.updatedAt)}
        </span>
      }
      onClose={onClose}
    >
      {secret.isHidden ? (
        <ValueBox label="Value" value="Hidden: servers and API keys can read it, nobody can show it here." muted />
      ) : (
        <ValueBox label="Value" value={value ?? MASK} masked={value === undefined} onReveal={onReveal} onCopy={onCopy} />
      )}

      {editing ? (
        <div className="flex flex-col gap-2.5">
          <label className="flex flex-col gap-1.5 text-xs font-semibold text-text-muted">
            New value for {secret.name}
            <Textarea
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setError('')
              }}
              rows={3}
              autoFocus
              spellCheck={false}
              placeholder="Paste the new value"
              className="font-mono"
            />
          </label>
          {error && (
            <p role="alert" className="text-xs text-danger">
              {error}
            </p>
          )}
          <Switch
            label="Hidden"
            description="Servers and API keys can read it, but nobody can reveal, copy or export it here."
            checked={hidden}
            onChange={(e) => setHidden(e.target.checked)}
          />
          <span className="text-xs text-text-muted">Saving creates v{next}. Servers and API keys get it on their next read.</span>
          <div className="flex gap-2">
            <LoadingButton size="sm" loading={addVersion.isPending} onClick={save}>
              Save v{next}
            </LoadingButton>
            <LoadingButton size="sm" variant="secondary" onClick={() => setEditing(false)}>
              Cancel
            </LoadingButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <LoadingButton
              size="sm"
              onClick={() => {
                setHidden(secret.isHidden)
                setEditing(true)
              }}
            >
              New version
            </LoadingButton>
          )}
          {canDelete && (
            <LoadingButton
              size="sm"
              variant="ghost"
              className="border border-danger/40 text-danger"
              aria-label={`Delete ${secret.name}`}
              onClick={onDelete}
            >
              Delete
            </LoadingButton>
          )}
        </div>
      )}

      <VersionList
        items={versions?.map((v) => {
          const current = v.version === secret.currentVersion
          return {
            version: v.version,
            current,
            title: formatDateTime(v.createdAt),
            sub: [formatRelative(v.createdAt), v.createdBy, v.note].filter(Boolean).join(' · '),
            onRollback: canEdit && !current ? () => roll(v.version) : undefined,
            // the current value is shown above; a hidden version is never shown
            onView: current || v.isHidden ? undefined : () => toggleVersion(v.version),
            shown: current ? undefined : viewed[v.version],
          }
        })}
      />
    </DetailPanel>
  )
}

// ── The section ─────────────────────────────────────────────

export const EnvSection = ({ project, env, header }: SectionProps) => {
  const tag = env!
  const canView = useHasPermissions('vault:keys:view')
  const canCreate = useHasPermissions('vault:keys:view', 'vault:keys:create')
  const canEdit = useHasPermissions('vault:keys:view', 'vault:keys:edit')
  const canDelete = useHasPermissions('vault:keys:view', 'vault:keys:delete')
  const { data: secrets, error, isLoading } = useEnvSecrets(project.projectId, canView ? tag.tagId : null)
  const reveal = useRevealSecret()
  const remove = useDeleteSecret()
  const { tagName } = useTagOptions()
  const [selected, setSelected] = useState<string | null>(null)
  const [shown, setShown] = useState<Record<number, string>>({})
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<SortKey>('az')
  const [adding, setAdding] = useState(false)
  const [importing, setImporting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState<SecretKey | null>(null)
  const denied = !canView || errorStatus(error) === 403

  const all = secrets ?? []
  const q = search.trim().toLowerCase()
  const rows = all
    .filter((s) => !q || s.name.toLowerCase().includes(q))
    .sort((a, b) => (sort === 'az' ? a.name.localeCompare(b.name) : b.updatedAt.localeCompare(a.updatedAt)))
  const open = all.find((s) => s.name === selected) ?? null

  const fetchValue = (s: SecretKey) => reveal.mutateAsync({ secretId: s.secretId, version: s.currentVersion })
  const toggle = async (s: SecretKey) => {
    if (shown[s.secretId] !== undefined) {
      const { [s.secretId]: _, ...rest } = shown
      return setShown(rest)
    }
    try {
      const value = await fetchValue(s)
      setShown((x) => ({ ...x, [s.secretId]: value }))
    } catch (err) {
      toast.error((err as Error).message)
    }
  }
  const viewVersion = async (s: SecretKey, version: number) => {
    try {
      return await reveal.mutateAsync({ secretId: s.secretId, version })
    } catch (err) {
      toast.error((err as Error).message)
      return undefined
    }
  }
  const copy = async (s: SecretKey) => {
    try {
      await copyText(shown[s.secretId] ?? (await fetchValue(s)), s.name)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <>
      {header(
        !denied && (
          <>
            {canCreate && canEdit && (
              <LoadingButton size="sm" variant="secondary" icon={<Upload size={14} />} onClick={() => setImporting(true)}>
                Import .env
              </LoadingButton>
            )}
            <LoadingButton
              size="sm"
              variant="secondary"
              icon={<Download size={14} />}
              disabled={!secrets?.length}
              onClick={() => setExporting(true)}
            >
              Export
            </LoadingButton>
            {canCreate && (
              <LoadingButton size="sm" icon={<Plus size={14} />} onClick={() => setAdding(true)}>
                Add variable
              </LoadingButton>
            )}
          </>
        ),
      )}
      {adding && (
        <AddVariable
          projectId={project.projectId}
          tagId={tag.tagId}
          env={tag.tagName}
          existing={all}
          onDone={() => setAdding(false)}
          onSaved={setSelected}
        />
      )}
      {denied ? (
        <ListCard>
          <EmptyRow>You need the “View secret keys” permission (vault:keys:view) to see this project's variables.</EmptyRow>
        </ListCard>
      ) : error ? (
        <p className="text-sm text-danger">Couldn't load the variables: {error.message}</p>
      ) : isLoading || !secrets ? (
        <SkeletonText lines={5} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <DataList
            label={`Variables in ${tag.tagName}`}
            className="flex-[999_1_32rem]"
            search={search}
            onSearch={setSearch}
            searchLabel={`Filter ${all.length} keys`}
            select={<ToolbarSelect label="Sort" value={sort} onChange={(v) => setSort(v as SortKey)} options={SORT_OPTIONS} />}
            count={rows.length === all.length ? `${all.length} keys` : `${rows.length} of ${all.length} keys`}
            columns={COLUMNS}
            actionsWidth={ACTIONS_WIDTH}
            minWidth="44rem"
            empty={
              !rows.length && (
                <ListEmpty>
                  {all.length
                    ? 'No key matches this filter.'
                    : `No variables in ${tag.tagName} yet. Add one or import a .env file.`}
                </ListEmpty>
              )
            }
          >
            {rows.map((s) => {
              const value = shown[s.secretId]
              return (
                <DataRow
                  key={s.secretId}
                  label={s.name}
                  columns={COLUMNS}
                  actionsWidth={ACTIONS_WIDTH}
                  selected={open?.secretId === s.secretId}
                  onSelect={() => setSelected(open?.secretId === s.secretId ? null : s.name)}
                  actions={
                    !s.isHidden && (
                      <>
                        <IconButton
                          label={`${value !== undefined ? 'Hide' : 'Reveal'} ${s.name}`}
                          icon={value !== undefined ? EyeOff : Eye}
                          onClick={() => toggle(s)}
                        />
                        <IconButton label={`Copy ${s.name}`} icon={Copy} onClick={() => copy(s)} />
                      </>
                    )
                  }
                >
                  <Cell mono strong>
                    {s.name}
                  </Cell>
                  {s.isHidden ? (
                    <Pill>Hidden</Pill>
                  ) : value !== undefined ? (
                    <Cell mono>{value}</Cell>
                  ) : (
                    <Cell mono muted className="tracking-widest">
                      {MASK}
                    </Cell>
                  )}
                  <Cell mono>v{s.currentVersion}</Cell>
                  <Cell muted>
                    <span title={formatDateTime(s.updatedAt)}>{formatRelative(s.updatedAt)}</span>
                  </Cell>
                </DataRow>
              )
            })}
          </DataList>
          {open && (
            <VariablePanel
              key={open.secretId}
              secret={open}
              env={tag.tagName}
              value={shown[open.secretId]}
              canEdit={canEdit}
              canDelete={canDelete}
              onReveal={() => toggle(open)}
              onCopy={() => copy(open)}
              onViewVersion={(version) => viewVersion(open, version)}
              onDelete={() => setDeleting(open)}
              onClose={() => setSelected(null)}
            />
          )}
        </div>
      )}

      <ImportDotenvDialog
        open={importing}
        project={project}
        existing={all}
        defaultTagId={tag.tagId}
        onClose={() => setImporting(false)}
      />
      <ExportDotenvDialog
        open={exporting}
        project={project}
        defaultTagId={tag.tagId}
        tagName={tagName}
        onClose={() => setExporting(false)}
      />
      <ConfirmDialog
        open={!!deleting}
        title="Delete variable"
        confirmLabel="Delete variable"
        successMessage={`Deleted ${deleting?.name} from ${tag.tagName}.`}
        onConfirm={() => remove.mutateAsync(deleting!).then(() => setSelected(null))}
        onClose={() => setDeleting(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{deleting?.name}</span> from {tag.tagName}, with all of its
          versions? Anything reading it will stop getting a value. This can't be undone.
        </p>
      </ConfirmDialog>
    </>
  )
}
