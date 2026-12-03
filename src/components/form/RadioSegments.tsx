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
 * A radio group drawn as joined, bordered segments; the chosen one is filled in its option's tone.
 * Keyboard works like native radios: one tab stop, arrow keys move and select.
 */

import { type KeyboardEvent, useRef } from 'react'
import { cn } from '@/utils/cn'

/** Fill of a chosen segment. */
export type RadioSegmentTone = 'neutral' | 'signal' | 'accent' | 'warning' | 'danger'

const CHECKED: Record<RadioSegmentTone, string> = {
  neutral: 'bg-text-muted text-surface',
  signal: 'bg-signal text-surface',
  accent: 'bg-accent-secondary text-surface',
  warning: 'bg-warning text-surface',
  danger: 'bg-danger text-surface',
}

/** Props for RadioSegments. */
interface RadioSegmentsProps<T extends string> {
  /** Accessible name of the group. */
  label: string
  value: T
  options: ReadonlyArray<{ value: T; label: string; tone?: RadioSegmentTone }>
  onChange: (value: T) => void
  disabled?: boolean
  className?: string
}

export const RadioSegments = <T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  className,
}: RadioSegmentsProps<T>) => {
  const refs = useRef<Array<HTMLButtonElement | null>>([])
  const current = Math.max(
    0,
    options.findIndex((o) => o.value === value),
  )

  const onKeyDown = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
    if (!step) return
    e.preventDefault()
    const next = (current + step + options.length) % options.length
    onChange(options[next].value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      onKeyDown={onKeyDown}
      className={cn(
        'inline-flex w-fit overflow-hidden rounded-md border border-border-strong bg-surface',
        disabled && 'opacity-50',
        className,
      )}
    >
      {options.map((o, i) => {
        const checked = o.value === value
        return (
          <button
            key={o.value}
            ref={(el) => {
              refs.current[i] = el
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            tabIndex={i === current ? 0 : -1}
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={cn(
              'h-7 px-2.5 text-xs font-semibold whitespace-nowrap transition-colors focus-visible:relative focus-visible:z-10',
              i > 0 && 'border-l border-border-strong',
              checked ? CHECKED[o.tone ?? 'signal'] : 'text-text hover:bg-ink',
            )}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
