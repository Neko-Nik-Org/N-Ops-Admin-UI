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
 * Auth API calls: sign-in, the session (verify, info, sign out, refresh), two-factor sign-in and
 * setup, and self-service password reset. Also converts the server's profile into the app's CurrentUser.
 */

import { apiClient } from '@/api/client'
import { toBase64 } from '@/utils/base64'
import type {
  LoginCredentials,
  LoginResponse,
  CurrentUser,
  RawSessionProfile,
  SessionInfo,
  LoginSuccessResponse,
  TwoFactorMethod,
  TotpEnrollment,
  RawUserProfile,
} from '@/types/auth'
import { errorStatus } from '@/utils/apiError'

/**
 * `POST /auth/login`. Sends the password base64-encoded and the Turnstile token as the
 * `cf-turnstile-token` header. Resolves to either a full session or a 2FA challenge.
 */
export const login = async (credentials: LoginCredentials, turnstileToken: string): Promise<LoginResponse> => {
  const { data } = await apiClient.post<LoginResponse>(
    '/auth/login',
    {
      user_name: credentials.userName,
      password: toBase64(credentials.password),
      remember_me: credentials.rememberMe,
    },
    {
      headers: {
        'cf-turnstile-token': turnstileToken,
      },
    },
  )
  return data
}

/**
 * `GET /auth/verify`: resolves with the signed-in user's profile when the stored session token
 * is still valid, rejects otherwise. Resolves null if an older API answers 204 with no body.
 */
export const verifySession = async (): Promise<CurrentUser | null> => {
  const { data } = await apiClient.get<{ data?: RawSessionProfile } | ''>('/auth/verify')
  return data && data.data ? toCurrentUser(data.data) : null
}

/** `DELETE /auth/logout`: ends the session on the server. */
export const logout = async (): Promise<void> => {
  await apiClient.delete('/auth/logout')
}

/**
 * `POST /auth/refresh` — rotates the session id and resets its 3h TTL.
 * Only sessions created with `remember_me: true` may refresh; the old id stops working immediately.
 */
export const refreshSession = async (): Promise<string> => {
  const { data } = await apiClient.post<{ message: string; session_id: string }>('/auth/refresh')
  return data.session_id
}

/** `GET /auth/session` response. */
interface RawSessionInfo {
  allow_refresh: boolean
  allow_device_logins: boolean
  allowed_linux_users: string[]
  permissions: string[]
  tags: number[]
  can_approve_approvals: boolean
  can_bypass_approvals: boolean
}

/**
 * `GET /auth/session` — what this session may do, as copied at sign-in (so a policy change shows only
 * after signing in again, unlike `/user/self/profile`, which is read fresh).
 */
export const getSessionInfo = async (): Promise<SessionInfo> => {
  const { data } = await apiClient.get<RawSessionInfo>('/auth/session')
  return {
    allowRefresh: data.allow_refresh === true,
    // only an explicit false forbids it, like the API's own default
    allowDeviceLogins: data.allow_device_logins !== false,
    allowedLinuxUsers: Array.isArray(data.allowed_linux_users) ? data.allowed_linux_users : [],
    permissions: Array.isArray(data.permissions) ? data.permissions : [],
    tags: Array.isArray(data.tags) ? data.tags : [],
    canApproveApprovals: data.can_approve_approvals === true,
    canBypassApprovals: data.can_bypass_approvals === true,
  }
}

/**
 * `/auth/verify-otp` and `/auth/resend-otp` don't exist on N-Ops-Main-API yet — its `auth::verify_otp`
 * and `auth::resend_otp` routes are commented out in main.rs. These paths and shapes are this app's
 * best guess at the contract, kept here as the integration point to adjust once the backend lands.
 */

/** Exchanges the temporary token from the login step plus a one-time code for a full session. */
export const verifyOtp = async (
  temporaryAuthToken: string,
  method: TwoFactorMethod,
  code: string,
): Promise<LoginSuccessResponse> => {
  const { data } = await apiClient.post<LoginSuccessResponse>('/auth/verify-otp', {
    temporary_auth_token: temporaryAuthToken,
    method,
    otp: code,
  })
  return data
}

