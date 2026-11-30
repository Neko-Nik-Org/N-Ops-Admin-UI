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
/** Second forgot-password step: the emailed reset code. */

import { ArrowLeft, CircleAlert, KeyRound } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { AuthCard } from '@/pages/auth/AuthShell/AuthCard'
import { OtpInput } from '@/components/form/OtpInput'
import { LoadingButton } from '@/components/LoadingButton'
import { PASSWORD_RESET_CODE_LENGTH, PASSWORD_RESET_CODE_MINUTES } from '@/constants/auth'

/** Props for EnterCodeForm. */
interface EnterCodeFormProps {
  /** Address the code was sent to. */
  email: string
  /** True when no new email was sent because an earlier code is still valid. */
  alreadySent: boolean
  /** Pre-fills the boxes when coming back from the password step. */
  defaultCode?: string
  /** Called with the full code. */
  onContinue: (code: string) => void
  /** Back to the email step. */
  onBack: () => void
}

/**
 * Collects the code only. The API has no endpoint that checks a code on its own (`PUT
 * /auth/reset/password` checks it together with the new password), so a wrong code is reported
 * on the password step, which then sends the user back for a new one.
 */
export const EnterCodeForm = ({ email, alreadySent, defaultCode = '', onContinue, onBack }: EnterCodeFormProps) => {
  const [code, setCode] = useState(defaultCode)
  const [error, setError] = useState<string | null>(null)

  const next = (value: string) => {
    if (value.length !== PASSWORD_RESET_CODE_LENGTH) {
      setError(`Enter all ${PASSWORD_RESET_CODE_LENGTH} characters of the code.`)
      return
    }
    onContinue(value)
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault()
    next(code)
  }

  return (
    <AuthCard
      title="Enter your reset code"
      subtitle={
        alreadySent ? (
          <>
            A code was already sent to <b>{email}</b> in the last {PASSWORD_RESET_CODE_MINUTES} minutes. Enter it below, or wait
            for it to expire to get a new one.
          </>
        ) : (
          <>
            We sent a {PASSWORD_RESET_CODE_LENGTH}-character code to <b>{email}</b>. It expires in {PASSWORD_RESET_CODE_MINUTES}{' '}
            minutes.
          </>
        )
      }
      icon={<KeyRound size={26} />}
    >
      <form className="n-auth-form" onSubmit={onSubmit} noValidate>
        <OtpInput
          charset="alphanumeric"
          length={PASSWORD_RESET_CODE_LENGTH}
          value={code}
          onChange={(value) => {
            setCode(value)
            if (error) setError(null)
          }}
          onComplete={next}
          state={error ? 'error' : 'idle'}
          label="Password reset code"
        />
        <div className="n-auth-otp-meta">
          {error ? (
            <p className="n-auth-error" role="alert">
              <CircleAlert size={15} />
              {error}
            </p>
          ) : (
            <p className="n-auth-hint">Check that the anti-phishing code in the email matches yours.</p>
          )}
        </div>

        <LoadingButton type="submit" size="lg" className="n-auth-submit">
          Continue
        </LoadingButton>
      </form>

      <div className="n-auth-note">
        <p>Didn't get it? Check your spam folder. A new code can be sent once this one expires.</p>
      </div>

      <button type="button" className="n-auth-back" onClick={onBack}>
        <ArrowLeft size={16} />
        Use a different email
      </button>
    </AuthCard>
  )
}
