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

/** API errors: the error every apiClient call rejects with, helpers to read it, and the app's own error classes. */

/**
 * Rejection value of every apiClient call: a plain Error carrying the API's message,
 * plus the HTTP status (undefined for network errors) so callers can branch on 409, 410, etc.,
 * and the API's error code when it sent one (e.g. "E221").
 */
export class ApiError extends Error {
  readonly status?: number
  readonly code?: string

  constructor(message: string, status?: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/**
 * Splits "E221: Insufficient permissions" into its code and text, and words it for people:
 * "You don't have permission to do this. (E221)". Messages without a code come back unchanged.
 */
export const parseApiMessage = (raw: string, code?: unknown): { message: string; code?: string } => {
  const match = /^(E\d{3}):\s*(.*)$/s.exec(raw.trim())
  const found = match?.[1] ?? (typeof code === 'string' && ERROR_CODE.test(code) ? code : undefined)
  const text = match ? match[2]! : raw.trim()
  if (!found) return { message: text }
  return { message: `${FRIENDLY[found] ?? text} (${found})`, code: found }
}

/** HTTP status of a rejected apiClient call, or undefined if it isn't one. */
export const errorStatus = (error: unknown): number | undefined => (error instanceof ApiError ? error.status : undefined)

/** The API's error code of a rejected apiClient call (e.g. "E221"), if it sent one. */
export const errorCode = (error: unknown): string | undefined => (error instanceof ApiError ? error.code : undefined)

/** Why getProfile refused to return a profile. */
export class InactiveAccountError extends Error {
  readonly reason: 'user' | 'organization'

  constructor(reason: 'user' | 'organization') {
    super(
      reason === 'user'
        ? 'Your account has been deactivated. Contact an admin to reactivate it.'
        : 'Your organization has been deactivated. Contact N-Ops support.',
    )
    this.name = 'InactiveAccountError'
    this.reason = reason
  }
}

/** Thrown when the API refuses the admin key (401), so the page can ask for it again. */
export class InvalidAdminKeyError extends Error {
  constructor() {
    super("That admin key isn't right.")
    this.name = 'InvalidAdminKeyError'
  }
}

/** A real error code: "E" and three digits. */
const ERROR_CODE = /^E\d{3}$/

/** Clearer words for codes whose server message is terse. */
const FRIENDLY: Record<string, string> = {
  E000: 'Something went wrong on the server.',
  E221: "You don't have permission to do this.",
  E222: "You don't have access to this tag.",
}
