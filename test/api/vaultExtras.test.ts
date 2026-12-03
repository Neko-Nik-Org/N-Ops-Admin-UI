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
/** Tests for the mock parts of the Vault (api/vaultExtras.ts), My vault (api/myVault.ts) and their validation. */

import { beforeEach, describe, expect, it } from 'vitest'
import {
  addCertificate,
  cancelRequest,
  deleteSshKey,
  generateSshKey,
  importSshKey,
  listMyRequests,
  listSshKeys,
  regenerateSshKey,
  requestReveal,
  uploadFile,
} from '@/api/vaultExtras'
import {
  createMyFolder,
  createMyNote,
  getMyVaultContents,
  saveMyNote,
  shareWithPerson,
  stopSharing,
  updateShareLink,
  uploadMyFile,
} from '@/api/myVault'
import { resetAdminMock } from '@/data/mockAdmin'
import { resetVaultMock } from '@/data/mockVault'
import { extrasOf } from '@/data/mockVaultExtras'
import * as myVaultRules from '@/validation/myVault'
import { certificateErrors, fileNameError, itemNameError, projectNameError } from '@/validation/vault'
import type { VaultProject } from '@/types/vault'

const PEM =
  '-----BEGIN CERTIFICATE-----\nMIIB\n-----END CERTIFICATE-----\n-----BEGIN PRIVATE KEY-----\nMIIE\n-----END PRIVATE KEY-----'

beforeEach(() => {
  resetAdminMock()
  resetVaultMock()
})

