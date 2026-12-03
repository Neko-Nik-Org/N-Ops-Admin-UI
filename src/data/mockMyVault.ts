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
 * In-memory store for My vault (there's no API for it yet; see api/myVault.ts). The app starts with an
 * empty vault; `resetMyVaultMock()` loads the sample below (the one in the design) for tests.
 */

import moment from 'moment'
import type { MyFile, MyFolder, MyNote, ShareLink, Sharing } from '@/types/myVault'

export interface MyVaultState {
  folders: MyFolder[]
  files: MyFile[]
  notes: MyNote[]
  nextId: number
}

const empty = (): MyVaultState => ({ folders: [], files: [], notes: [], nextId: 1 })

export const myVaultDb: MyVaultState = empty()

const ago = (days: number) => moment().subtract(days, 'days').toISOString()
const priv = (): Sharing => ({ people: [], link: null })
const PRIYA = { userId: 2, name: 'Priya Rao', email: 'priya@acme.dev' }
const MARCUS = { userId: 3, name: 'Marcus Chen', email: 'marcus@acme.dev' }
const link = (token: string, more: Partial<ShareLink>): ShareLink => ({
  on: true,
  token,
  url: `https://nops.app/s/${token}`,
  passwordOn: false,
  password: '',
  expires: 'never',
  allowDownload: true,
  views: 0,
  ...more,
})

const folder = (folderId: number, name: string, parentId: number | null, days: number, sharing = priv()): MyFolder => ({
  folderId,
  name,
  parentId,
  updatedAt: ago(days),
  sharing,
})
const file = (
  fileId: number,
  folderId: number | null,
  name: string,
  sizeBytes: number,
  days: number,
  sharing = priv(),
): MyFile => ({
  fileId,
  folderId,
  name,
  ext: name.split('.').pop()!.toUpperCase(),
  sizeBytes,
  updatedAt: ago(days),
  sharing,
})

/** Loads the sample vault: nested folders, files, notes, and a few shares. */
export const resetMyVaultMock = () => {
  Object.assign(myVaultDb, {
    nextId: 100,
    folders: [
      folder(1, 'Work', null, 0),
      folder(2, 'Releases', 1, 2, {
        people: [
          { ...PRIYA, role: 'edit' },
          { ...MARCUS, role: 'view' },
        ],
        link: null,
      }),
      folder(3, 'Contracts', 1, 7),
      folder(4, 'Home lab', null, 60),
      folder(5, 'Personal', null, 21),
    ],
    files: [
      file(10, 1, 'architecture-v2.png', 2_516_582, 0, {
        people: [{ ...PRIYA, role: 'view' }],
        link: link('Rb8nW3qe', { allowDownload: false, views: 12 }),
      }),
      file(11, 1, 'q1-roadmap.xlsx', 90_112, 4),
      file(12, 2, 'v2.4-demo-script.md', 6_144, 2),
      file(13, 2, 'release-banner.png', 1_153_434, 2),
      file(14, 3, 'contract-draft.pdf', 421_888, 7, {
        people: [],
        link: link('k7Qm2xPa', { passwordOn: true, password: 'tidal-amber-42', expires: '7d', views: 4 }),
      }),
      file(15, 3, 'nda-signed.pdf', 292_864, 21),
      file(16, 4, 'network-diagram.png', 1_258_291, 60),
      file(17, 4, 'proxmox-backup.tar.gz', 4_080_218_931, 60),
      file(18, 5, 'car-insurance-2026.pdf', 962_560, 21),
      file(19, null, 'resume-2026.pdf', 167_936, 30),
    ],
    notes: [
      {
        noteId: 20,
        title: 'Vault v2 ideas',
        updatedAt: moment().subtract(2, 'hours').toISOString(),
        sharing: {
          people: [],
          link: link('Hx2dP9mv', {
            passwordOn: true,
            password: 'quiet-river-17',
            expires: '30d',
            allowDownload: false,
            views: 2,
          }),
        },
        blocks: [
          { type: 'p', text: 'Things to try after the 2.4 release.' },
          { type: 'h2', text: 'Mobile' },
          { type: 'todo', text: 'Expiry alerts for certificates', done: false },
          { type: 'todo', text: 'Face ID before every copy', done: true },
          { type: 'h2', text: 'Web' },
          { type: 'li', text: 'Bulk edit across environments' },
          { type: 'li', text: 'Show which servers read each key' },
          { type: 'code', text: 'nops vault diff payments-api --env production' },
          { type: 'quote', text: 'Keep the vault boring: fast, quiet and obvious.' },
        ],
      },
      {
        noteId: 21,
        title: 'Release checklist 2.4',
        updatedAt: ago(1),
        sharing: { people: [{ ...PRIYA, role: 'edit' }], link: null },
        blocks: [
          { type: 'todo', text: 'Tag the release', done: true },
          { type: 'todo', text: 'Update the changelog', done: true },
          { type: 'todo', text: 'Record the demo video', done: false },
          { type: 'todo', text: 'Post on the blog and YouTube', done: false },
        ],
      },
      {
        noteId: 22,
        title: 'SMTP setup',
        updatedAt: ago(3),
        sharing: priv(),
        blocks: [
          { type: 'p', text: 'Host smtp.example.com, port 587 with STARTTLS. Sender is no-reply@example.com.' },
          { type: 'code', text: 'swaks --to me@example.com --server smtp.example.com:587 --tls' },
        ],
      },
      {
        noteId: 23,
        title: 'Home lab',
        updatedAt: ago(14),
        sharing: priv(),
        blocks: [
          { type: 'p', text: 'Proxmox on the mini PC, backups every Sunday night to the NAS.' },
          { type: 'li', text: 'Router: 10.0.0.1' },
          { type: 'li', text: 'Proxmox: 10.0.0.5:8006' },
        ],
      },
      {
        noteId: 24,
        title: 'Reading list',
        updatedAt: ago(30),
        sharing: priv(),
        blocks: [
          { type: 'li', text: 'Designing Data-Intensive Applications' },
          { type: 'li', text: 'The Rust Programming Language' },
          { type: 'li', text: 'Site Reliability Engineering' },
        ],
      },
    ],
  } satisfies MyVaultState)
}

/** Back to an empty vault. */
export const clearMyVaultMock = () => Object.assign(myVaultDb, empty())
