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
/** Vault project dialogs: create / edit (name, description, environments), and delete with a summary of what goes with it. */

import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { Input } from '@/components/form/Input'
import { LoadingButton } from '@/components/LoadingButton'
import { useAsyncAction } from '@/hooks/useAsyncAction'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dialog } from '@/components/Dialog'
import { FormField } from '@/components/form/FormField'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { REQUIRED_MARK } from '@/constants/styles'
import { useTags } from '@/hooks/useTags'
import { useCreateProject, useDeleteProject, useProjectContents, useUpdateProject } from '@/hooks/useVault'
import type { VaultContainerInput, VaultProject } from '@/types/vault'
import { errorStatus } from '@/utils/apiError'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'
import { envTone } from '@/utils/vault'
import { projectNameError } from '@/validation/vault'

/** Name, description and environments of a project. */
const ProjectForm = ({
  project,
  projects,
  onClose,
  onSaved,
}: {
  project?: VaultProject
  projects: readonly VaultProject[]
  onClose: () => void
  onSaved: (id: number | null) => void
}) => {
  const { data: tags, isSuccess: tagsLoaded } = useTags()
  const current = project?.environments ?? (project ? (tags ?? []).map((t) => t.tagId) : null)
  const [name, setName] = useState(project?.projectName ?? '')
  const [description, setDescription] = useState(project?.description ?? '')
  // a new project starts with every tag that looks like an environment ticked
  const [envs, setEnvs] = useState<number[] | null>(current)
  const picked = envs ?? (tags ?? []).filter((t) => /^(dev|stag|prod)/i.test(t.tagName)).map((t) => t.tagId)
  const [errors, setErrors] = useState<{ name?: string; envs?: string }>({})
  const { mutateAsync: createProject } = useCreateProject()
  const { mutateAsync: updateProject } = useUpdateProject()

  const [saveState, save] = useAsyncAction(
    async (input: VaultContainerInput): Promise<number | null> => {
      if (project) return updateProject({ project, input }).then(() => null)
      return (await createProject(input)).projectId
    },
    { successMs: 400 },
  )

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const clean = name.trim()
    const next = {
      name: projectNameError(clean, projects, project),
      envs: picked.length ? undefined : 'Pick at least one environment.',
    }
    setErrors(next)
    if (next.name || next.envs) return
    // keep the order of the tag list
    const environments = (tags ?? []).map((t) => t.tagId).filter((id) => picked.includes(id))
    save({ name: clean, description: description.trim(), environments })
      .then((id) => {
        toast.success(project ? `Saved ${clean}.` : `Created ${clean}.`)
        onSaved(id)
        setTimeout(onClose, 400)
      })
      // the API reports a duplicate name only as a bare 417 database error
      .catch((err: Error) =>
        setErrors({ name: errorStatus(err) === 417 ? `A project called "${clean}" already exists.` : err.message }),
      )
  }

  const toggle = (id: number) => {
    setEnvs(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])
    setErrors((x) => ({ ...x, envs: undefined }))
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <FormField id="projectName" required label="Name" error={errors.name}>
        <Input
          id="projectName"
          value={name}
          onChange={(e) => {
            setName(e.target.value)
            setErrors((x) => ({ ...x, name: undefined }))
          }}
          placeholder="billing-worker"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          maxLength={40}
          hasError={!!errors.name}
          className="font-mono"
        />
      </FormField>
      <p className="-mt-2 text-xs text-text-muted">
        Lowercase letters, numbers and dashes. It's also the project's path in the API.
      </p>
      <FormField id="projectDescription" label="Description">
        <Input
          id="projectDescription"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="What this app does"
          maxLength={200}
          autoComplete="off"
        />
      </FormField>
      <fieldset className="flex flex-col gap-2">
        <legend className={cn('pb-2 text-sm text-text-muted', REQUIRED_MARK)}>Environments</legend>
        {!tagsLoaded ? (
          <span className="text-sm text-text-muted">Loading tags…</span>
        ) : !tags?.length ? (
          <span className="text-sm text-text-muted">
            Environments are tags, and there are none yet.{' '}
            <Link to={ROUTES.tags} className="font-medium text-signal hover:underline">
              Create a tag first
            </Link>
            .
          </span>
        ) : (
          tags.map((t) => (
            <label key={t.tagId} className="flex items-center gap-2.5 font-mono text-sm text-text">
              <input
                type="checkbox"
                checked={picked.includes(t.tagId)}
                onChange={() => toggle(t.tagId)}
                className="size-4 accent-signal"
              />
              <span aria-hidden="true" className={cn('size-1.5 rounded-full', envTone(t.tagName))} />
              {t.tagName}
            </label>
          ))
        )}
        {errors.envs && (
          <p role="alert" className="text-sm text-danger">
            {errors.envs}
          </p>
        )}
      </fieldset>
      <p className="text-xs text-text-muted">
        {project
          ? 'Turning an environment off hides it here. Its variables and config files are kept, and come back if you turn it on again.'
          : 'Each environment gets its own variables, config files and API keys. A new encryption key is made for the project.'}
      </p>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" state={saveState} loadingText="Saving" successText="Saved" disabled={!tags?.length}>
          {project ? 'Save' : 'Create project'}
        </LoadingButton>
      </div>
    </form>
  )
}

/** Delete-project confirmation that spells out everything that goes with it. */
export const DeleteProjectDialog = ({
  project,
  onClose,
  onDeleted,
}: {
  project: VaultProject | null
  onClose: () => void
  onDeleted: () => void
}) => {
  const { data: contents } = useProjectContents(project?.projectId ?? null)
  const { mutateAsync: remove } = useDeleteProject()
  return (
    <ConfirmDialog
      open={!!project}
      title="Delete project"
      confirmLabel="Delete project"
      successMessage={`Deleted ${project?.projectName}.`}
      onConfirm={() => remove(project!.projectId).then(onDeleted)}
      onClose={onClose}
    >
      <p>
        Delete <span className="font-medium text-text">{project?.projectName}</span> and everything in it
        {contents
          ? `: ${contents.secrets === null ? 'its variables' : plural(contents.secrets, 'variable')}, ${plural(contents.configs, 'config file')}, ${plural(contents.notes, 'note')} and ${plural(contents.certs, 'certificate')}, with all their versions`
          : ''}
        ? Everything in it is removed permanently, and anything reading these secrets stops working. This can't be undone.
      </p>
    </ConfirmDialog>
  )
}

/** Creates a project, or edits `project` (name, description, environments) when given. */
export const ProjectFormDialog = ({
  open,
  project,
  projects,
  onClose,
  onSaved,
}: {
  open: boolean
  project?: VaultProject
  projects: readonly VaultProject[]
  onClose: () => void
  /** Gets the new project's id after a create, null after an edit. */
  onSaved?: (id: number | null) => void
}) => (
  <Dialog open={open} onClose={onClose} title={project ? 'Edit project' : 'New project'}>
    {open && <ProjectForm project={project} projects={projects} onClose={onClose} onSaved={(id) => onSaved?.(id)} />}
  </Dialog>
)
