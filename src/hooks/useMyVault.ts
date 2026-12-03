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

/** My vault (MOCK API): folders, files, notes and sharing. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createMyFolder,
  createMyNote,
  deleteMyFile,
  deleteMyNote,
  getMyVaultContents,
  saveMyNote,
  setPersonRole,
  shareWithPerson,
  stopSharing,
  unshareWithPerson,
  updateShareLink,
  uploadMyFile,
} from '@/api/myVault'
import type { LinkPatch, MyNoteInput, ShareRole, ShareTarget } from '@/types/myVault'

const KEY = ['my-vault'] as const

/** Folders, files and notes. */
export const useMyVaultContents = () => useQuery({ queryKey: [...KEY, 'contents'], queryFn: getMyVaultContents })

const useMyVaultMutation = <V, R>(fn: (vars: V) => Promise<R>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEY }),
  })
}

export const useCreateMyFolder = () =>
  useMyVaultMutation(({ name, parentId }: { name: string; parentId: number | null }) => createMyFolder(name, parentId))
export const useUploadMyFile = () =>
  useMyVaultMutation(({ folderId, name, sizeBytes }: { folderId: number | null; name: string; sizeBytes: number }) =>
    uploadMyFile(folderId, { name, sizeBytes }),
  )
export const useDeleteMyFile = () => useMyVaultMutation((fileId: number) => deleteMyFile(fileId))

export const useCreateMyNote = () => useMyVaultMutation(() => createMyNote())
export const useSaveMyNote = () =>
  useMyVaultMutation(({ noteId, input }: { noteId: number; input: MyNoteInput }) => saveMyNote(noteId, input))
export const useDeleteMyNote = () => useMyVaultMutation((noteId: number) => deleteMyNote(noteId))

export const useShareWithPerson = () =>
  useMyVaultMutation(({ target, query, role }: { target: ShareTarget; query: string; role: ShareRole }) =>
    shareWithPerson(target, query, role),
  )
export const useSetPersonRole = () =>
  useMyVaultMutation(({ target, userId, role }: { target: ShareTarget; userId: number; role: ShareRole }) =>
    setPersonRole(target, userId, role),
  )
export const useUnshareWithPerson = () =>
  useMyVaultMutation(({ target, userId }: { target: ShareTarget; userId: number }) => unshareWithPerson(target, userId))
export const useUpdateShareLink = () =>
  useMyVaultMutation(({ target, patch }: { target: ShareTarget; patch: LinkPatch }) => updateShareLink(target, patch))
export const useStopSharing = () => useMyVaultMutation((target: ShareTarget) => stopSharing(target))
