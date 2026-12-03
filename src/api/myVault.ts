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
 * My vault: MOCK. The API has no endpoints for a personal vault yet, so this reads and writes
 * data/mockMyVault.ts. Files and notes are the signed-in user's own and private until shared: with
 * people in the org, or by a public link (optionally with a password and an expiry).
 */

import { db as adminDb, recordAudit } from '@/data/mockAdmin'
import { clone, mockDelay, notFound } from '@/data/mockBackend'
import { me } from '@/data/mockVault'
import { myVaultDb } from '@/data/mockMyVault'
import type {
  MyFile,
  MyFolder,
  MyNote,
  MyNoteInput,
  LinkPatch,
  ShareLink,
  ShareRole,
  ShareTarget,
  Sharing,
} from '@/types/myVault'
import { itemNameError, noteError } from '@/validation/myVault'

const TOKEN_CHARS = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const randomToken = (n = 8) =>
  Array.from(crypto.getRandomValues(new Uint32Array(n)), (x) => TOKEN_CHARS[x % TOKEN_CHARS.length]).join('')

/** Where public links point. */
export const SHARE_BASE_URL = 'https://nops.app/s/'

const now = () => new Date().toISOString()
const nextId = () => myVaultDb.nextId++

// ── Contents ─────────────────────────────────────────

export interface MyVaultContents {
  folders: MyFolder[]
  files: MyFile[]
  notes: MyNote[]
}

