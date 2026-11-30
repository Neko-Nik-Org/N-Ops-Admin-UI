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
 * Forgot-password page (/login/forgot-password). Three steps on one page: the account's email (a
 * reset code is emailed to it), then the code, then the new password. A wrong or expired code
 * comes back to the first step (email kept) for a new one.
 */

import { useState } from 'react'
import { AuthShell } from '@/pages/auth/AuthShell'
import { RequestCodeForm } from '@/pages/auth/forgotPassword/RequestCodeForm'
import { EnterCodeForm } from '@/pages/auth/forgotPassword/EnterCodeForm'
import { NewPasswordForm } from '@/pages/auth/forgotPassword/NewPasswordForm'

/** Where the flow is. `notice` explains why the user is back on the email step. */
type Step =
  | { kind: 'email'; email: string; notice: string | null }
  | { kind: 'code'; email: string; alreadySent: boolean; code: string }
  | { kind: 'password'; email: string; alreadySent: boolean; code: string }

export const ForgotPasswordPage = () => {
  const [step, setStep] = useState<Step>({ kind: 'email', email: '', notice: null })
  const restart = (notice: string | null) => setStep({ kind: 'email', email: step.email, notice })

  return (
    <AuthShell>
      {step.kind === 'email' && (
        <RequestCodeForm
          // remount with the kept email whenever the user comes back for a new code
          key={`${step.email}|${step.notice ?? ''}`}
          defaultEmail={step.email}
          notice={step.notice}
          onSent={(email, alreadySent) => setStep({ kind: 'code', email, alreadySent, code: '' })}
        />
      )}
      {step.kind === 'code' && (
        <EnterCodeForm
          email={step.email}
          alreadySent={step.alreadySent}
          defaultCode={step.code}
          onContinue={(code) => setStep({ ...step, kind: 'password', code })}
          onBack={() => restart(null)}
        />
      )}
      {step.kind === 'password' && (
        <NewPasswordForm
          email={step.email}
          code={step.code}
          onBack={() => setStep({ ...step, kind: 'code' })}
          onRestart={restart}
        />
      )}
    </AuthShell>
  )
}
