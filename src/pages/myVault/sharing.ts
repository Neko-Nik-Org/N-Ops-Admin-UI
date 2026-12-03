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

/** My vault sharing helpers: summaries, expiry labels, initials and link passwords. */

import type { LinkExpiry, Sharing } from '@/types/myVault'

/** How a link's expiry reads. */
export const EXPIRY_LABEL: Record<LinkExpiry, string> = {
  never: 'No expiry',
  '1d': 'Expires in 1 day',
  '7d': 'Expires in 7 days',
  '30d': 'Expires in 30 days',
}

/** Up to two initials of a name, for an avatar. */
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

/** Who an item is shared with, short: people, the link, or private. */
export const shareSummary = (s: Sharing) => {
  const n = s.people.length
  const link = s.link?.on ? s.link : null
  return {
    people: n ? (n === 1 ? s.people[0]!.name.split(' ')[0]! : `${n} people`) : '',
    link: link ? (link.passwordOn ? 'Link · password' : 'Link') : '',
    private: !n && !link,
  }
}

const WORDS =
  'amber birch cedar coral delta ember fern glacier harbor ivory lagoon maple meadow ocean pebble quiet river saffron tidal willow'.split(
    ' ',
  )

/** A password for a link that's easy to read out, like "tidal-amber-42". */
export const suggestLinkPassword = () => {
  const pick = () => WORDS[Math.floor(Math.random() * WORDS.length)]
  return `${pick()}-${pick()}-${10 + Math.floor(Math.random() * 89)}`
}
