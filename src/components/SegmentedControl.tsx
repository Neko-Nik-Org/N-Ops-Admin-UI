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

/** A row of mutually exclusive buttons (pressed state), e.g. "All / N-Ops defaults / Custom". */

import { cn } from '@/utils/cn'

/** Props for SegmentedControl. */
interface SegmentedControlProps<T extends string> {
  /** Accessible name of the group. */
  label: string
  value: T
  /** An option with `disabled` can't be picked; `title` says why. */
  options: ReadonlyArray<{ value: T; label: string; disabled?: boolean; title?: string }>
  onChange: (value: T) => void
  className?: string
}

export const SegmentedControl = <T extends string>({ label, value, options, onChange, className }: SegmentedControlProps<T>) => (
  <div
    role="group"
    aria-label={label}
    className={cn('flex w-fit gap-0.5 rounded-lg border border-border bg-ink p-0.5', className)}
  >
    {options.map((o) => (
      <button
        key={o.value}
        type="button"
        aria-pressed={value === o.value}
        disabled={o.disabled}
        title={o.title}
        onClick={() => onChange(o.value)}
        className={cn(
          'h-7 rounded-md px-3 text-xs font-semibold whitespace-nowrap transition-colors disabled:cursor-not-allowed disabled:opacity-40',
          value === o.value ? 'bg-surface-raised text-text shadow-sm' : 'text-text-muted enabled:hover:text-text',
        )}
      >
        {o.label}
      </button>
    ))}
  </div>
)
