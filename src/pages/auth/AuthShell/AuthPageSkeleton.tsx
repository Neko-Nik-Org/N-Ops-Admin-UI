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

import { Skeleton, SkeletonGroup } from '@/components/loading/Skeleton'

/** A sign-in page (login, 2FA, invite …) while its code downloads: a centred card with a title and fields. */
export function AuthPageSkeleton() {
  return (
    <SkeletonGroup label="Loading page" className="grid min-h-dvh place-items-center p-4">
      <div className="n-sk-card w-full max-w-sm">
        <span className="n-sk-row">
          <Skeleton width={36} height={36} radius={10} />
          <span className="n-sk-stack" style={{ gap: 6 }}>
            <Skeleton width="55%" height={16} />
            <Skeleton width="80%" height={10} />
          </span>
        </span>
        {[0, 1].map((i) => (
          <span key={i} className="n-sk-stack" style={{ gap: 6 }}>
            <Skeleton width={90} height={10} />
            <Skeleton height={38} radius={8} />
          </span>
        ))}
        <Skeleton height={40} radius={8} />
      </div>
    </SkeletonGroup>
  )
}
