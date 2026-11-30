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
/** Tests for src/pages/auth/forgotPassword (request a code, then reset with it). */

import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ForgotPasswordPage } from '@/pages/auth/forgotPassword'
import { api, passTurnstile, renderWithProviders } from '../../../testUtils'
import { ApiError } from '@/utils/apiError'

const renderPage = () => renderWithProviders(<ForgotPasswordPage />, { route: '/login/forgot-password' })

const submit = (email: string) => {
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: email } })
  fireEvent.click(screen.getByRole('button', { name: 'Send reset code' }))
}

/** Gets to the code step for priya@acme.dev. */
const toCodeStep = async () => {
  passTurnstile('cf-ok')
  api.post.mockResolvedValue({ data: '' })
  renderPage()
  submit('priya@acme.dev')
  await screen.findByRole('heading', { name: 'Enter your reset code' })
}

const enterCode = (code: string) =>
  fireEvent.paste(screen.getByLabelText('Character 1 of 7'), { clipboardData: { getData: () => code } })

/** Gets to the password step with `code`. */
const toPasswordStep = async (code = 'Ab3dE7x') => {
  await toCodeStep()
  enterCode(code)
  await screen.findByRole('heading', { name: 'Choose a new password' })
}

const submitPassword = (password: string, confirm = password) => {
  fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: password } })
  fireEvent.change(screen.getByLabelText(/^Confirm new password/), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: 'Reset password' }))
}

describe('ForgotPasswordPage', () => {
  it('asks for the email and links back to sign in', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toHaveAttribute('type', 'email')
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute('href', '/login')
  })

  it('validates the email without calling the API', async () => {
    passTurnstile()
    renderPage()
    submit('not-an-email')
    expect(await screen.findByText('Enter a valid email address.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('requires the Turnstile check', async () => {
    renderPage()
    submit('priya@acme.dev')
    expect(await screen.findByText('Complete the verification check first.')).toBeInTheDocument()
    expect(api.post).not.toHaveBeenCalled()
  })

  it('sends the code and asks for it', async () => {
    passTurnstile('cf-ok')
    api.post.mockResolvedValue({ data: '' })
    renderPage()
    submit('  priya@acme.dev ')

    expect(await screen.findByRole('heading', { name: 'Enter your reset code' })).toBeInTheDocument()
    expect(screen.getByText(/We sent a 7-character code to/)).toHaveTextContent('priya@acme.dev')
    expect(api.post).toHaveBeenCalledWith('/auth/reset/password', '"priya@acme.dev"', {
      headers: { 'Content-Type': 'application/json', 'cf-turnstile-token': 'cf-ok' },
    })
  })

  it("shows the API's error and gets a fresh Turnstile token", async () => {
    const turnstile = passTurnstile()
    api.post.mockRejectedValue(new ApiError('Email not verified or user/organization does not exist or is not active', 400))
    renderPage()
    submit('priya@acme.dev')

    expect(await screen.findByText(/Email not verified/)).toBeInTheDocument()
    expect(turnstile.reset).toHaveBeenCalled()
  })

  it('moves on to the code step when a code was already sent', async () => {
    passTurnstile()
    api.post.mockRejectedValue(new ApiError('A password reset request is already in progress', 400))
    renderPage()
    submit('priya@acme.dev')

    expect(await screen.findByRole('heading', { name: 'Enter your reset code' })).toBeInTheDocument()
    expect(screen.getByText(/A code was already sent to/)).toBeInTheDocument()
  })

  it('asks for the whole code before moving on', async () => {
    await toCodeStep()
    enterCode('AB1')
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Enter all 7 characters of the code.')).toBeInTheDocument()
    expect(screen.queryByLabelText(/^New password/)).not.toBeInTheDocument()
  })

  it('asks for the password on its own step, and can go back to the code', async () => {
    await toPasswordStep('Ab3dE7x')
    expect(screen.queryByLabelText('Character 1 of 7')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Change the code' }))
    expect(await screen.findByRole('heading', { name: 'Enter your reset code' })).toBeInTheDocument()
    expect(screen.getByLabelText('Character 1 of 7')).toHaveValue('A')
  })

  it('checks the new password before calling the API', async () => {
    await toPasswordStep()
    submitPassword('weak')
    expect(await screen.findByText('Use between 8 and 64 characters.')).toBeInTheDocument()
    expect(api.put).not.toHaveBeenCalled()
  })

  it('resets the password with the code and goes to sign in', async () => {
    await toPasswordStep('Ab3dE7x')
    api.put.mockResolvedValue({ data: '' })
    submitPassword('N3w-Passw0rd!')

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/auth/reset/password', {
        user_email: 'priya@acme.dev',
        otp: 'Ab3dE7x',
        new_password: btoa('N3w-Passw0rd!'),
      }),
    )
    expect(await screen.findByText('Your password was reset. Sign in with your new password.')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/login'), { timeout: 2000 })
  })

  it('sends the user back for a new code when the code is wrong', async () => {
    await toPasswordStep('WRONG12')
    api.put.mockRejectedValue(new ApiError('Invalid OTP, re-initiate the password reset process', 400))
    submitPassword('N3w-Passw0rd!')

    expect(await screen.findByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
    expect(screen.getByText(/That code wasn't right/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Email/)).toHaveValue('priya@acme.dev')
  })

  it('stays on the password step when the API rejects the password', async () => {
    await toPasswordStep()
    api.put.mockRejectedValue(new ApiError('E205: Password must contain at least one digit', 400))
    submitPassword('N3w-Passw0rd!')

    expect(await screen.findByText('E205: Password must contain at least one digit')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Choose a new password' })).toBeInTheDocument()
  })
})
