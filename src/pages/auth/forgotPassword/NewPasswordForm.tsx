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
/** Last forgot-password step: the new password, sent together with the code from the step before. */

import { yupResolver } from '@hookform/resolvers/yup'
import { ArrowLeft, Lock, LockKeyhole } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { AuthBanner, AuthField } from '@/pages/auth/AuthShell/AuthField'
import { AuthCard } from '@/pages/auth/AuthShell/AuthCard'
import { LoadingButton } from '@/components/LoadingButton'
import { ROUTES } from '@/constants/routes'
import { newPasswordSchema, type NewPasswordFormValues } from '@/validation/auth'
import { useResetPasswordWithCode } from '@/hooks/useAuth'
import { passwordResetFailure } from '@/utils/passwordReset'

/** How long the button shows "Password reset" before the sign-in page opens. */
const SUCCESS_HOLD_MS = 800

/** Props for NewPasswordForm. */
interface NewPasswordFormProps {
  /** Address the code was sent to (the API needs it again, exactly as typed). */
  email: string
  /** Code from the previous step. */
  code: string
  /** Back to the code step to fix the code. */
  onBack: () => void
  /** Back to the email step for a new code, with the reason to show there. */
  onRestart: (notice: string) => void
}

/**
 * Sends `PUT /auth/reset/password`. The API cancels the request on a wrong code, so a wrong or
 * expired code sends the user back for a new one. A password the API rejects keeps the code
 * valid, so that error stays on this step.
 */
export const NewPasswordForm = ({ email, code, onBack, onRestart }: NewPasswordFormProps) => {
  const navigate = useNavigate()
  const [formError, setFormError] = useState<string | null>(null)
  const [resetState, reset] = useResetPasswordWithCode()

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewPasswordFormValues>({
    resolver: yupResolver(newPasswordSchema),
    defaultValues: { newPassword: '', confirmPassword: '' },
  })

  const onSubmit = ({ newPassword }: NewPasswordFormValues) => {
    setFormError(null)
    reset(email, code, newPassword)
      .then(() => {
        toast.success('Your password was reset. Sign in with your new password.')
        setTimeout(() => navigate(ROUTES.login, { replace: true }), SUCCESS_HOLD_MS)
      })
      .catch((error: Error) => {
        switch (passwordResetFailure(error)) {
          case 'code-rejected':
            onRestart("That code wasn't right, so it was cancelled for your safety. Request a new code.")
            return
          case 'code-expired':
            onRestart('That code has expired. Request a new one.')
            return
          default:
            setFormError(error.message || "Couldn't reset your password. Try again.")
        }
      })
  }

  const busy = resetState !== 'idle'

  return (
    <AuthCard
      title="Choose a new password"
      subtitle={
        <>
          Set a new password for <b>{email}</b>.
        </>
      }
      icon={<LockKeyhole size={26} />}
    >
      <form className="n-auth-form" onSubmit={handleSubmit(onSubmit)} noValidate>
        {formError && <AuthBanner key={formError}>{formError}</AuthBanner>}

        <AuthField
          id="newPassword"
          label="New password"
          required
          type="password"
          icon={<Lock size={18} />}
          autoComplete="new-password"
          autoFocus
          error={errors.newPassword?.message}
          hint="8–64 characters with an uppercase letter, a lowercase letter, a digit and a symbol."
          {...register('newPassword')}
        />
        <AuthField
          id="confirmPassword"
          label="Confirm new password"
          required
          type="password"
          icon={<Lock size={18} />}
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <LoadingButton
          type="submit"
          size="lg"
          className="n-auth-submit"
          state={resetState}
          loadingText="Resetting"
          successText="Password reset"
        >
          Reset password
        </LoadingButton>
      </form>

      <button type="button" className="n-auth-back" onClick={onBack} disabled={busy}>
        <ArrowLeft size={16} />
        Change the code
      </button>
    </AuthCard>
  )
}
