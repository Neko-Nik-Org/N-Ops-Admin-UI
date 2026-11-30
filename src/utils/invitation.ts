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

/** Invitation helpers. */

import type { Invitation } from '@/types/invitation'
import type { InviteLink } from '@/types/invite'
import { parseIso } from '@/utils/format'

/** Expired invitations linger until the API's cleanup job removes them. */
export const isExpired = (invitation: Invitation, now: number) => (parseIso(invitation.expiresAt)?.getTime() ?? 0) <= now

/**
 * Reads the `code` query parameter of an invitation link. The API doesn't URL-encode it, so a `+` in
 * the base64 arrives as a space, which is put back. Null when it isn't a readable invitation.
 */
export const parseInviteCode = (code: string | null | undefined): InviteLink | null => {
  if (!code) return null
  try {
    const raw: unknown = JSON.parse(fromBase64(code.trim().replace(/ /g, '+')))
    if (!raw || typeof raw !== 'object') return null
    const r = raw as Record<string, unknown>
    const link: InviteLink = {
      email: text(r.email),
      invitationCode: text(r.invitation_code),
      invitedBy: text(r.invited_by),
      organizationName: text(r.org_name),
    }
    return link.invitationCode && link.email ? link : null
  } catch {
    return null
  }
}

/** Decodes base64 (standard or URL-safe, padding optional) to a UTF-8 string. */
const fromBase64 = (value: string): string => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
  const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')
