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
 * A vault project (/vault/:projectId/:section): its name and environments, a row of tabs (variables
 * and config files per environment; notes and certificates for the whole project), and the open
 * section. The environment is the top bar's tag (under "All tags", production or the project's last
 * environment).
 */

import { Lock, Pencil, Trash2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { LoadingButton } from '@/components/LoadingButton'
import { PageToolbar } from '@/components/PageToolbar'
import { SkeletonText } from '@/components/loading/Skeleton'
import { ROUTES, vaultPath } from '@/constants/routes'
import { SECTIONS } from '@/constants/vault'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useSelectedTag } from '@/hooks/useTags'
import { useCertificates, useConfigs, useEnvSecrets, useNotes, useProjectEnvironments } from '@/hooks/useVault'
import type { Tag } from '@/types/tag'
import { isPerEnvironment, VAULT_SECTIONS, type VaultProject, type VaultSection } from '@/types/vault'
import { DeleteProjectDialog, ProjectFormDialog } from '../home/ProjectDialogs'
import { ProjectTile, SectionHead, Tabs } from '../parts'
import { CertsSection } from './CertsSection'
import { ConfigsSection } from './ConfigsSection'
import { EnvSection } from './EnvSection'
import { NotesSection } from './NotesSection'

/** Item count per tab; per-environment sections count the open environment. */
const useSectionCounts = (project: VaultProject, env: Tag | null): Partial<Record<VaultSection, number>> => {
  const id = project.projectId
  const envId = env?.tagId ?? null
  const canViewKeys = useHasPermissions('vault:keys:view')
  const secrets = useEnvSecrets(id, canViewKeys ? envId : null).data
  const configs = useConfigs(id).data
  const notes = useNotes(id).data
  const certs = useCertificates(id).data
  return {
    env: secrets?.length,
    configs: configs?.filter((c) => c.tagId === envId).length,
    notes: notes?.length,
    certs: certs?.filter((c) => c.status === 'Active').length,
  }
}

/** What every section gets. */
export interface SectionProps {
  project: VaultProject
  /** The open environment; null for a project with none the user can see. */
  env: Tag | null
  /** Draws the section's title, hint and buttons. */
  header: (actions?: ReactNode) => ReactNode
}

const SECTION_VIEW: Record<VaultSection, (p: SectionProps) => ReactNode> = {
  env: (p) => <EnvSection {...p} />,
  configs: (p) => <ConfigsSection {...p} />,
  notes: (p) => <NotesSection {...p} />,
  certs: (p) => <CertsSection {...p} />,
}

export const ProjectPage = ({
  project,
  projects,
  section,
}: {
  project: VaultProject
  projects: readonly VaultProject[]
  section: VaultSection
}) => {
  const navigate = useNavigate()
  const envs = useProjectEnvironments(project)
  const { selectedTag } = useSelectedTag()
  // the environment is the top bar's tag; under "All tags", production or the project's last one
  const env = selectedTag
    ? (envs?.find((t) => t.tagId === selectedTag.tagId) ?? null)
    : (envs?.find((t) => /^prod/i.test(t.tagName)) ?? envs?.[envs.length - 1] ?? null)
  const counts = useSectionCounts(project, env)
  const canEdit = useHasPermissions('vault:project:view', 'vault:project:edit')
  const canDelete = useHasPermissions('vault:project:view', 'vault:project:delete')
  const [dialog, setDialog] = useState<'edit' | 'delete' | null>(null)
  const info = SECTIONS[section]
  const perEnv = isPerEnvironment(section)

  return (
    <div className="flex flex-col gap-5">
      <PageToolbar
        crumbs={[]}
        back={ROUTES.vault}
        actions={
          <>
            {canEdit && (
              <LoadingButton size="sm" variant="secondary" icon={<Pencil size={14} />} onClick={() => setDialog('edit')}>
                Edit project
              </LoadingButton>
            )}
            {canDelete && (
              <LoadingButton
                size="sm"
                variant="ghost"
                className="text-danger"
                icon={<Trash2 size={14} />}
                onClick={() => setDialog('delete')}
              >
                Delete
              </LoadingButton>
            )}
          </>
        }
      />

      <section className="flex flex-wrap items-center gap-4">
        <ProjectTile name={project.projectName} size="lg" />
        <div className="flex min-w-0 flex-[1_1_20rem] flex-col gap-1.5">
          <h1 className="font-mono text-2xl font-semibold tracking-tight text-text">{project.projectName}</h1>
          <span className="text-sm text-text-muted">{project.description || 'No description yet'}</span>
        </div>
      </section>

      <Tabs
        label="Project sections"
        current={section}
        items={VAULT_SECTIONS.map((s) => ({
          key: s,
          label: SECTIONS[s].label,
          icon: SECTIONS[s].icon,
          count: counts[s],
          to: vaultPath(project.projectId, s),
        }))}
      />

      <div className="flex min-w-0 flex-col gap-3.5">
        {!envs ? (
          <SkeletonText lines={6} />
        ) : (
          <>
            {perEnv && !env ? (
              <>
                <SectionHead title={info.label} hint={info.hint} />
                <p className="rounded-xl border border-border bg-surface-raised px-4 py-7 text-sm text-text-muted">
                  {selectedTag
                    ? `${project.projectName} doesn't use ${selectedTag.tagName}. Pick another tag in the top bar${canEdit ? ', or add it with Edit project' : ''}.`
                    : `This project has no environment you can see.${canEdit ? ' Pick its environments with Edit project.' : ''}`}
                </p>
              </>
            ) : (
              SECTION_VIEW[section]({
                project,
                env,
                header: (actions) => (
                  <SectionHead title={info.label} env={perEnv ? env?.tagName : undefined} hint={info.hint} actions={actions} />
                ),
              })
            )}
            <p className="order-9 flex items-center gap-2 text-xs text-text-muted">
              <Lock size={13} aria-hidden="true" />
              {info.footnote.replace('{project}', project.projectName)}
            </p>
          </>
        )}
      </div>

      <ProjectFormDialog open={dialog === 'edit'} project={project} projects={projects} onClose={() => setDialog(null)} />
      <DeleteProjectDialog
        project={dialog === 'delete' ? project : null}
        onClose={() => setDialog(null)}
        onDeleted={() => navigate(ROUTES.vault)}
      />
    </div>
  )
}
