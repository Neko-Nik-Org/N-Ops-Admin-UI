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
/** Sign-in actions that drive a single form: two-factor setup, resending a code, password reset. */

import {
  requestPasswordReset,
  resetPasswordWithCode,
  resendOtp,
  checkTotpCode,
  createTotpEntry,
  setEmailTwoFactor,
  setTotpTwoFactor,
} from '@/api/auth'
import { useAsyncAction } from '@/hooks/useAsyncAction'

/** Turns on email codes as a second factor. */
export const useEnableEmailTwoFactor = () => useAsyncAction(() => setEmailTwoFactor(true), { successMs: 600 })

/** Creates an authenticator-app entry and returns its key. */
export const useStartTotp = () => useAsyncAction(() => createTotpEntry('Authenticator app'), { successMs: 300 })

/** Confirms one code from the authenticator app, then turns the app on as a second factor. */
export const useConfirmTotp = () =>
  useAsyncAction(
    async (entryId: number, value: string) => {
      await checkTotpCode(entryId, value)
      await setTotpTwoFactor(true)
    },
    { successMs: 600 },
  )

/** Sends a new sign-in code during two-factor sign-in. */
export const useResendOtp = () => resendOtp

/** Emails a password reset code. */
export const useRequestPasswordReset = () => useAsyncAction(requestPasswordReset)

/** Sets a new password with the emailed reset code. */
export const useResetPasswordWithCode = () => useAsyncAction(resetPasswordWithCode, { successMs: 800 })
