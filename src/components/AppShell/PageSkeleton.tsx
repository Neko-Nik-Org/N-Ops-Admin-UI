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

import { Skeleton, SkeletonGroup, TableSkeleton } from '@/components/loading/Skeleton'

/**
 * Any app page while its code downloads (lazy route): the toolbar row (path left, buttons right),
 * then a table card. Shown inside the app shell, so the sidebar and top bar stay put.
 */
export function PageSkeleton() {
  return (
    <SkeletonGroup label="Loading page" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <Skeleton width={180} height={14} />
        <span className="flex gap-2">
          <Skeleton width={84} height={30} radius={8} />
          <Skeleton width={64} height={30} radius={8} />
        </span>
      </div>
      <TableSkeleton rows={8} columns={5} />
    </SkeletonGroup>
  )
}
