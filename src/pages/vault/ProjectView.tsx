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
/** Inside a vault project: its path and one tab per folder (Env, Conf, Notes). */

import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { vaultPath } from '@/constants/routes'
import { SECTION_ORDER, SECTIONS } from '@/constants/vault'
import { useSectionCounts } from '@/hooks/useVault'
import { FolderHeader, FolderPage } from '@/pages/vault/ExplorerParts'
import { SectionToolbarSlot } from '@/store/vaultToolbarSlot'
import type { VaultProject, VaultSection } from '@/types/vault'
import { cn } from '@/utils/cn'
import { plural } from '@/utils/format'

const ROOT_CRUMB = { label: 'Vault', to: vaultPath() }

/**
 * Inside a project: its path (Vault › project) and one tab per folder (Env, Conf, Notes),
 * with the open folder below. Each tab has its own URL (`/vault/<id>/env` …), so links, back and
 * forward keep working.
 */
export const ProjectView = ({
  project,
  section,
  children,
}: {
  project: VaultProject
  section: VaultSection
  /** The open folder's view. */
  children: ReactNode
}) => {
  const counts = useSectionCounts(project.projectId)
  // the open folder's buttons (New key, Import .env …) render here, at the right end of the tabs
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null)

  // just the path above the tabs; renaming and deleting a project happen in the Vault's project list
  return (
    <FolderPage header={<FolderHeader path={[ROOT_CRUMB]} title={project.projectName} pathOnly />}>
      {/*
        The grey baseline is an inset shadow, not a border, so the active tab's underline can sit on
        it without sticking out. On narrow screens the buttons wrap above the tabs, and the tabs scroll
        sideways.
      */}
      <div className="-mt-2 flex flex-wrap-reverse items-end justify-between gap-x-4 gap-y-2 shadow-[inset_0_-1px_0_var(--color-border)]">
        <nav aria-label={`${project.projectName} folders`} className="flex min-w-0 gap-1 overflow-x-auto overflow-y-hidden">
          {SECTION_ORDER.map((s) => {
            const { label, icon: Icon, purpose } = SECTIONS[s]
            const active = s === section
            return (
              <Link
                key={s}
                to={vaultPath(project.projectId, s)}
                aria-current={active ? 'page' : undefined}
                aria-label={counts[s] === undefined ? label : `${label}, ${plural(counts[s]!, SECTIONS[s].noun)}`}
                title={purpose}
                className={cn(
                  'flex shrink-0 items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors',
                  active
                    ? 'border-signal text-text'
                    : 'border-transparent text-text-muted hover:border-border-strong hover:text-text',
                )}
              >
                <Icon size={15} className={active ? 'text-signal' : undefined} aria-hidden="true" />
                {label}
                <span className="rounded-full bg-ink px-1.5 py-0.5 text-[0.6875rem] text-text-muted">{counts[s] ?? '…'}</span>
              </Link>
            )
          })}
        </nav>
        <div ref={setToolbarSlot} className="ml-auto pb-1.5 empty:hidden" />
      </div>
      <SectionToolbarSlot.Provider value={toolbarSlot}>{children}</SectionToolbarSlot.Provider>
    </FolderPage>
  )
}
