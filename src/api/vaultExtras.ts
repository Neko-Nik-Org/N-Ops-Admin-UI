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

/** MOCK: no backend endpoint yet */

/**
 * The Vault parts the API doesn't have yet: org-wide files and SSH keys, project certificates,
 * "needs approval" on variables, and reveal requests. Every function here is what the UI
 * will call once `/vault/…` grows these endpoints.
 */

import moment from 'moment'
import { recordAudit } from '@/data/mockAdmin'
import { clone, mockDelay, notFound } from '@/data/mockBackend'
import { me } from '@/data/mockVault'
import { extrasOf, vaultExtrasDb } from '@/data/mockVaultExtras'
import type {
  CertificateInput,
  RevealAction,
  RevealRequest,
  SshAlgorithm,
  SshKeyImport,
  VaultCertificate,
  VaultFile,
  VaultSshKey,
} from '@/types/vault'
import { projectPath } from '@/api/vaultContents'
import { MAX_FILE_BYTES, REASON_MIN_LENGTH, certificateErrors, fileNameError, itemNameError } from '@/validation/vault'

const nextId = () => vaultExtrasDb.nextId++
const now = () => new Date().toISOString()
const myName = () => me().displayName

const randomText = (n: number, alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789') =>
  Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => alphabet[x % alphabet.length]).join('')
const hexPairs = (n: number) => Array.from({ length: n }, () => randomText(2, '0123456789ABCDEF')).join(':')

// ── Files (org-wide) ─────────────────────────────────────────

export const listFiles = async (): Promise<VaultFile[]> => {
  await mockDelay()
  return clone(vaultExtrasDb.files)
}

export const uploadFile = async (input: {
  name: string
  type: string
  sizeBytes: number
  needsApproval: boolean
}): Promise<VaultFile> => {
  await mockDelay()
  const error = fileNameError(input.name)
  if (error) throw new Error(error)
  if (input.sizeBytes <= 0) throw new Error('The file is empty.')
  if (input.sizeBytes > MAX_FILE_BYTES) throw new Error('Files can be at most 100 MB.')
  const name = input.name.trim()
  if (vaultExtrasDb.files.some((f) => f.name === name))
    throw new Error(`${name} is already in the vault. Delete it first or rename the new one.`)
  const file: VaultFile = {
    fileId: nextId(),
    name,
    type: input.type,
    sizeBytes: input.sizeBytes,
    needsApproval: input.needsApproval,
    createdAt: now(),
    createdBy: myName(),
  }
  vaultExtrasDb.files.unshift(file)
  recordAudit('vault.file.upload', 'vault_file', name)
  return clone(file)
}

export const deleteFile = async (fileId: number): Promise<void> => {
  await mockDelay()
  const f = vaultExtrasDb.files.find((y) => y.fileId === fileId) ?? notFound('file')
  vaultExtrasDb.files = vaultExtrasDb.files.filter((y) => y.fileId !== fileId)
  recordAudit('vault.file.delete', 'vault_file', f.name)
}

// ── SSH keys (org-wide) ─────────────────────────────────────────

const KEY_PREFIX: Record<SshAlgorithm, string> = {
  ed25519: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5',
  'ecdsa-p256': 'ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTY',
  'rsa-4096': 'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAACAQ',
}

/** The algorithm a pasted public key uses, from its prefix. */
const algorithmOf = (publicKey: string): SshAlgorithm | null => {
  const p = publicKey.trim().split(/\s+/)[0]
  if (p === 'ssh-ed25519') return 'ed25519'
  if (p === 'ecdsa-sha2-nistp256') return 'ecdsa-p256'
  if (p === 'ssh-rsa') return 'rsa-4096'
  return null
}

const newPair = (name: string, algorithm: SshAlgorithm) => ({
  fingerprint: `SHA256:${randomText(11)}`,
  publicKey: `${KEY_PREFIX[algorithm]}${randomText(24)} ${name}@n-ops`,
})

