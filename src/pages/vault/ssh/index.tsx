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
 * Vault SSH keys (/vault/ssh-keys): keys for the whole organization, not tied to any project. A key
 * is either a stored pair (the private key encrypted) or just a public key. Public keys are free to
 * copy; a private key is only shown or copied after an Admin approves a request.
 */

import { Check, Copy, Plus, Upload, WandSparkles } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Select } from '@/components/form/Select'
import { Textarea } from '@/components/form/Textarea'
import { useHasPermissions } from '@/hooks/usePermissions'
import {
  useDeleteSshKey,
  useGenerateSshKey,
  useImportSshKey,
  useRegenerateSshKey,
  useRevealAccess,
  useSshKeys,
} from '@/hooks/useVault'
import type { SshAlgorithm, SshKeyKind, VaultSshKey } from '@/types/vault'
import { formatDate, formatDateTime } from '@/utils/format'
import { publicKeyCore, publicKeyFromPrivate } from '@/utils/sshKey'
import { sshRef } from '@/utils/vault'
import { itemNameError } from '@/validation/vault'
import {
  Cell,
  DataList,
  DataRow,
  DetailPanel,
  Facts,
  IconButton,
  ListEmpty,
  Pill,
  RevealRequestDialog,
  ToolbarSelect,
  ValueBox,
  VaultPageHead,
  type ListColumn,
  type RevealTarget,
} from '../parts'
import { copyText } from '../listing'

const ALGORITHMS: readonly SshAlgorithm[] = ['ed25519', 'ecdsa-p256', 'rsa-4096']

const COLUMNS: readonly ListColumn[] = [
  { label: 'Name', width: 'minmax(0,1fr)' },
  { label: 'Key type', width: '6.5rem' },
  { label: 'Algorithm', width: '6rem' },
  { label: 'Fingerprint', width: 'minmax(0,1fr)' },
]
const ACTIONS_WIDTH = '2.25rem'

const KIND_LABEL: Record<SshKeyKind, string> = { private: 'Private key', public: 'Public key' }

/** Stands in for the decrypted private key until the API serves it. */
const SAMPLE_PRIVATE_KEY =
  '-----BEGIN OPENSSH PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQ…\n-----END OPENSSH PRIVATE KEY-----'

const GenerateForm = ({ onClose, onDone }: { onClose: () => void; onDone: (key: VaultSshKey) => void }) => {
  const [name, setName] = useState('')
  const [algorithm, setAlgorithm] = useState<SshAlgorithm>('ed25519')
  const [error, setError] = useState('')
  const generate = useGenerateSshKey()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const err = itemNameError(name)
    if (err) return setError(err)
    try {
      const key = await generate.mutateAsync({ name: name.trim(), algorithm })
      toast.success('Key pair generated. The private key is encrypted at once.')
      onDone(key)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        Org-wide, not tied to any project. N-Ops makes the key pair and encrypts the private key at once.
      </p>
      <FormField id="ssh-name" label="Key name" required error={error || undefined}>
        <Input
          id="ssh-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setError('')
          }}
          placeholder="deploy-bot"
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          hasError={!!error}
          autoFocus
          className="font-mono"
        />
      </FormField>
      <FormField id="ssh-alg" label="Algorithm">
        <Select id="ssh-alg" value={algorithm} onChange={(e) => setAlgorithm(e.target.value as SshAlgorithm)}>
          {ALGORITHMS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </Select>
      </FormField>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={generate.isPending}>
          Generate
        </LoadingButton>
      </div>
    </form>
  )
}

/** What the form knows about the public key that goes with the pasted private key. */
type Derived = { state: 'none' } | { state: 'reading' } | { state: 'ok'; publicKey: string } | { state: 'failed'; reason: string }

/**
 * Private key first; the public key is worked out from it in the browser and filled in. A public key
 * pasted on its own (no private key) is stored by itself.
 */