/** Asks the API to send a new code for the chosen method. */
export const resendOtp = async (temporaryAuthToken: string, method: TwoFactorMethod): Promise<void> => {
  await apiClient.post('/auth/resend-otp', { temporary_auth_token: temporaryAuthToken, method })
}

/** Shown when a setup endpoint is missing on the server (404/405). */
export const SETUP_UNAVAILABLE =
  "Two-step setup isn't available on the server yet. Ask your admin, or sign out and try again later."

/** Re-throws `error`, swapping a missing-endpoint error for SETUP_UNAVAILABLE. */
const explain = (error: unknown): never => {
  const status = errorStatus(error)
  if (status === 404 || status === 405) throw new Error(SETUP_UNAVAILABLE)
  throw error
}

/** Turns email codes on or off (`set_email_2fa`; the API allows it only for a verified email). */
export const setEmailTwoFactor = async (enabled: boolean): Promise<void> => {
  await apiClient.post('/user/2fa/email', { enabled }).catch(explain)
}

/** Starts adding an authenticator app (`create_totp_entry`). */
export const createTotpEntry = async (entryName: string): Promise<TotpEnrollment> => {
  const { data } = await apiClient
    .post<{ entry_id: number; secret: string; otpauth_url: string }>('/user/2fa/totp/entries', { entry_name: entryName })
    .catch(explain)
  return { entryId: data.entry_id, secret: data.secret, otpauthUrl: data.otpauth_url }
}

/** Checks a code from the new app (`check_totp_code`). Rejects (400) when the code is wrong. */
export const checkTotpCode = async (entryId: number, code: string): Promise<void> => {
  await apiClient.post(`/user/2fa/totp/entries/${entryId}/check`, { code }).catch(explain)
}

/** Turns authenticator-app codes on or off (`set_totp_2fa`; needs at least one checked entry). */
export const setTotpTwoFactor = async (enabled: boolean): Promise<void> => {
  await apiClient.post('/user/2fa/totp', { enabled }).catch(explain)
}

/**
 * `POST /auth/reset/password`: emails a one-time code to a verified address. The body is the
 * email as a bare JSON string and the Turnstile token goes in the `cf-turnstile-token` header.
 * Answers 201. It answers 400 when the email is unknown or unverified, or when a code was
 * already sent and hasn't expired yet.
 */
export const requestPasswordReset = async (email: string, turnstileToken: string): Promise<void> => {
  await apiClient.post('/auth/reset/password', JSON.stringify(email), {
    headers: { 'Content-Type': 'application/json', 'cf-turnstile-token': turnstileToken },
  })
}

/**
 * `PUT /auth/reset/password`: sets a new password using the emailed code. `email` must be exactly
 * the address the code was requested for (the API matches it as typed). The password is sent
 * base64-encoded. Answers 200, and the API emails a "password changed" notice. A wrong code
 * cancels the request (400), so a new code is needed. A password that breaks the policy (E20x)
 * leaves the code valid.
 */
export const resetPasswordWithCode = async (email: string, code: string, newPassword: string): Promise<void> => {
  await apiClient.put('/auth/reset/password', {
    user_email: email,
    otp: code,
    new_password: toBase64(newPassword),
  })
}

/** Converts the API's session profile into the CurrentUser shape the app uses. */
export const toCurrentUser = (p: RawSessionProfile): CurrentUser => ({
  userId: p.user_id,
  organizationId: p.organization_id,
  permissions: p.permissions,
  tags: p.tags,
  userName: p.user_name,
  displayName: p.display_name,
  organizationName: p.organization_name,
  primaryEmail: p.primary_email,
  isEmailVerified: p.is_email_verified,
})

/** Converts the full profile into a CurrentUser, including the scope fields sign-in leaves out. */
export const profileToCurrentUser = (p: RawUserProfile): CurrentUser => ({
  ...toCurrentUser(p),
  allowedLinuxUsers: p.allowed_linux_users,
  canApproveApprovals: p.can_approve_approvals,
  canBypassApprovals: p.can_bypass_approvals,
})
