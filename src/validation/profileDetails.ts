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
 * Shared validation: username and password fields, list splitting, and profile details. The
 * credential rules mirror the Main API's `validate_base64_password` and `validate_username`
 * (src/security/auth_tools.rs), so users see the problem before submitting. The API still enforces them.
 */

import * as yup from 'yup'
import { SSH_KEY_PATTERN } from '@/utils/profileDetails'
import { firstFailure, PASSWORD_RULES, USERNAME_RULES, type Rules } from '@/validation/credentials'

export { usernamePolicyError } from '@/validation/credentials'

/**
 * Adds one yup test per rule, so the field shows the first rule it breaks.
 * Generic over the caller's exact string schema (e.g. `.required()`), so its type isn't widened.
 */
const withRules = <S extends yup.StringSchema<any, any, any, any>>(schema: S, rules: Rules): S =>
  schema.test('policy', function check(value: string | undefined) {
    const message = firstFailure(rules, value ?? '')
    return message ? this.createError({ message }) : true
  })

/** A username field with the API's rules (also used when an admin adds or renames a user). */
export const usernameField = (requiredMessage: string) => withRules(yup.string().trim().required(requiredMessage), USERNAME_RULES)

/** A password field with the API's rules (also used when an admin adds a user or resets a password). */
export const passwordField = (requiredMessage: string) => withRules(yup.string().required(requiredMessage), PASSWORD_RULES)

/** Longest label and value accepted in the profile details editor. */
export const DETAIL_LABEL_MAX = 50
export const DETAIL_VALUE_MAX = 500
/** Most text fields the profile details editor allows. */
export const DETAIL_FIELDS_MAX = 20

const text = (max: number) => yup.string().trim().max(max, `Use at most ${max} characters.`).default('')
const phone = () => text(32).matches(/^$|^\+?[0-9 ()\-.]{5,31}$/, 'Use digits, spaces and + ( ) - only, like +91 98765 43210.')
const clockTime = () =>
  yup
    .string()
    .default('')
    .matches(/^$|^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 09:00.')
/** Comma- or line-separated list, as typed. */
export const splitList = (value: string | undefined): string[] =>
  (value ?? '')
    .split(/[\n,]/)
    .map((s) => s.trim())
    .filter(Boolean)

export const EXPERTISE_MAX = 20
export const SSH_KEYS_MAX = 10

/**
 * The profile details editor (`/user/self/details`, see utils/profileDetails.ts). The API
 * accepts any JSON; these rules keep what's saved tidy and usable (a phone you can dial, a real
 * time zone, SSH keys a server would accept).
 */
export const profileDetailsSchema = yup.object({
  work: yup.object({
    jobTitle: text(100),
    department: text(100),
    employeeId: text(50),
    location: text(100),
  }),
  contact: yup.object({
    phone: phone(),
    chatHandle: text(100),
    alternateEmail: text(254).email('Enter a valid email address.'),
  }),
  availability: yup.object({
    timezone: text(64).test('zone', 'Pick a time zone from the list.', (v) => {
      if (!v) return true
      try {
        new Intl.DateTimeFormat('en-US', { timeZone: v })
        return true
      } catch {
        return false
      }
    }),
    workStart: clockTime(),
    workEnd: clockTime().test('after-start', 'End after the start time.', function after(end) {
      const start = (this.parent as { workStart?: string }).workStart
      return !start || !end || end > start
    }),
    workDays: yup.array(yup.string().required()).default([]),
  }),
  engineering: yup.object({
    githubUsername: text(39).matches(
      /^$|^[A-Za-z0-9](?:[A-Za-z0-9]|-(?=[A-Za-z0-9])){0,38}$/,
      'GitHub usernames use letters, digits and single hyphens.',
    ),
    gitlabUsername: text(255).matches(/^$|^[A-Za-z0-9_.][A-Za-z0-9_.-]*$/, 'GitLab usernames use letters, digits, _ . and -.'),
    expertise: yup
      .string()
      .default('')
      .test('count', `List at most ${EXPERTISE_MAX} areas.`, (v) => splitList(v).length <= EXPERTISE_MAX)
      .test('length', 'Keep each area to 40 characters or fewer.', (v) => splitList(v).every((x) => x.length <= 40)),
    sshPublicKeys: yup
      .string()
      .default('')
      .test('count', `Add at most ${SSH_KEYS_MAX} keys.`, (v) => splitLines(v).length <= SSH_KEYS_MAX)
      .test('format', 'Each line must be one OpenSSH public key, like "ssh-ed25519 AAAA… you@laptop".', (v) =>
        splitLines(v).every((key) => SSH_KEY_PATTERN.test(key)),
      ),
  }),
  custom: yup
    .array(
      yup.object({
        label: yup
          .string()
          .trim()
          .required('Enter a label.')
          .max(DETAIL_LABEL_MAX, `Use at most ${DETAIL_LABEL_MAX} characters.`),
        value: yup.string().trim().max(DETAIL_VALUE_MAX, `Use at most ${DETAIL_VALUE_MAX} characters.`).default(''),
      }),
    )
    .max(DETAIL_FIELDS_MAX, `Add at most ${DETAIL_FIELDS_MAX} fields.`)
    .test('unique-labels', 'Each label can only be used once.', function unique(fields) {
      const seen = new Set<string>()
      for (const [index, field] of (fields ?? []).entries()) {
        const key = (field.label ?? '').trim().toLowerCase()
        if (!key) continue
        if (seen.has(key)) return this.createError({ path: `custom[${index}].label`, message: 'This label is already used.' })
        seen.add(key)
      }
      return true
    })
    .default([]),
})

/** One SSH key per line (a key's comment can contain commas, so lines only). */
export const splitLines = (value: string | undefined): string[] =>
  (value ?? '')
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean)

/** Values produced by the profile details form (lists are typed as text). */
export type ProfileDetailsFormValues = yup.InferType<typeof profileDetailsSchema>