const uniqueKeyName = (name: string, self?: number) => {
  if (vaultExtrasDb.ssh.some((k) => k.name === name && k.keyId !== self)) throw new Error(`A key called ${name} already exists.`)
}

export const listSshKeys = async (): Promise<VaultSshKey[]> => {
  await mockDelay()
  return clone(vaultExtrasDb.ssh)
}

export const generateSshKey = async (input: { name: string; algorithm: SshAlgorithm }): Promise<VaultSshKey> => {
  await mockDelay()
  const error = itemNameError(input.name)
  if (error) throw new Error(error)
  const name = input.name.trim()
  uniqueKeyName(name)
  const key: VaultSshKey = {
    keyId: nextId(),
    name,
    algorithm: input.algorithm,
    kind: 'private',
    ...newPair(name, input.algorithm),
    createdAt: now(),
    createdBy: myName(),
  }
  vaultExtrasDb.ssh.unshift(key)
  recordAudit('vault.ssh.generate', 'vault_ssh_key', name)
  return clone(key)
}

export const importSshKey = async (input: SshKeyImport): Promise<VaultSshKey> => {
  await mockDelay()
  const error = itemNameError(input.name)
  if (error) throw new Error(error)
  const name = input.name.trim()
  uniqueKeyName(name)
  const algorithm = algorithmOf(input.publicKey)
  if (!algorithm) throw new Error('Paste a public key that starts with ssh-ed25519, ecdsa-sha2-nistp256 or ssh-rsa.')
  const priv = input.privateKey.trim()
  if (priv && !/^-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(priv))
    throw new Error('The private key should start with -----BEGIN … PRIVATE KEY-----.')
  const key: VaultSshKey = {
    keyId: nextId(),
    name,
    algorithm,
    kind: priv ? 'private' : 'public',
    fingerprint: `SHA256:${randomText(11)}`,
    publicKey: input.publicKey.trim(),
    createdAt: now(),
    createdBy: myName(),
  }
  vaultExtrasDb.ssh.unshift(key)
  recordAudit('vault.ssh.import', 'vault_ssh_key', name, priv ? 'Key pair' : 'Public key only')
  return clone(key)
}

/** A new pair for a stored private key, under the same name. Servers need the new public key. */
export const regenerateSshKey = async (keyId: number): Promise<VaultSshKey> => {
  await mockDelay()
  const k = vaultExtrasDb.ssh.find((y) => y.keyId === keyId) ?? notFound('SSH key')
  if (k.kind !== 'private') throw new Error(`${k.name} holds only a public key, so N-Ops can't make a new pair for it.`)
  Object.assign(k, newPair(k.name, k.algorithm), { createdAt: now(), createdBy: myName() })
  recordAudit('vault.ssh.regenerate', 'vault_ssh_key', k.name)
  return clone(k)
}

export const deleteSshKey = async (keyId: number): Promise<void> => {
  await mockDelay()
  const k = vaultExtrasDb.ssh.find((y) => y.keyId === keyId) ?? notFound('SSH key')
  vaultExtrasDb.ssh = vaultExtrasDb.ssh.filter((y) => y.keyId !== keyId)
  recordAudit('vault.ssh.delete', 'vault_ssh_key', k.name)
}

// ── Certificates ─────────────────────────────────────────

export const listCertificates = async (projectId: number): Promise<VaultCertificate[]> => {
  await mockDelay()
  return clone(extrasOf(projectId).certs)
}

