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
 * Sorts the forgot-password API's failures. Every one of them is a 400 without an error code,
 * so they are told apart by the API's message text (`users::service::send_password_reset_otp`
 * and `forgot_password_reset`).
 */

import { errorStatus } from '@/utils/apiError'

/**
 * - 'in-progress': a code was already sent to this email and hasn't expired, so no new one was sent.
 * - 'code-rejected': the code was wrong. The API cancels the request, so a new code is needed.
 * - 'code-expired': no request is open for this email (it expired, or was used or cancelled).
 * - 'other': anything else (unknown email, CAPTCHA, password policy, network). Show its message.
 */
export type PasswordResetFailure = 'in-progress' | 'code-rejected' | 'code-expired' | 'other'

export const passwordResetFailure = (error: unknown): PasswordResetFailure => {
  if (errorStatus(error) !== 400 || !(error instanceof Error)) return 'other'
  const message = error.message.toLowerCase()
  if (message.includes('already in progress')) return 'in-progress'
  if (message.includes('invalid otp')) return 'code-rejected'
  if (message.includes('no ongoing password reset')) return 'code-expired'
  return 'other'
}
