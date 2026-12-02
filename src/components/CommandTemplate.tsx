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

/** A command template in mono type, with each `{placeholder}` drawn as a chip. */

import { parseTemplate } from '@/utils/commandTemplate'
import { cn } from '@/utils/cn'

export const CommandTemplate = ({
  template,
  size = 'sm',
  muted,
  className,
}: {
  template: string
  size?: 'sm' | 'lg'
  /** Dim the fixed words (e.g. a command a policy doesn't allow). */
  muted?: boolean
  className?: string
}) => (
  <span
    className={cn(
      'flex flex-wrap items-center gap-1.5 font-mono font-medium',
      size === 'lg' ? 'text-base' : 'text-[13px]',
      muted ? 'text-text-muted' : 'text-text',
      className,
    )}
  >
    {parseTemplate(template).map((p, i) =>
      p.placeholder ? (
        <span key={i} className="rounded border border-signal/30 bg-signal/10 px-1.5 py-px text-signal">
          {p.word}
        </span>
      ) : (
        <span key={i}>{p.word}</span>
      ),
    )}
  </span>
)