export const getMyVaultContents = async (): Promise<MyVaultContents> => {
  await mockDelay()
  return clone({
    folders: myVaultDb.folders,
    files: myVaultDb.files,
    notes: [...myVaultDb.notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  })
}

const folderOf = (folderId: number | null) => {
  if (folderId !== null && !myVaultDb.folders.some((f) => f.folderId === folderId)) notFound('folder')
}

export const createMyFolder = async (name: string, parentId: number | null): Promise<MyFolder> => {
  await mockDelay()
  folderOf(parentId)
  const error = itemNameError(name, 'folder')
  if (error) throw new Error(error)
  const n = name.trim()
  if (myVaultDb.folders.some((f) => f.parentId === parentId && f.name.toLowerCase() === n.toLowerCase()))
    throw new Error(`There is already a folder called ${n} here.`)
  const folder: MyFolder = { folderId: nextId(), name: n, parentId, updatedAt: now(), sharing: { people: [], link: null } }
  myVaultDb.folders.push(folder)
  return clone(folder)
}

/** Stores a file's encrypted bytes (the mock keeps its name and size). */
export const uploadMyFile = async (folderId: number | null, input: { name: string; sizeBytes: number }): Promise<MyFile> => {
  await mockDelay()
  folderOf(folderId)
  const error = itemNameError(input.name, 'file')
  if (error) throw new Error(error)
  if (input.sizeBytes <= 0) throw new Error(`${input.name} is empty.`)
  const name = input.name.trim()
  if (myVaultDb.files.some((f) => f.folderId === folderId && f.name === name))
    throw new Error(`${name} is already in this folder. Delete it first or rename the new one.`)
  const dot = name.lastIndexOf('.')
  const file: MyFile = {
    fileId: nextId(),
    folderId,
    name,
    ext:
      dot > 0
        ? name
            .slice(dot + 1)
            .toUpperCase()
            .slice(0, 4)
        : '',
    sizeBytes: input.sizeBytes,
    updatedAt: now(),
    sharing: { people: [], link: null },
  }
  myVaultDb.files.push(file)
  return clone(file)
}

export const deleteMyFile = async (fileId: number): Promise<void> => {
  await mockDelay()
  if (!myVaultDb.files.some((f) => f.fileId === fileId)) notFound('file')
  myVaultDb.files = myVaultDb.files.filter((f) => f.fileId !== fileId)
}

// ── Notes ─────────────────────────────────────────

export const createMyNote = async (): Promise<MyNote> => {
  await mockDelay()
  const note: MyNote = { noteId: nextId(), title: '', blocks: [], updatedAt: now(), sharing: { people: [], link: null } }
  myVaultDb.notes.push(note)
  return clone(note)
}

export const saveMyNote = async (noteId: number, input: MyNoteInput): Promise<MyNote> => {
  await mockDelay()
  const note = myVaultDb.notes.find((n) => n.noteId === noteId) ?? notFound('note')
  const error = noteError(
    input.title,
    input.blocks.reduce((sum, b) => sum + b.text.length, 0),
  )
  if (error) throw new Error(error)
  Object.assign(note, { title: input.title, blocks: clone(input.blocks), updatedAt: now() })
  return clone(note)
}

export const deleteMyNote = async (noteId: number): Promise<void> => {
  await mockDelay()
  if (!myVaultDb.notes.some((n) => n.noteId === noteId)) notFound('note')
  myVaultDb.notes = myVaultDb.notes.filter((n) => n.noteId !== noteId)
}

// ── Sharing ─────────────────────────────────────────

const sharingOf = (target: ShareTarget): { sharing: Sharing; name: string } => {
  const item =
    target.kind === 'folder'
      ? myVaultDb.folders.find((f) => f.folderId === target.id)
      : target.kind === 'file'
        ? myVaultDb.files.find((f) => f.fileId === target.id)
        : myVaultDb.notes.find((n) => n.noteId === target.id)
  if (!item) return notFound(target.kind)
  return { sharing: item.sharing, name: 'name' in item ? item.name : item.title || 'Untitled' }
}

/** Shares an item with someone in the org, found by email or name. */
export const shareWithPerson = async (target: ShareTarget, query: string, role: ShareRole): Promise<Sharing> => {
  await mockDelay()
  const { sharing, name } = sharingOf(target)
  const q = query.trim().toLowerCase()
  if (!q) throw new Error('Type the name or email of someone in your org.')
  const user = adminDb.users.find(
    (u) => u.primaryEmail.toLowerCase() === q || u.displayName.toLowerCase() === q || u.userName.toLowerCase() === q,
  )
  if (!user)
    throw new Error(
      q.includes('@')
        ? `${query.trim()} is not in your org. Turn on the public link to share with people outside it.`
        : `Nobody in your org is called ${query.trim()}. Try their email.`,
    )
  if (user.userId === me().userId) throw new Error('You already own it.')
  if (sharing.people.some((p) => p.userId === user.userId)) throw new Error(`${user.displayName} already has access.`)
  sharing.people.push({ userId: user.userId, name: user.displayName, email: user.primaryEmail, role })
  recordAudit('vault.personal.share', 'vault_personal', name, `${user.displayName} · can ${role}`)
  return clone(sharing)
}

export const setPersonRole = async (target: ShareTarget, userId: number, role: ShareRole): Promise<Sharing> => {
  await mockDelay()
  const { sharing } = sharingOf(target)
  const p = sharing.people.find((x) => x.userId === userId) ?? notFound('person')
  p.role = role
  return clone(sharing)
}

export const unshareWithPerson = async (target: ShareTarget, userId: number): Promise<Sharing> => {
  await mockDelay()
  const { sharing } = sharingOf(target)
  sharing.people = sharing.people.filter((x) => x.userId !== userId)
  return clone(sharing)
}

/** Turns the public link on or off, or changes its password, expiry or download setting. */
export const updateShareLink = async (target: ShareTarget, patch: LinkPatch): Promise<Sharing> => {
  await mockDelay()
  const { sharing, name } = sharingOf(target)
  const token = sharing.link?.token ?? randomToken()
  const link: ShareLink = sharing.link ?? {
    on: false,
    token,
    url: SHARE_BASE_URL + token,
    passwordOn: false,
    password: '',
    expires: 'never',
    allowDownload: target.kind !== 'note',
    views: 0,
  }
  Object.assign(link, patch)
  sharing.link = link
  if (patch.on !== undefined)
    recordAudit('vault.personal.link', 'vault_personal', name, patch.on ? 'Public link on' : 'Public link off')
  return clone(sharing)
}

/** Makes the item private again: nobody keeps access and the old link stops working. */
export const stopSharing = async (target: ShareTarget): Promise<Sharing> => {
  await mockDelay()
  const { sharing, name } = sharingOf(target)
  sharing.people = []
  sharing.link = null
  recordAudit('vault.personal.unshare', 'vault_personal', name)
  return clone(sharing)
}
