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
 * Vault home (/vault): the organization's projects, each with when it was made and last changed,
 * a warning when a certificate is about to run out, and Edit / Delete; with search, the top bar's
 * tag filter and New project.
 */

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { SearchInput } from '@/components/form/SearchInput'
import { vaultPath } from '@/constants/routes'
import { useOrgInfo } from '@/hooks/useAccount'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useSelectedTag } from '@/hooks/useTags'
import { useExpiringCert } from '@/hooks/useVault'
import type { VaultProject } from '@/types/vault'
import { formatDate, formatDateTime, formatRelative, matchesSearch } from '@/utils/format'
import { Pill, ProjectTile } from '../parts'
import { DeleteProjectDialog, ProjectFormDialog } from './ProjectDialogs'

/** Edit and Delete on a row, each shown only with its permission. */
interface RowActions {
  canEdit: boolean
  canDelete: boolean
  onEdit: () => void
  onDelete: () => void
}

const ProjectRow = ({ project, onOpen, actions }: { project: VaultProject; onOpen: () => void; actions: RowActions }) => {
  const expiring = useExpiringCert(project.projectId)
  const { canEdit, canDelete, onEdit, onDelete } = actions
  return (
    <div
      role="link"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => e.key === 'Enter' && onOpen()}
      className="flex w-full cursor-pointer items-center gap-4 border-t border-border/70 px-4.5 py-3.5 text-left outline-none hover:bg-text/[0.03] focus-visible:ring-1 focus-visible:ring-signal focus-visible:ring-inset"
    >
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <ProjectTile name={project.projectName} />
        <span className="flex min-w-0 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold text-text">{project.projectName}</span>
            {expiring !== undefined && (
              <Pill tone="warn">
                {expiring <= 0 ? 'Cert expired' : `Cert expires in ${expiring} day${expiring === 1 ? '' : 's'}`}
              </Pill>
            )}
          </span>
          <span className="truncate text-sm text-text-muted">{project.description || 'No description yet'}</span>
        </span>
      </span>
      <span className="w-28 shrink-0 text-sm text-text-muted" title={formatDateTime(project.createdAt)}>
        {formatDate(project.createdAt)}
      </span>
      <span className="w-28 shrink-0 text-sm text-text-muted" title={formatDateTime(project.updatedAt)}>
        {formatRelative(project.updatedAt)}
      </span>
      {(canEdit || canDelete) && (
        // the buttons act on their own; a click or Enter there doesn't open the project
        <span
          className="flex w-16 shrink-0 items-center justify-end gap-1"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {canEdit && (
            <LoadingButton
              variant="ghost"
              size="sm"
              icon={<Pencil size={14} />}
              aria-label={`Edit ${project.projectName}`}
              title="Edit"
              onClick={onEdit}
            />
          )}
          {canDelete && (
            <LoadingButton
              variant="ghost"
              size="sm"
              icon={<Trash2 size={14} />}
              aria-label={`Delete ${project.projectName}`}
              title="Delete"
              onClick={onDelete}
            />
          )}
        </span>
      )}
    </div>
  )
}

export const VaultHome = ({ projects }: { projects: readonly VaultProject[] }) => {
  const navigate = useNavigate()
  // the environment comes from the top bar's tag picker
  const { selectedTag } = useSelectedTag()
  const canCreate = useHasPermissions('vault:project:view', 'vault:project:create')
  const { data: org } = useOrgInfo()
  const atQuota = !!org && org.vaultProjects.current >= org.vaultProjects.limit
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const canEdit = useHasPermissions('vault:project:view', 'vault:project:edit')
  const canDelete = useHasPermissions('vault:project:view', 'vault:project:delete')
  const [action, setAction] = useState<{ kind: 'edit' | 'delete'; project: VaultProject } | null>(null)
  const close = () => setAction(null)

  // a project made before environments were picked uses every tag
  const visible = projects.filter(
    (p) =>
      matchesSearch(search, p.projectName, p.description) &&
      (!selectedTag || !p.environments || p.environments.includes(selectedTag.tagId)),
  )

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Projects" />

      <div className="flex flex-wrap items-center gap-2.5">
        <SearchInput value={search} onChange={setSearch} placeholder="Find a project" className="w-full sm:w-96" />
        {/* .n-btn resets its margin, so the wrapper takes ml-auto */}
        {canCreate && (
          <div className="ml-auto">
            <LoadingButton
              icon={<Plus size={16} />}
              onClick={() => setCreating(true)}
              disabled={atQuota}
              title={atQuota ? `Your plan allows ${org?.vaultProjects.limit} projects.` : undefined}
            >
              New project
            </LoadingButton>
          </div>
        )}
      </div>
      {atQuota && canCreate && (
        <p className="text-sm text-warning">
          You've used all {org?.vaultProjects.limit} vault projects on your plan. Delete one or raise the limit to add more.
        </p>
      )}

      <section aria-label="Projects" className="overflow-hidden rounded-xl border border-border bg-surface-raised">
        <div className="overflow-x-auto">
          <div className="min-w-[40rem]">
            <div className="flex gap-4 bg-ink/60 px-4.5 py-2.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
              <span className="flex-1">Project</span>
              <span className="w-28 shrink-0">Created</span>
              <span className="w-28 shrink-0">Updated</span>
              {(canEdit || canDelete) && <span className="w-16 shrink-0 text-right">Actions</span>}
            </div>
            {visible.map((p) => (
              <ProjectRow
                key={p.projectId}
                project={p}
                onOpen={() => navigate(vaultPath(p.projectId))}
                actions={{
                  canEdit,
                  canDelete,
                  onEdit: () => setAction({ kind: 'edit', project: p }),
                  onDelete: () => setAction({ kind: 'delete', project: p }),
                }}
              />
            ))}
            {!visible.length && (
              <p className="border-t border-border px-4.5 py-7 text-sm text-text-muted">
                {projects.length ? 'No project matches this search.' : 'No projects yet. Create one with New project.'}
              </p>
            )}
          </div>
        </div>
        {/* the count sits where a pager would, bottom left */}
        {projects.length > 0 && (
          <div className="border-t border-border px-4.5 py-3 text-sm text-text-muted">
            {visible.length} of {projects.length} project{projects.length === 1 ? '' : 's'}
            {selectedTag && ` in ${selectedTag.tagName}`}
          </div>
        )}
      </section>

      <ProjectFormDialog
        open={creating}
        projects={projects}
        onClose={() => setCreating(false)}
        onSaved={(id) => id !== null && navigate(vaultPath(id))}
      />
      <ProjectFormDialog
        open={action?.kind === 'edit'}
        project={action?.kind === 'edit' ? action.project : undefined}
        projects={projects}
        onClose={close}
      />
      <DeleteProjectDialog project={action?.kind === 'delete' ? action.project : null} onClose={close} onDeleted={close} />
    </div>
  )
}
