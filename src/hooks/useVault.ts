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
/** React Query hooks for the Vault. Every change refreshes the vault data and the admin audit log. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAtomValue } from 'jotai'
import {
  createConfig,
  deleteConfig,
  getConfigVersion,
  listConfigs,
  listConfigVersions,
  rollbackConfig,
  saveConfigVersion,
} from '@/api/vaultConfigs'
import {
  createNote,
  createNoteLink,
  deleteNote,
  deleteNoteLink,
  listNotes,
  listNoteVersions,
  openNote,
  setNoteShares,
  updateNote,
} from '@/api/vaultNotes'
import { forgetProjectContents, getProjectContents } from '@/api/vaultContents'
import { forgetProjectExtras } from '@/data/mockVaultExtras'
import { createVaultProjectAndFind, deleteVaultProject, listVaultProjects, updateVaultProject } from '@/api/vaultProjects'
import {
  addCertificate,
  cancelRequest,
  deleteFile,
  deleteSshKey,
  generateSshKey,
  importSshKey,
  listApprovalSecrets,
  listCertificates,
  listFiles,
  listMyRequests,
  listSshKeys,
  regenerateSshKey,
  requestReveal,
  setFileApproval,
  setSecretApproval,
  uploadFile,
} from '@/api/vaultExtras'
import {
  addSecretVersion,
  createSecret,
  deleteSecret,
  exportDotenv,
  importDotenv,
  listSecrets,
  listSecretVersions,
  listTagSecrets,
  revealSecret,
  rollbackSecret,
  type SecretRef,
} from '@/api/vaultSecrets'
import { useTags } from '@/hooks/useTags'
import { CERT_WARN_DAYS } from '@/constants/vault'
import { daysUntil } from '@/utils/vault'
import { currentUserAtom } from '@/store/session'
import type { Tag } from '@/types/tag'
import type {
  CertificateInput,
  RevealAction,
  SshAlgorithm,
  SshKeyImport,
  ConfigFileInput,
  NoteInput,
  NoteLinkInput,
  SecretInput,
  VaultContainerInput,
  VaultProject,
} from '@/types/vault'

/** Wraps a mutation function so success refreshes everything under ['vault'] and ['admin'] (audit log, usage). */
const useVaultMutation = <V, R>(fn: (vars: V) => Promise<R>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['vault'] }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
        // the real org-info counts vault projects
        queryClient.invalidateQueries({ queryKey: ['user-self', 'org-info'] }),
      ]),
  })
}

// ── Projects ─────────────────────────────────────────────

/** The organization's vault projects, from `GET /vault/project/list` (needs `vault:project:view`). */
export const useVaultProjects = () => useQuery({ queryKey: ['vault', 'projects'], queryFn: listVaultProjects, retry: false })

/** What deleting a project would remove; loaded only while the confirmation is open. */
export const useProjectContents = (projectId: number | null) => {
  const { data: tags } = useTags()
  const tagIds = tags?.map((t) => t.tagId)
  return useQuery({
    queryKey: ['vault', 'project-contents', projectId, tagIds],
    queryFn: () => getProjectContents(projectId!, tagIds!),
    enabled: projectId !== null && !!tagIds,
  })
}

/** Creates a project (live API) and resolves with it, so the caller can select it. */
export const useCreateProject = () => useVaultMutation((input: VaultContainerInput) => createVaultProjectAndFind(input))

/** Renames / re-describes `project`, keeping its other `details` keys. */
export const useUpdateProject = () =>
  useVaultMutation(({ project, input }: { project: VaultProject; input: VaultContainerInput }) =>
    updateVaultProject(project.projectId, input, project.details),
  )

/** Deletes a project (live API, which removes its keys too), then drops the mock files and notes that were inside it. */
export const useDeleteProject = () =>
  useVaultMutation(async (id: number) => {
    await deleteVaultProject(id)
    forgetProjectContents(id)
    forgetProjectExtras(id)
  })

// ── Env (secret keys) ───────────────────────────────────────────

/** The signed-in user's name, stored as `created_by` on each version. */
const useMyName = () => useAtomValue(currentUserAtom)?.displayName ?? ''

export const useSecretVersions = (secret: SecretRef | null) =>
  useQuery({
    queryKey: ['vault', 'secret-versions', secret?.secretId],
    queryFn: () => listSecretVersions(secret!),
    enabled: secret !== null,
    retry: false,
  })

/** Reads one version's value (the API has no audit log for it yet, so nothing else is refreshed). */
export const useRevealSecret = () =>
  useMutation({
    mutationFn: ({ secretId, version }: { secretId: number; version: number }) => revealSecret(secretId, version),
  })

