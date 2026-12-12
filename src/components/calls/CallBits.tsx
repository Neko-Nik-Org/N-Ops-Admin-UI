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

/** Small pieces every call screen uses: avatars, the call clock, quality and level bars, video tiles. */

import { User } from 'lucide-react'
import type { ReactNode } from 'react'
import { TILE_CLASSES, TONE_CLASSES } from '@/constants/calls'
import type { CallParticipant, CallTone } from '@/types/call'
import { initialsOf } from '@/utils/calls'
import { cn } from '@/utils/cn'

/** A round avatar with initials; `speaking` adds the mint ring. */
export const CallAvatar = ({
  name,
  tone,
  size = 40,
  speaking,
  className,
}: {
  name: string
  tone: CallTone
  size?: number
  speaking?: boolean
  className?: string
}) => (
  <span
    aria-hidden="true"
    style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
    className={cn(
      'flex shrink-0 items-center justify-center rounded-full font-semibold',
      TONE_CLASSES[tone],
      speaking && 'ring-2 ring-signal ring-offset-2 ring-offset-transparent',
      className,
    )}
  >
    {initialsOf(name)}
  </span>
)

const LEVELS = { good: 3, fair: 2, poor: 1 } as const
const LABELS = { good: 'Connection good', fair: 'Connection fair', poor: 'Connection poor' } as const

/** Three signal bars from the stream score: 8–10 three, 4–7 two, 0–3 one. */
export const QualityBars = ({ network, className }: { network: CallParticipant['network']; className?: string }) => (
  <span
    role="img"
    aria-label={LABELS[network]}
    title={LABELS[network]}
    className={cn('inline-flex h-3 items-end gap-0.5', className)}
  >
    {[1, 2, 3].map((n) => (
      <span
        key={n}
        style={{ height: `${n * 33}%` }}
        className={cn(
          'w-[3px] rounded-sm',
          n <= LEVELS[network] ? (network === 'poor' ? 'bg-warning' : 'bg-signal') : 'bg-text/20',
        )}
      />
    ))}
  </span>
)

/** Bouncing bars: someone is talking (the server's audio level, so "who", not a smooth meter). */
export const TalkingBars = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn('inline-flex h-2.5 items-end gap-[2px]', className)}>
    {[0, 0.15, 0.3].map((d) => (
      <span key={d} className="call-bar h-full w-[3px] rounded-sm bg-signal" style={{ animationDelay: `${d}s` }} />
    ))}
  </span>
)

/** A video tile: the camera placeholder in the person's colour, or their avatar when the camera is off. */
export const VideoTile = ({
  name,
  tone,
  camera,
  speaking,
  label,
  corner,
  className,
  big,
  flush,
}: {
  name: string
  tone: CallTone
  camera: boolean
  speaking?: boolean
  label?: ReactNode
  /** Top-right note, e.g. "video paused". */
  corner?: string
  className?: string
  big?: boolean
  /** Edge to edge: no rounded corners, filling its parent (the full-screen stage, the floating window). */
  flush?: boolean
}) => (
  <div
    className={cn(
      'relative flex justify-center overflow-hidden',
      flush ? 'h-full w-full items-center' : 'items-end rounded-2xl',
      camera ? TILE_CLASSES[tone] : 'bg-surface-raised',
      speaking && 'ring-2 ring-signal/80 ring-inset',
      className,
    )}
  >
    {camera ? (
      <User
        aria-hidden="true"
        strokeWidth={0}
        fill="currentColor"
        className={flush ? 'size-[40%] max-h-[28rem] -translate-y-[12%]' : big ? 'size-[70%] max-h-[26rem]' : 'size-[78%]'}
      />
    ) : (
      <span className="absolute inset-0 flex items-center justify-center">
        <CallAvatar name={name} tone={tone} size={big ? 96 : 44} />
      </span>
    )}
    {corner && (
      <span className="absolute top-2 right-2 rounded-md bg-black/40 px-1.5 py-0.5 text-[10px] text-text-muted backdrop-blur-sm">
        {corner}
      </span>
    )}
    {label && (
      <span className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 truncate rounded-md bg-black/40 px-2 py-0.5 text-xs font-medium text-text backdrop-blur-sm">
        {label}
      </span>
    )}
  </div>
)