const ImportForm = ({ onClose, onDone }: { onClose: () => void; onDone: (key: VaultSshKey) => void }) => {
  const [name, setName] = useState('')
  const [privateKey, setPrivateKey] = useState('')
  // `auto`: the field holds what was worked out, not something typed, so a new private key replaces it
  const [pub, setPub] = useState({ value: '', auto: false })
  const publicKey = pub.value
  const [derived, setDerived] = useState<Derived>({ state: 'none' })
  const [errors, setErrors] = useState<{ name?: string; publicKey?: string }>({})
  const add = useImportSshKey()
  // only the newest private key's result counts
  const latest = useRef(0)

  /** Fills in (or clears) the public key, unless it's one the user typed. */
  const fillPublic = (value: string) => setPub((p) => (p.auto || !p.value.trim() ? { value, auto: !!value } : p))

  /** Works out the public key now and puts it in the field, replacing whatever is there. */
  const generatePublic = async () => {
    const id = ++latest.current
    setDerived({ state: 'reading' })
    const r = await publicKeyFromPrivate(privateKey)
    if (id !== latest.current) return
    setDerived(r.ok ? { state: 'ok', publicKey: r.publicKey } : { state: 'failed', reason: r.reason })
    if (r.ok) {
      setPub({ value: r.publicKey, auto: true })
      setErrors((x) => ({ ...x, publicKey: undefined }))
    } else setErrors((x) => ({ ...x, publicKey: r.reason }))
  }

  const onPrivateChange = (value: string) => {
    setPrivateKey(value)
    setErrors((x) => ({ ...x, publicKey: undefined }))
    const id = ++latest.current
    if (!value.trim()) {
      setDerived({ state: 'none' })
      fillPublic('')
      return
    }
    setDerived({ state: 'reading' })
    void publicKeyFromPrivate(value).then((r) => {
      if (id !== latest.current) return
      setDerived(r.ok ? { state: 'ok', publicKey: r.publicKey } : { state: 'failed', reason: r.reason })
      fillPublic(r.ok ? r.publicKey : '')
    })
  }

  const mismatch = derived.state === 'ok' && !!publicKey.trim() && publicKeyCore(publicKey) !== publicKeyCore(derived.publicKey)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = {
      name: itemNameError(name) || undefined,
      publicKey: !publicKey.trim()
        ? privateKey.trim()
          ? "Paste the public key: it couldn't be worked out from this private key."
          : 'Paste a private key, or a public key to store on its own.'
        : mismatch
          ? "This public key doesn't belong to the private key above."
          : undefined,
    }
    setErrors(next)
    if (next.name || next.publicKey || derived.state === 'reading') return
    try {
      const key = await add.mutateAsync({ name, publicKey, privateKey })
      toast.success(key.kind === 'private' ? 'Private key added and encrypted.' : 'Public key added.')
      onDone(key)
    } catch (err) {
      setErrors({ publicKey: (err as Error).message })
    }
  }

  const publicHint = (() => {
    if (errors.publicKey) return null
    if (mismatch) return <p className="text-xs text-warning">This public key doesn&apos;t belong to the private key above.</p>
    switch (derived.state) {
      case 'reading':
        return <p className="text-xs text-text-muted">Reading the private key…</p>
      case 'ok':
        return pub.auto ? (
          <p className="flex items-center gap-1.5 text-xs text-signal">
            <Check size={13} aria-hidden="true" /> Worked out from the private key, in your browser.
          </p>
        ) : (
          <p className="text-xs text-text-muted">Matches the private key above.</p>
        )
      case 'failed':
        return <p className="text-xs text-warning">{derived.reason}</p>
      default:
        return (
          <p className="text-xs text-text-muted">
            Filled in from the private key, or paste your own. With no private key, the public key is stored on its own.
          </p>
        )
    }
  })()

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <p className="text-sm text-text-muted">
        Org-wide, not tied to any project. The private key is encrypted as soon as you save.
      </p>
      <FormField id="ssh-add-name" label="Key name" required error={errors.name}>
        <Input
          id="ssh-add-name"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setErrors((x) => ({ ...x, name: undefined }))
          }}
          placeholder="vendor-support"
          autoComplete="off"
          spellCheck={false}
          maxLength={64}
          hasError={!!errors.name}
          autoFocus
          className="font-mono"
        />
      </FormField>
      <FormField id="ssh-add-priv" label="Private key">
        <Textarea
          id="ssh-add-priv"
          value={privateKey}
          onChange={(e) => onPrivateChange(e.target.value)}
          rows={5}
          spellCheck={false}
          autoComplete="off"
          placeholder={'-----BEGIN OPENSSH PRIVATE KEY-----\n…\n-----END OPENSSH PRIVATE KEY-----'}
          className="font-mono text-xs"
        />
      </FormField>
      <FormField
        id="ssh-add-pub"
        label="Public key"
        required
        error={errors.publicKey}
        labelExtra={
          <button
            type="button"
            onClick={() => void generatePublic()}
            disabled={!privateKey.trim() || derived.state === 'reading'}
            title={privateKey.trim() ? undefined : 'Paste the private key first'}
            className="flex items-center gap-1.5 text-xs font-semibold text-signal hover:text-signal-strong disabled:cursor-not-allowed disabled:text-text-muted/60"
          >
            <WandSparkles size={13} aria-hidden="true" />
            Generate from private key
          </button>
        }
      >
        <Textarea
          id="ssh-add-pub"
          value={publicKey}
          onChange={(e) => {
            setPub({ value: e.target.value, auto: false })
            setErrors((x) => ({ ...x, publicKey: undefined }))
          }}
          rows={3}
          spellCheck={false}
          placeholder="ssh-ed25519 AAAA…"
          hasError={!!errors.publicKey}
          className="font-mono text-xs"
        />
        {publicHint}
      </FormField>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={add.isPending} disabled={derived.state === 'reading'}>
          Add key
        </LoadingButton>
      </div>
    </form>
  )
}