export const useCreateSecret = () => {
  const by = useMyName()
  return useVaultMutation(({ projectId, input }: { projectId: number; input: SecretInput }) => createSecret(projectId, input, by))
}
export const useAddSecretVersion = () => {
  const by = useMyName()
  return useVaultMutation(
    ({ secret, value, note, isHidden }: { secret: SecretRef; value: string; note: string; isHidden: boolean }) =>
      addSecretVersion(secret, value, note, isHidden, by),
  )
}
export const useRollbackSecret = () =>
  useVaultMutation(({ secretId, version }: { secretId: number; version: number }) => rollbackSecret(secretId, version))
export const useDeleteSecret = () => useVaultMutation((secret: SecretRef) => deleteSecret(secret))
export const useImportDotenv = () => {
  const by = useMyName()
  return useVaultMutation(({ projectId, tagId, text, note }: { projectId: number; tagId: number; text: string; note: string }) =>
    importDotenv(projectId, tagId, text, note, by),
  )
}
/** Builds a .env download; reads values only, so nothing is refreshed afterwards. */
export const useExportDotenv = () =>
  useMutation({ mutationFn: ({ projectId, tagId }: { projectId: number; tagId: number }) => exportDotenv(projectId, tagId) })

// ── Conf (config files) ─────────────────────────────────────────

export const useConfigs = (projectId: number | null) =>
  useQuery({ queryKey: ['vault', 'configs', projectId], queryFn: () => listConfigs(projectId!), enabled: projectId !== null })

/** A version's content (null version = current). `stamp` (e.g. currentVersion) refetches when the file changes. */
export const useConfigContent = (fileId: number | null, version: number | null, stamp?: number) =>
  useQuery({
    queryKey: ['vault', 'config', fileId, version ?? 'current', stamp],
    queryFn: () => getConfigVersion(fileId!, version ?? undefined),
    enabled: fileId !== null,
    staleTime: Infinity,
  })

export const useConfigVersions = (fileId: number | null) =>
  useQuery({
    queryKey: ['vault', 'config-versions', fileId],
    queryFn: () => listConfigVersions(fileId!),
    enabled: fileId !== null,
  })

export const useCreateConfig = () =>
  useVaultMutation(({ projectId, input }: { projectId: number; input: ConfigFileInput }) => createConfig(projectId, input))
export const useSaveConfig = () =>
  useVaultMutation(({ fileId, content, note }: { fileId: number; content: string; note: string }) =>
    saveConfigVersion(fileId, content, note),
  )
export const useRollbackConfig = () =>
  useVaultMutation(({ fileId, version }: { fileId: number; version: number }) => rollbackConfig(fileId, version))
export const useDeleteConfig = () => useVaultMutation((fileId: number) => deleteConfig(fileId))

// ── Notes ─────────────────────────────────────────

export const useNotes = (projectId: number | null) =>
  useQuery({ queryKey: ['vault', 'notes', projectId], queryFn: () => listNotes(projectId!), enabled: projectId !== null })

/** The latest version of a note; `stamp` (its latest version number) refetches after a save. */
export const useNoteContent = (noteId: number | null, stamp?: number) =>
  useQuery({
    queryKey: ['vault', 'note', noteId, stamp],
    queryFn: () => openNote(noteId!),
    enabled: noteId !== null,
    retry: false,
    staleTime: Infinity,
  })

export const useNoteVersions = (noteId: number | null) =>
  useQuery({
    queryKey: ['vault', 'note-versions', noteId],
    queryFn: () => listNoteVersions(noteId!),
    enabled: noteId !== null,
    retry: false,
  })

export const useCreateNote = () =>
  useVaultMutation(({ projectId, input }: { projectId: number; input: NoteInput }) => createNote(projectId, input))
export const useUpdateNote = () =>
  useVaultMutation(({ noteId, input }: { noteId: number; input: NoteInput }) => updateNote(noteId, input))
export const useDeleteNote = () => useVaultMutation((noteId: number) => deleteNote(noteId))
export const useSetNoteShares = () =>
  useVaultMutation(({ noteId, shares }: { noteId: number; shares: Parameters<typeof setNoteShares>[1] }) =>
    setNoteShares(noteId, shares),
  )
export const useCreateNoteLink = () =>
  useVaultMutation(({ noteId, input }: { noteId: number; input: NoteLinkInput }) => createNoteLink(noteId, input))
export const useDeleteNoteLink = () =>
  useVaultMutation(({ noteId, shareId }: { noteId: number; shareId: string }) => deleteNoteLink(noteId, shareId))

/** Vault project names by id; falls back to "#id". */
export const useProjectName = () => {
  const { data: projects } = useVaultProjects()
  return (id: number) => projects?.find((p) => p.projectId === id)?.projectName ?? `#${id}`
}

// ── Environments ─────────────────────────────────────────

/**
 * A project's environments: the tags it was set up with, in that order, that the user can see; or
 * every visible tag for a project made before environments were picked. `undefined` while tags load.
 */
export const useProjectEnvironments = (project: VaultProject | null): Tag[] | undefined => {
  const { data: tags } = useTags()
  if (!tags || !project) return undefined
  if (!project.environments) return tags
  return project.environments.flatMap((id) => tags.filter((t) => t.tagId === id))
}

