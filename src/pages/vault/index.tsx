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
 * Vault projects (/vault, /vault/:projectId/:section): the home lists the projects; a project opens
 * on its variables, with config files, notes and certificates beside them. /vault/:projectId and the
 * old /vault/:projectId/conf go to the right section; the old project files and SSH keys sections go
 * to the org-wide Files and SSH keys pages.
 */

import type { ReactNode } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { PageHeader } from '@/components/PageHeader'
import { SkeletonText } from '@/components/loading/Skeleton'
import { ROUTES, vaultPath } from '@/constants/routes'
import { useVaultProjects } from '@/hooks/useVault'
import { isSection } from '@/types/vault'
import { errorStatus } from '@/utils/apiError'
import { VaultHome } from './home/VaultHome'
import { ProjectPage } from './project/ProjectPage'

const Message = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-6">
    <PageHeader title="Vault" />
    {children}
  </div>
)

export const VaultPage = () => {
  const params = useParams<{ projectId?: string; section?: string }>()
  const { search } = useLocation()
  const { data: projects, isLoading, error } = useVaultProjects()

  const projectId = params.projectId !== undefined && /^\d+$/.test(params.projectId) ? Number(params.projectId) : null
  const project = projects?.find((p) => p.projectId === projectId) ?? null
  const oldConf = params.section === 'conf'
  // files and SSH keys moved out of projects to org-wide pages
  const movedTo = params.section === 'files' ? ROUTES.vaultFiles : params.section === 'ssh' ? ROUTES.vaultSsh : null
  const section = isSection(params.section) ? params.section : null
  const badPath =
    (params.projectId !== undefined && (projectId === null || (!!projects && !project))) ||
    (params.section !== undefined && !section && !oldConf && !movedTo)

  let content: ReactNode
  if (isLoading)
    content = (
      <Message>
        <SkeletonText lines={8} />
      </Message>
    )
  else if (error)
    content = (
      <Message>
        <p className="text-sm text-text-muted">
          {errorStatus(error) === 403
            ? 'You need the “View vault projects” permission (vault:project:view) to open the Vault.'
            : `Couldn't load the Vault: ${error.message}`}
        </p>
      </Message>
    )
  else if (badPath)
    content = (
      <Message>
        <div className="rounded-xl border border-border bg-surface-raised p-10 text-center">
          <p className="text-sm text-text">This project doesn't exist. It may have been deleted or renamed.</p>
          <Link to={vaultPath()} className="mt-2 inline-block text-sm text-signal hover:text-signal-strong">
            Go to Vault
          </Link>
        </div>
      </Message>
    )
  else if (movedTo) content = <Navigate to={movedTo} replace />
  // a project opens on its variables; the old "conf" folder is now "Config files"
  else if (project && !section)
    content = <Navigate to={`${vaultPath(project.projectId, oldConf ? 'configs' : 'env')}${search}`} replace />
  else if (project && section)
    content = <ProjectPage key={project.projectId} project={project} projects={projects ?? []} section={section} />
  else content = <VaultHome projects={projects ?? []} />

  return <div className="min-w-0">{content}</div>
}