export const VaultSshPage = () => {
  const { data: keys, error } = useSshKeys()
  const canEdit = useHasPermissions('vault:project:view', 'vault:project:edit')
  const access = useRevealAccess()
  const regenerate = useRegenerateSshKey()
  const remove = useDeleteSshKey()
  const [openId, setOpenId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<'generate' | 'import' | null>(null)
  const [confirm, setConfirm] = useState<{ kind: 'regenerate' | 'delete'; key: VaultSshKey } | null>(null)
  const [request, setRequest] = useState<RevealTarget | null>(null)
  const [shown, setShown] = useState<number | null>(null)
  const [search, setSearch] = useState('')
  const [show, setShow] = useState<'all' | SshKeyKind>('all')

  const all = keys ?? []
  const q = search.trim().toLowerCase()
  const rows = all
    .filter((k) => (show === 'all' || k.kind === show) && (!q || `${k.name} ${k.fingerprint}`.toLowerCase().includes(q)))
    .sort((a, b) => a.name.localeCompare(b.name))
  const open = all.find((k) => k.keyId === openId) ?? null

  /** Whether the private key may be read now; otherwise asks for approval (or says it's waiting). */
  const allowed = (k: VaultSshKey, action: 'reveal' | 'copy') => {
    const a = access(sshRef(k.keyId), true)
    if (a.allowed) return true
    if (a.pending) toast.info(`Still waiting for an approver on ${k.name}.`)
    else setRequest({ itemRef: sshRef(k.keyId), itemName: `${k.name} private key`, projectName: 'the organization', action })
    return false
  }
  const done = (key: VaultSshKey) => {
    setDialog(null)
    setOpenId(key.keyId)
  }

  return (
    <div className="flex flex-col gap-5">
      <VaultPageHead
        eyebrow="Vault · SSH keys"
        title="SSH keys"
        mock
        description="Keys for the whole organization, not tied to any project. Store a private key (the full key pair) or just a public key."
        actions={
          canEdit && (
            <>
              <LoadingButton variant="secondary" icon={<Plus size={16} />} onClick={() => setDialog('generate')}>
                Generate key
              </LoadingButton>
              <LoadingButton icon={<Upload size={16} />} onClick={() => setDialog('import')}>
                Add existing key
              </LoadingButton>
            </>
          )
        }
      />

      {error ? (
        <p className="text-sm text-danger">Couldn't load the SSH keys: {error.message}</p>
      ) : !keys ? (
        <SkeletonText lines={6} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <DataList
            label="SSH keys"
            className="flex-[999_1_32rem]"
            search={search}
            onSearch={setSearch}
            searchLabel="Filter keys"
            select={
              <ToolbarSelect
                label="Show"
                value={show}
                onChange={(v) => setShow(v as 'all' | SshKeyKind)}
                options={[
                  { value: 'all', label: 'All keys' },
                  { value: 'private', label: 'Private keys' },
                  { value: 'public', label: 'Public keys' },
                ]}
              />
            }
            count={`${rows.length} ${rows.length === 1 ? 'key' : 'keys'}`}
            columns={COLUMNS}
            actionsWidth={ACTIONS_WIDTH}
            minWidth="42rem"
            empty={
              !rows.length && (
                <ListEmpty>
                  {all.length ? 'No key matches this filter.' : 'No SSH keys yet. Generate one, or add a key you already have.'}
                </ListEmpty>
              )
            }
          >
            {rows.map((k) => (
              <DataRow
                key={k.keyId}
                label={`${k.name} (${KIND_LABEL[k.kind]})`}
                columns={COLUMNS}
                actionsWidth={ACTIONS_WIDTH}
                selected={k.keyId === open?.keyId}
                onSelect={() => setOpenId(k.keyId === open?.keyId ? null : k.keyId)}
                actions={
                  <IconButton
                    label={`Copy public key of ${k.name}`}
                    icon={Copy}
                    onClick={() => copyText(k.publicKey, `the public key of ${k.name}`)}
                  />
                }
              >
                <Cell mono strong>
                  {k.name}
                </Cell>
                <Pill tone={k.kind === 'private' ? 'violet' : 'muted'}>{KIND_LABEL[k.kind]}</Pill>
                <Cell mono>{k.algorithm}</Cell>
                <Cell mono>{k.fingerprint}</Cell>
              </DataRow>
            ))}
          </DataList>
          {open && (
            <DetailPanel
              key={open.keyId}
              kind={`${KIND_LABEL[open.kind]} · org-wide`}
              title={open.name}
              meta={
                <span title={formatDateTime(open.createdAt)}>
                  {open.algorithm} · added {formatDate(open.createdAt)} by {open.createdBy}
                </span>
              }
              onClose={() => setOpenId(null)}
            >
              {open.kind === 'private' && (
                <ValueBox
                  label="Private key"
                  value={shown === open.keyId ? SAMPLE_PRIVATE_KEY : '•••••••••••••••••••• encrypted'}
                  masked={shown !== open.keyId}
                  onReveal={() => (shown === open.keyId ? setShown(null) : allowed(open, 'reveal') && setShown(open.keyId))}
                  onCopy={() => allowed(open, 'copy') && copyText(SAMPLE_PRIVATE_KEY, `the private key of ${open.name}`)}
                />
              )}
              <Facts
                items={[
                  { label: 'Fingerprint', value: open.fingerprint, mono: true },
                  { label: 'Public key', value: open.publicKey, mono: true },
                  ...(open.kind === 'public'
                    ? [{ label: 'Private key', value: 'Not stored. This entry holds only the public key.' }]
                    : []),
                ]}
              />
              {open.kind === 'private' && (
                <p className="text-xs text-text-muted">
                  Revealing or copying the private key always needs approval and is logged.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <LoadingButton size="sm" onClick={() => copyText(open.publicKey, `the public key of ${open.name}`)}>
                  Copy public key
                </LoadingButton>
                {canEdit && open.kind === 'private' && (
                  <LoadingButton size="sm" variant="secondary" onClick={() => setConfirm({ kind: 'regenerate', key: open })}>
                    Regenerate key pair
                  </LoadingButton>
                )}
                {canEdit && (
                  <LoadingButton
                    size="sm"
                    variant="ghost"
                    className="border border-danger/40 text-danger"
                    onClick={() => setConfirm({ kind: 'delete', key: open })}
                  >
                    Delete
                  </LoadingButton>
                )}
              </div>
            </DetailPanel>
          )}
        </div>
      )}

      <Dialog open={dialog === 'generate'} title="Generate SSH key" onClose={() => setDialog(null)}>
        {dialog === 'generate' && <GenerateForm onClose={() => setDialog(null)} onDone={done} />}
      </Dialog>
      <Dialog open={dialog === 'import'} size="lg" title="Add existing SSH key" onClose={() => setDialog(null)}>
        {dialog === 'import' && <ImportForm onClose={() => setDialog(null)} onDone={done} />}
      </Dialog>
      <RevealRequestDialog target={request} onClose={() => setRequest(null)} />
      <ConfirmDialog
        open={confirm?.kind === 'regenerate'}
        title="Regenerate key pair"
        confirmLabel="Regenerate"
        successMessage={`New key pair for ${confirm?.key.name}. Put the new public key on your servers.`}
        onConfirm={() => regenerate.mutateAsync(confirm!.key.keyId).then(() => setShown(null))}
        onClose={() => setConfirm(null)}
      >
        <p>
          Make a new {confirm?.key.algorithm} pair for{' '}
          <span className="font-mono font-medium text-text">{confirm?.key.name}</span>? The current private key is replaced, and
          servers that only trust the old public key stop accepting it until you add the new one.
        </p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm?.kind === 'delete'}
        title="Delete SSH key"
        confirmLabel="Delete key"
        successMessage={`${confirm?.key.name} deleted.`}
        onConfirm={() => remove.mutateAsync(confirm!.key.keyId).then(() => setOpenId(null))}
        onClose={() => setConfirm(null)}
      >
        <p>
          Delete <span className="font-mono font-medium text-text">{confirm?.key.name}</span>? Remove its public key from your
          servers too. This can't be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}