/** One environment's variables (live), sorted by name. */
export const useEnvSecrets = (projectId: number, tagId: number | null) =>
  useQuery({
    queryKey: ['vault', 'secrets', projectId, [tagId]],
    queryFn: async () => (await listTagSecrets(projectId, tagId!)).sort((a, b) => a.name.localeCompare(b.name)),
    enabled: tagId !== null,
    retry: false,
  })

/** A project's variables across the given environments, for counts. */
export const useProjectSecrets = (projectId: number, tagIds: readonly number[] | undefined) =>
  useQuery({
    queryKey: ['vault', 'secrets', projectId, tagIds],
    queryFn: () => listSecrets(projectId, tagIds!),
    enabled: !!tagIds,
    retry: false,
  })

// ── Mock-only parts of the Vault ─────────────────────────────────────────

/** Org-wide files. */
export const useFiles = () => useQuery({ queryKey: ['vault', 'files'], queryFn: listFiles })
export const useUploadFile = () => useVaultMutation((input: Parameters<typeof uploadFile>[0]) => uploadFile(input))
export const useDeleteFile = () => useVaultMutation((fileId: number) => deleteFile(fileId))
export const useSetFileApproval = () =>
  useVaultMutation(({ fileId, on }: { fileId: number; on: boolean }) => setFileApproval(fileId, on))

/** Org-wide SSH keys. */
export const useSshKeys = () => useQuery({ queryKey: ['vault', 'ssh'], queryFn: listSshKeys })
export const useGenerateSshKey = () =>
  useVaultMutation(({ name, algorithm }: { name: string; algorithm: SshAlgorithm }) => generateSshKey({ name, algorithm }))
export const useImportSshKey = () => useVaultMutation((input: SshKeyImport) => importSshKey(input))
export const useRegenerateSshKey = () => useVaultMutation((keyId: number) => regenerateSshKey(keyId))
export const useDeleteSshKey = () => useVaultMutation((keyId: number) => deleteSshKey(keyId))

export const useCertificates = (projectId: number) =>
  useQuery({ queryKey: ['vault', 'certs', projectId], queryFn: () => listCertificates(projectId) })
export const useAddCertificate = () =>
  useVaultMutation(({ projectId, input }: { projectId: number; input: CertificateInput }) => addCertificate(projectId, input))

/** Variables that need approval to reveal or copy. */
export const useApprovalSecrets = () => {
  const { data } = useQuery({ queryKey: ['vault', 'approval-secrets'], queryFn: listApprovalSecrets })
  return new Set(data ?? [])
}
export const useSetSecretApproval = () =>
  useVaultMutation(({ secretId, name, on }: { secretId: number; name: string; on: boolean }) =>
    setSecretApproval(secretId, name, on),
  )

/** The signed-in user's open reveal requests, by item ref. */
export const useMyRequests = () => {
  const { data } = useQuery({ queryKey: ['vault', 'requests'], queryFn: listMyRequests })
  return new Map((data ?? []).map((r) => [r.itemRef, r]))
}
export const useRequestReveal = () =>
  useVaultMutation((input: { itemRef: string; itemName: string; action: RevealAction; reason: string; minutes: 10 | 60 }) =>
    requestReveal(input),
  )
export const useCancelRequest = () => useVaultMutation((requestId: number) => cancelRequest(requestId))

// ── Reveal access and summaries ─────────────────────────────────────────

/** Whether the user may read an item now: no approval needed, or an approved request still open. */
export const useRevealAccess = () => {
  const requests = useMyRequests()
  return (itemRef: string, needsApproval: boolean) => {
    const r = requests.get(itemRef)
    const open = r?.status === 'approved' && !!r.openUntil && Date.parse(r.openUntil) > Date.now()
    return { allowed: !needsApproval || open, pending: r?.status === 'pending', open, request: r }
  }
}

/** The soonest-expiring active certificate of a project, in days, if one runs out within the warning window. */
export const useExpiringCert = (projectId: number) => {
  const certs = useCertificates(projectId).data
  return (certs ?? [])
    .filter((c) => c.status === 'Active')
    .map((c) => daysUntil(c.validTo))
    .filter((d) => d <= CERT_WARN_DAYS)
    .sort((a, b) => a - b)[0]
}

/** Adds a variable at v1 and, when asked, marks it as needing approval to reveal. */
export const useCreateVariable = () => {
  const by = useMyName()
  return useVaultMutation(
    async ({ projectId, input, needsApproval }: { projectId: number; input: SecretInput; needsApproval: boolean }) => {
      await createSecret(projectId, input, by)
      if (!needsApproval) return
      const made = (await listTagSecrets(projectId, input.tagId)).find((s) => s.name === input.name)
      if (made) await setSecretApproval(made.secretId, made.name, true)
    },
  )
}
