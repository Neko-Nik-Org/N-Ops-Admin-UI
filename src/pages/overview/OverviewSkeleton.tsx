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

/** The Overview page's loading skeleton, laid out like the page itself. */

import { NLoader } from '@/components/loading/NLoader'
import { ListSkeleton, Skeleton, SkeletonGroup, TableSkeleton } from '@/components/loading/Skeleton'

/** Matches a summary tile: label, big number, one line of detail. */
function StatTileSkeleton() {
  return (
    <div className="n-sk-card">
      <div className="n-sk-row">
        <Skeleton width={16} height={16} radius={4} />
        <Skeleton width="45%" height={12} />
      </div>
      <Skeleton width="38%" height={32} radius={8} />
      <Skeleton width="70%" height={11} />
    </div>
  )
}

/** Matches a chart panel. A faint N runs in the middle so it reads as "loading", not "empty". */
function ChartSkeleton({ height = 160, title = true }: { height?: number; title?: boolean }) {
  const bars = [38, 52, 44, 60, 72, 58, 66, 80, 62, 70, 54, 64]
  return (
    <div className="n-sk-card">
      {title && (
        <span className="n-sk-stack" style={{ gap: 6 }}>
          <Skeleton width={120} height={16} />
          <Skeleton width={180} height={10} />
        </span>
      )}
      <div className="n-sk-chart" style={{ height }}>
        <div className="n-sk-chart__bars" style={{ opacity: 0.55 }}>
          {bars.map((h, i) => (
            <Skeleton key={i} height={`${h}%`} width="auto" radius={0} />
          ))}
        </div>
        <NLoader size={44} variant="trace" decorative />
      </div>
    </div>
  )
}

/** The whole Overview page while its first data loads: 4 tiles, fleet + approvals, then chart, runs and audit. */
export function OverviewSkeleton() {
  return (
    <SkeletonGroup label="Loading overview" className="n-sk-dash">
      <div className="n-sk-grid-4">
        <StatTileSkeleton />
        <StatTileSkeleton />
        <StatTileSkeleton />
        <StatTileSkeleton />
      </div>
      <div className="n-sk-grid-3">
        <div className="n-sk-span-2" style={{ minWidth: 0 }}>
          <TableSkeleton rows={6} columns={5} />
        </div>
        <ListSkeleton rows={3} avatar={false} />
      </div>
      <div className="n-sk-grid-3">
        <ChartSkeleton />
        <ListSkeleton rows={5} avatar={false} />
        <ListSkeleton rows={5} />
      </div>
    </SkeletonGroup>
  )
}