describe('vault validation', () => {
  it('checks project, item and file names', () => {
    const projects = [{ projectId: 1, projectName: 'web' }] as VaultProject[]
    expect(projectNameError('', projects)).toBe('Enter a name.')
    expect(projectNameError('Web', projects)).toMatch(/lowercase/)
    expect(projectNameError('web', projects)).toBe('A project called "web" already exists.')
    expect(projectNameError('web', projects, projects[0])).toBeUndefined()
    expect(itemNameError('deploy-prod')).toBe('')
    expect(itemNameError('Deploy Prod')).toMatch(/lowercase/)
    expect(fileNameError('../etc/passwd')).toMatch(/can't contain/)
    expect(fileNameError('backup.tar.gz')).toBe('')
  })

  it('checks a certificate: host names, a future expiry, and both PEM blocks', () => {
    const ok = { name: 'api', commonName: 'api.acme.io', sans: '*.acme.io, www.acme.io', validTo: '2099-01-01', pem: PEM }
    expect(certificateErrors(ok)).toEqual({})
    expect(certificateErrors({ ...ok, sans: 'not a host!' }).sans).toMatch(/isn't a host name/)
    expect(certificateErrors({ ...ok, validTo: '2020-01-01' }).validTo).toMatch(/already expired/)
    expect(certificateErrors({ ...ok, pem: PEM.split('\n-----BEGIN PRIVATE')[0]! }).pem).toMatch(/private key/)
  })

  it('checks My vault names, notes and link passwords', () => {
    const { itemNameError: myNameError, noteError, linkPasswordError } = myVaultRules
    expect(myNameError(' ', 'folder')).toBe('Name the folder.')
    expect(myNameError('a/b', 'file')).toMatch(/can't contain/)
    expect(myNameError('Tax returns 2026', 'folder')).toBe('')
    expect(noteError('x'.repeat(101), 0)).toMatch(/under 100/)
    expect(noteError('Ok', 20_001)).toMatch(/at most/)
    expect(linkPasswordError(true, ' ')).toMatch(/Set a password/)
    expect(linkPasswordError(false, '')).toBe('')
  })
})

describe('vault extras api (mock)', () => {
  it('refuses a duplicate or empty file', async () => {
    await expect(uploadFile({ name: 'GeoLite2-City.mmdb', type: 'Binary', sizeBytes: 10, needsApproval: false })).rejects.toThrow(
      /already in the vault/,
    )
    await expect(uploadFile({ name: 'empty.bin', type: 'Binary', sizeBytes: 0, needsApproval: false })).rejects.toThrow(/empty/)
  })

  it('generates SSH keys with unique names, and regenerates a pair in place', async () => {
    const key = await generateSshKey({ name: 'deploy-web', algorithm: 'ed25519' })
    expect(key.kind).toBe('private')
    expect(key.publicKey).toMatch(/^ssh-ed25519 /)
    await expect(generateSshKey({ name: 'deploy-web', algorithm: 'rsa-4096' })).rejects.toThrow(/already exists/)
    const next = await regenerateSshKey(key.keyId)
    expect(next.keyId).toBe(key.keyId)
    expect(next.publicKey).not.toBe(key.publicKey)
    await deleteSshKey(key.keyId)
    expect((await listSshKeys()).some((k) => k.keyId === key.keyId)).toBe(false)
  })

  it('imports a public key alone, which cannot be regenerated, and checks what is pasted', async () => {
    const pub = 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl partner'
    await expect(importSshKey({ name: 'partner', publicKey: 'not a key', privateKey: '' })).rejects.toThrow(/starts with/)
    await expect(importSshKey({ name: 'partner', publicKey: pub, privateKey: 'oops' })).rejects.toThrow(/BEGIN/)
    const key = await importSshKey({ name: 'partner', publicKey: pub, privateKey: '' })
    expect(key).toMatchObject({ kind: 'public', algorithm: 'ed25519' })
    await expect(regenerateSshKey(key.keyId)).rejects.toThrow(/only a public key/)
  })

  it('renews a certificate, or refuses a second active one with the same name', async () => {
    const input = { name: 'wildcard-acme-io', commonName: '*.acme.io', sans: '', validTo: '2099-01-01', pem: PEM }
    await expect(addCertificate(2, input)).rejects.toThrow(/Add renewed certificate/)
    const old = extrasOf(2).certs[0]!
    await addCertificate(2, { ...input, replaces: old.certId })
    expect(old.status).toBe('Replaced')
  })

  it('keeps one pending reveal request per item, which can be cancelled', async () => {
    const input = {
      itemRef: 'secret:1',
      itemName: 'DATABASE_URL',
      action: 'reveal' as const,
      reason: 'Debugging payouts',
      minutes: 10 as const,
    }
    await expect(requestReveal({ ...input, reason: 'why' })).rejects.toThrow(/at least 10/)
    const r = await requestReveal(input)
    await expect(requestReveal(input)).rejects.toThrow(/waiting for an approver/)
    expect(await listMyRequests()).toHaveLength(1)
    await cancelRequest(r.requestId)
    expect(await listMyRequests()).toHaveLength(0)
  })
})

describe('my vault api (mock)', () => {
  it('makes folders and uploads files, refusing duplicates and empty files', async () => {
    const before = await getMyVaultContents()
    expect(before.folders.filter((f) => f.parentId === null).map((f) => f.name)).toEqual(['Work', 'Home lab', 'Personal'])
    const folder = await createMyFolder('Taxes', null)
    await expect(createMyFolder('Taxes', null)).rejects.toThrow(/already a folder/)
    await uploadMyFile(folder.folderId, { name: '2026.pdf', sizeBytes: 1200 })
    await expect(uploadMyFile(folder.folderId, { name: '2026.pdf', sizeBytes: 1200 })).rejects.toThrow(/already in this folder/)
    await expect(uploadMyFile(null, { name: 'empty.txt', sizeBytes: 0 })).rejects.toThrow(/empty/)
    const after = await getMyVaultContents()
    expect(after.files.filter((f) => f.folderId === folder.folderId).map((f) => f.name)).toEqual(['2026.pdf'])
  })

  it('saves notes, newest first', async () => {
    const note = await createMyNote()
    await saveMyNote(note.noteId, { title: 'Door code', blocks: [{ type: 'p', text: '4711' }] })
    const { notes } = await getMyVaultContents()
    expect(notes[0]).toMatchObject({ title: 'Door code', blocks: [{ text: '4711' }] })
    await expect(saveMyNote(note.noteId, { title: 'x'.repeat(101), blocks: [] })).rejects.toThrow(/under 100/)
  })

  it('shares with people in the org and by link, and stops sharing', async () => {
    const target = { kind: 'folder' as const, id: 4 } // Home lab, private
    await expect(shareWithPerson(target, 'someone@else.com', 'view')).rejects.toThrow(/not in your org/)
    const shared = await shareWithPerson(target, 'marcus@acme.dev', 'edit')
    expect(shared.people).toEqual([expect.objectContaining({ name: 'Marcus Chen', role: 'edit' })])
    await expect(shareWithPerson(target, 'Marcus Chen', 'view')).rejects.toThrow(/already has access/)
    const linked = await updateShareLink(target, { on: true, expires: '7d' })
    expect(linked.link).toMatchObject({ on: true, expires: '7d', allowDownload: true })
    expect((await stopSharing(target)).people).toEqual([])
    expect((await getMyVaultContents()).folders.find((f) => f.folderId === 4)!.sharing).toEqual({ people: [], link: null })
  })
})
