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
 * Placeholder for the organization edit form while it loads, in the same layout: Organization and
 * Billing stacked on the left, Plan limits on the right, Profile full width, then the footer.
 */

import type { ReactNode } from 'react'
import { Skeleton, SkeletonGroup } from '@/components/loading/Skeleton'
import { cn } from '@/utils/cn'

const Card = ({
  title,
  hint = true,
  className,
  children,
}: {
  title: number
  hint?: boolean
  className?: string
  children: ReactNode
}) => (
  <div className={cn('flex flex-col gap-4 rounded-xl border border-border bg-surface-raised p-5', className)}>
    <div className="flex flex-col gap-2">
      <Skeleton width={title} height={14} />
      {hint && <Skeleton width="45%" height={10} />}
    </div>
    {children}
  </div>
)

/** A label over an input (or a taller textarea). */
const Field = ({ label = 80, height = 38, className }: { label?: number; height?: number; className?: string }) => (
  <div className={cn('flex flex-col gap-2', className)}>
    <Skeleton width={label} height={10} />
    <Skeleton height={height} radius={8} />
  </div>
)

const Group = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-col gap-3">
    <Skeleton width={70} height={9} />
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{children}</div>
  </div>
)

export const OrganizationFormSkeleton = () => (
  <SkeletonGroup label="Loading organization" className="flex flex-col gap-4">
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <div className="flex flex-col gap-4">
        <Card title={100}>
          <Field label={50} />
          <Skeleton width={260} height={10} />
        </Card>
        <Card title={60} className="flex-1">
          <Skeleton width="55%" height={10} />
          <Skeleton width={90} height={30} radius={8} />
        </Card>
      </div>
      <Card title={80} hint={false}>
        <div className="grid grid-cols-2 gap-3">
          {[60, 60, 80, 100, 110, 90, 60, 90].map((w, i) => (
            <Field key={i} label={w} />
          ))}
        </div>
      </Card>
    </div>
    <Card title={60}>
      <Group>
        <Field label={80} />
        <Field label={60} />
        <Field label={80} height={72} className="sm:col-span-2" />
        <Field label={60} />
        <Field label={90} />
      </Group>
      <Group>
        <Field label={100} />
        <Field label={140} />
        <Field label={90} />
        <Field label={150} />
      </Group>
      <Group>
        <Field label={60} />
        <Field label={70} />
      </Group>
    </Card>
    <div className="flex items-center justify-between rounded-xl border border-border bg-surface-raised px-5 py-4">
      <Skeleton width={110} height={10} />
      <Skeleton width={120} height={36} radius={8} />
    </div>
  </SkeletonGroup>
)
