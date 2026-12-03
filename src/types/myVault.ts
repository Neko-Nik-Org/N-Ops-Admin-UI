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
 * My vault: the signed-in user's own files (in folders) and notes, encrypted on their device and
 * private until they share them, with people in the org or by a public link.
 */

/** What can be shared: a folder (and everything in it), a file or a note. */
export type ShareKind = 'folder' | 'file' | 'note'

export interface ShareTarget {
  kind: ShareKind
  id: number
}

export type ShareRole = 'view' | 'edit'

/** Someone in the org an item is shared with. */
export interface SharePerson {
  userId: number
  name: string
  email: string
  role: ShareRole
}

export type LinkExpiry = 'never' | '1d' | '7d' | '30d'

/** A public link: anyone with it (and the password, if set) can open the item. */
export interface ShareLink {
  on: boolean
  token: string
  url: string
  passwordOn: boolean
  password: string
  expires: LinkExpiry
  /** Files and folders only. */
  allowDownload: boolean
  views: number
}

/** A change to a public link: on or off, its password, expiry or download switch. */
export type LinkPatch = Partial<Pick<ShareLink, 'on' | 'passwordOn' | 'password' | 'expires' | 'allowDownload'>>

export interface Sharing {
  people: SharePerson[]
  link: ShareLink | null
}

/** A folder; `parentId` null means it sits in "My files". */
export interface MyFolder {
  folderId: number
  name: string
  parentId: number | null
  updatedAt: string
  sharing: Sharing
}

export interface MyFile {
  fileId: number
  /** null: in "My files". */
  folderId: number | null
  name: string
  /** Upper-case extension, e.g. PDF; empty when there is none. */
  ext: string
  sizeBytes: number
  updatedAt: string
  sharing: Sharing
}

export type NoteBlockType = 'p' | 'h1' | 'h2' | 'li' | 'todo' | 'code' | 'quote'

/** One line of a note. */
export interface NoteBlock {
  type: NoteBlockType
  text: string
  /** To-dos only. */
  done?: boolean
}

export interface MyNote {
  noteId: number
  title: string
  blocks: NoteBlock[]
  updatedAt: string
  sharing: Sharing
}

export interface MyNoteInput {
  title: string
  blocks: NoteBlock[]
}
