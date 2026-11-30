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
/** Inline "is this username free?" line under a username field, fed by useUsernameAvailability. */

import type { UsernameAvailability } from '@/hooks/useAccount'
import { cn } from '@/utils/cn'

const AVAILABILITY_TEXT: Record<Exclude<UsernameAvailability, 'idle'>, { text: string; className: string }> = {
  checking: { text: 'Checking availability…', className: 'text-text-muted' },
  available: { text: 'This username is available.', className: 'text-signal' },
  taken: { text: 'This username is already taken.', className: 'text-danger' },
  error: { text: "Couldn't check availability. You can still try to save.", className: 'text-warning' },
}

/** Props for UsernameAvailabilityStatus. */
interface UsernameAvailabilityStatusProps {
  /** Referenced by the input's aria-describedby. */
  id: string
  availability: UsernameAvailability
  /** Hides the line while the field shows a validation error. */
  hidden?: boolean
}

/** Keeps its height when empty so the dialog doesn't jump, and announces changes politely. */
export const UsernameAvailabilityStatus = ({ id, availability, hidden }: UsernameAvailabilityStatusProps) => {
  const status = availability === 'idle' || hidden ? null : AVAILABILITY_TEXT[availability]
  return (
    <p id={id} className={cn('-mt-2 min-h-5 text-sm', status?.className)} aria-live="polite">
      {status?.text}
    </p>
  )
}
