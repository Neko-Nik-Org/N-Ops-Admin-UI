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
/** First forgot-password step: the account's email and a CAPTCHA, then a reset code is emailed. */

import { yupResolver } from '@hookform/resolvers/yup'
import { useAtomValue } from 'jotai'
import { Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { AuthBanner, AuthField } from '@/pages/auth/AuthShell/AuthField'
import { AuthCard } from '@/pages/auth/AuthShell/AuthCard'
import { LoadingButton } from '@/components/LoadingButton'
import { ROUTES } from '@/constants/routes'
import { TurnstileWidget } from '@/pages/auth/login/TurnstileWidget'
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '@/validation/auth'
import { resolvedThemeAtom } from '@/store/theme'
import { useRequestPasswordReset } from '@/hooks/useAuth'
import { passwordResetFailure } from '@/utils/passwordReset'

/** Props for RequestCodeForm. */
interface RequestCodeFormProps {
  /** Pre-fills the email, e.g. when coming back for a new code. */
  defaultEmail?: string
  /** Why the user is back on this step (a cancelled or expired code), shown as a banner. */
  notice?: string | null
  /** Called once a code is on its way. `alreadySent` means an earlier, still-valid code was sent instead. */
  onSent: (email: string, alreadySent: boolean) => void
}

/**
 * Sends `POST /auth/reset/password`. When a code for this email is still valid the API refuses
 * to send another, so that case moves on to the code step too, saying the earlier email holds it.
 */
export const RequestCodeForm = ({ defaultEmail = '', notice = null, onSent }: RequestCodeFormProps) => {
  const theme = useAtomValue(resolvedThemeAtom)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const [formError, setFormError] = useState<string | null>(null)
  const [sendState, send] = useRequestPasswordReset()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({ resolver: yupResolver(forgotPasswordSchema), defaultValues: { email: defaultEmail } })

  const onSubmit = ({ email }: ForgotPasswordFormValues) => {
    setFormError(null)
    if (!turnstileToken) {
      setFormError('Complete the verification check first.')
      return
    }
    send(email, turnstileToken)
      .then(() => onSent(email, false))
      .catch((error: Error) => {
        if (passwordResetFailure(error) === 'in-progress') {
          onSent(email, true)
          return
        }
        setFormError(error.message || "Couldn't send the reset code. Try again.")
        // Turnstile tokens are single-use: get a fresh one for the next attempt
        setTurnstileToken(null)
        setTurnstileResetKey((k) => k + 1)
      })
  }

  const banner = formError ?? notice

  return (
    <AuthCard
      title="Reset your password"
      subtitle="Enter the verified email on your account and we'll send you a reset code."
      icon={<Lock size={26} />}
    >
      <form className="n-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {banner && <AuthBanner key={banner + turnstileResetKey}>{banner}</AuthBanner>}

        <AuthField
          id="email"
          label="Email"
          required
          type="email"
          icon={<Mail size={18} />}
          placeholder="you@company.com"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="n-auth-turnstile">
          <TurnstileWidget
            onVerify={setTurnstileToken}
            onExpire={() => setTurnstileToken(null)}
            resetKey={turnstileResetKey}
            theme={theme}
          />
        </div>

        <LoadingButton
          type="submit"
          size="lg"
          className="n-auth-submit"
          state={sendState}
          loadingText="Sending"
          successText="Sent"
        >
          Send reset code
        </LoadingButton>
      </form>

      <div className="n-auth-note">
        <p>
          Remembered it?{' '}
          <Link to={ROUTES.login} className="n-auth-link">
            Back to sign in
          </Link>
        </p>
      </div>
    </AuthCard>
  )
}