export const addCertificate = async (projectId: number, input: CertificateInput): Promise<VaultCertificate> => {
  await mockDelay()
  const error = Object.values(certificateErrors(input))[0]
  if (error) throw new Error(error)
  const x = extrasOf(projectId)
  const name = input.name.trim()
  const old =
    input.replaces === undefined ? undefined : (x.certs.find((c) => c.certId === input.replaces) ?? notFound('certificate'))
  if (!old && x.certs.some((c) => c.name === name && c.status === 'Active'))
    throw new Error(`An active certificate called ${name} exists. Use "Add renewed certificate" on it instead.`)
  const cn = input.commonName.trim()
  const cert: VaultCertificate = {
    certId: nextId(),
    name,
    commonName: cn,
    sans: [cn, ...input.sans.split(/[\s,]+/).filter((h) => h && h !== cn)],
    issuer: 'Read from the certificate',
    validFrom: now(),
    validTo: moment(input.validTo, 'YYYY-MM-DD').endOf('day').toISOString(),
    fingerprint: hexPairs(6),
    status: 'Active',
  }
  if (old) old.status = 'Replaced'
  x.certs.unshift(cert)
  recordAudit(old ? 'vault.cert.renew' : 'vault.cert.add', 'vault_certificate', `${projectPath(projectId)}/${name}`)
  return clone(cert)
}

// ── Approval to reveal ─────────────────────────────────────────

/** Ids of variables that need approval to reveal or copy. */
export const listApprovalSecrets = async (): Promise<number[]> => {
  await mockDelay()
  return [...vaultExtrasDb.approvalSecrets]
}

export const setSecretApproval = async (secretId: number, name: string, needsApproval: boolean): Promise<void> => {
  await mockDelay()
  const set = new Set(vaultExtrasDb.approvalSecrets)
  if (needsApproval) set.add(secretId)
  else set.delete(secretId)
  vaultExtrasDb.approvalSecrets = [...set]
  recordAudit('vault.secret.approval', 'vault_secret', name, needsApproval ? 'Needs approval to reveal' : 'No approval needed')
}

export const setFileApproval = async (fileId: number, needsApproval: boolean): Promise<void> => {
  await mockDelay()
  const f = vaultExtrasDb.files.find((y) => y.fileId === fileId) ?? notFound('file')
  f.needsApproval = needsApproval
}

/** The signed-in user's reveal requests; approved ones past their window come back as expired (dropped). */
export const listMyRequests = async (): Promise<RevealRequest[]> => {
  await mockDelay()
  const t = Date.now()
  return clone(
    vaultExtrasDb.requests.filter(
      (r) => r.requestedBy === myName() && r.status !== 'denied' && !(r.openUntil && Date.parse(r.openUntil) <= t),
    ),
  )
}

/**
 * Asks a project's Admins for access. It stays pending until one of them approves it in Approvals
 * (not built yet); the requester can't approve their own.
 */
export const requestReveal = async (input: {
  itemRef: string
  itemName: string
  action: RevealAction
  reason: string
  minutes: 10 | 60
}): Promise<RevealRequest> => {
  await mockDelay()
  const reason = input.reason.trim()
  if (reason.length < REASON_MIN_LENGTH) throw new Error(`Say why you need it (at least ${REASON_MIN_LENGTH} characters).`)
  if (reason.length > 500) throw new Error('Keep the reason under 500 characters.')
  if (vaultExtrasDb.requests.some((r) => r.itemRef === input.itemRef && r.requestedBy === myName() && r.status === 'pending'))
    throw new Error(`You already asked for ${input.itemName}. It's waiting for an approver.`)
  const request: RevealRequest = {
    requestId: nextId(),
    ...input,
    reason,
    status: 'pending',
    requestedBy: myName(),
    requestedAt: now(),
  }
  vaultExtrasDb.requests.push(request)
  recordAudit('vault.reveal.request', 'vault_item', input.itemName, `${input.action}: ${reason}`)
  return clone(request)
}

export const cancelRequest = async (requestId: number): Promise<void> => {
  await mockDelay()
  const r = vaultExtrasDb.requests.find((y) => y.requestId === requestId) ?? notFound('request')
  vaultExtrasDb.requests = vaultExtrasDb.requests.filter((y) => y !== r)
  recordAudit('vault.reveal.cancel', 'vault_item', r.itemName)
}
