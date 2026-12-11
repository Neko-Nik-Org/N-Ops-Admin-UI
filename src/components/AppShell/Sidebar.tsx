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

/** Main navigation sidebar with the section links. */

import { useJoinableCount } from '@/hooks/useCalls'
import { X } from 'lucide-react'
import { useAtomValue } from 'jotai'
import { sidebarCollapsedAtom } from '@/store/sidebar'
import { NLogo } from '@/components/NLogo'
import { NavItem } from '@/components/AppShell/NavItem'
import { APP_NAV, ROUTES } from '@/constants/routes'
import { useOverview } from '@/hooks/useOverview'
import { cn } from '@/utils/cn'

interface SidebarProps {
  /** Renders as a fixed overlay drawer (mobile nav) instead of the permanent desktop rail. */
  variant?: 'desktop' | 'mobile'
  /** Called after a link is clicked, so the mobile drawer can close itself. */
  onNavigate?: () => void
  /** Mobile drawer only: shows a close button in the header. */
  onClose?: () => void
}

/**
 * Section links.
 * Used as a fixed rail on desktop (collapsible to icons, remembered per browser) and inside the
 * slide-over drawer on mobile (always expanded).
 */
export const Sidebar = ({ variant = 'desktop', onNavigate, onClose }: SidebarProps) => {
  const collapsedPref = useAtomValue(sidebarCollapsedAtom)
  const collapsed = variant === 'desktop' && collapsedPref
  // Shares the Overview page's cached query — no extra request, just the counts once they land.
  const { data: overview } = useOverview()
  const joinable = useJoinableCount()
  /** Live counts shown next to some links: a number is a muted count, a string an accented badge. */
  const badges: Partial<Record<string, number | string>> = {
    [ROUTES.servers]: overview?.serversTotal,
    [ROUTES.calls]: joinable ? String(joinable) : undefined,
    [ROUTES.approvals]: overview?.pendingApprovalsCount ? String(overview.pendingApprovalsCount) : undefined,
  }

  return (
    <aside
      aria-label="Main navigation"
      className={cn(
        // only the width animates; padding stays the same so nothing inside shifts sideways
        'shrink-0 flex-col gap-6 overflow-hidden bg-surface px-2 py-4 transition-[width] duration-200 ease-out',
        collapsed ? 'w-16' : 'w-60',
        // Desktop: pinned under the h-16 top bar; only the <nav> scrolls
        variant === 'desktop' ? 'sticky top-16 hidden h-[calc(100vh-4rem)] border-r border-border lg:flex' : 'flex h-full',
      )}
      // Close the mobile drawer once a link is followed
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) onNavigate?.()
      }}
    >
      {/* Mobile drawer only: on desktop the brand and the collapse toggle live in the top bar */}
      {variant === 'mobile' && (
        <div className="flex h-8 items-center gap-2.5 pl-[11px]">
          <NLogo size={26} className="shrink-0" />
          <span className="text-lg font-semibold whitespace-nowrap text-text">N-Ops</span>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close menu"
              className="ml-auto rounded-md p-1.5 text-text-muted hover:bg-surface-raised hover:text-text"
            >
              <X size={18} />
            </button>
          )}
        </div>
      )}

      <nav className="-mx-2 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2 [scrollbar-width:thin]">
        {APP_NAV.map(({ heading, items }) => (
          <div key={heading ?? 'main'} role={heading ? 'group' : undefined} aria-label={heading}>
            {heading && (
              // stays the same height on the rail (the text fades into a short rule) so icons don't jump
              <div className="relative mb-1 flex h-6 items-center pl-[15px]">
                <span
                  aria-hidden="true"
                  className={cn(
                    'text-[11px] font-semibold tracking-wider whitespace-nowrap text-text-muted uppercase transition-opacity duration-200',
                    collapsed && 'opacity-0',
                  )}
                >
                  {heading}
                </span>
                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute left-[15px] h-px w-[18px] bg-border transition-opacity duration-200',
                    collapsed ? 'opacity-100' : 'opacity-0',
                  )}
                />
              </div>
            )}
            <ul className="flex flex-col gap-0.5">
              {items.map(({ path, title, icon, exclude }) => (
                <li key={path}>
                  <NavItem
                    to={path}
                    end={path === ROUTES.overview}
                    icon={icon}
                    label={title}
                    badge={badges[path]}
                    badgeTone={path === ROUTES.calls ? 'signal' : undefined}
                    collapsed={collapsed}
                    exclude={exclude}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
