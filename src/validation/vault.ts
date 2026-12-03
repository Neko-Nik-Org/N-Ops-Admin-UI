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

/** Vault validation: secret values (the API's rules), item and file names, certificates, reveal reasons and project names. */

import moment from 'moment'
import { PROJECT_NAME, SECRET_VALUE_MAX_BYTES } from '@/constants/vault'
import type { CertificateInput, VaultProject } from '@/types/vault'

/** Why a value can't be saved, or undefined when it's fine. Mirrors `validate_secret_value` in the API. */
export const secretValueError = (value: string): string | undefined => {
  if (!value.trim()) return 'Enter a value.'
  if (new TextEncoder().encode(value).length > SECRET_VALUE_MAX_BYTES)
    return `Values can be at most ${SECRET_VALUE_MAX_BYTES} bytes.`
  return undefined
}

// ── Names ─────────────────────────────────────────

/** Names of keys, certificates and API keys: lowercase letters, numbers, dots, dashes and underscores. */
export const ITEM_NAME = /^[a-z0-9][a-z0-9._-]{0,63}$/
const NAME_RULE = 'Use lowercase letters, numbers, dots, dashes and underscores (up to 64), starting with a letter or number.'

/** Why `name` can't name a key, certificate or API key, or ''. */
export const itemNameError = (name: string) => (!name.trim() ? 'Enter a name.' : ITEM_NAME.test(name.trim()) ? '' : NAME_RULE)

/** Why `name` can't name an uploaded file, or ''. */
export const fileNameError = (name: string) => {
  const n = name.trim()
  if (!n) return 'Enter a file name.'
  if (n.length > 255) return 'Too long: 255 characters at most.'
  if (/[/\\\0]/.test(n) || n === '.' || n === '..') return 'A file name can\'t contain "/" or "\\", or be "." or "..".'
  return ''
}

/** Kinds of file the upload form offers. */
export const FILE_TYPES = ['Archive', 'JSON', 'PEM', 'PKCS#12', 'PDF', 'Binary'] as const
/** Largest upload, in bytes. */
export const MAX_FILE_BYTES = 100 * 1024 * 1024

// ── Certificates ─────────────────────────────────────────

const PEM_CERT = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/
const PEM_KEY = /-----BEGIN (?:RSA |EC |ENCRYPTED )?PRIVATE KEY-----[\s\S]+?-----END (?:RSA |EC |ENCRYPTED )?PRIVATE KEY-----/
/** Host names a certificate covers: a DNS name, optionally with one leading wildcard. */
const HOST = /^(\*\.)?([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/i

/** Field errors for a certificate, keyed by field; empty when it can be saved. */
export const certificateErrors = (input: CertificateInput): Partial<Record<keyof CertificateInput, string>> => {
  const e: Partial<Record<keyof CertificateInput, string>> = {}
  const nameError = itemNameError(input.name)
  if (nameError) e.name = nameError
  if (!input.commonName.trim()) e.commonName = 'Enter the common name, like api.acme.io.'
  const bad = input.sans
    .split(/[\s,]+/)
    .filter(Boolean)
    .find((h) => !HOST.test(h))
  if (bad) e.sans = `"${bad}" isn't a host name.`
  const to = moment(input.validTo, 'YYYY-MM-DD', true)
  if (!to.isValid()) e.validTo = 'Pick the expiry date.'
  else if (!to.isAfter(moment(), 'day')) e.validTo = "It's already expired. Add a valid certificate."
  if (!PEM_CERT.test(input.pem)) e.pem = 'Paste the certificate, from -----BEGIN CERTIFICATE----- to -----END CERTIFICATE-----.'
  else if (!PEM_KEY.test(input.pem)) e.pem = 'Add its private key too (-----BEGIN PRIVATE KEY----- …). It stays encrypted.'
  return e
}

/** Shortest reason a request accepts, so approvers have something to go on. */
export const REASON_MIN_LENGTH = 10

/** Why `name` can't be used, or undefined. An existing project keeps an older name that doesn't follow the rule. */
export const projectNameError = (name: string, projects: readonly VaultProject[], self?: VaultProject) => {
  if (!name) return 'Enter a name.'
  if (self && name === self.projectName) return undefined
  if (!PROJECT_NAME.test(name)) return 'Use 2 to 40 lowercase letters, numbers or dashes, starting with a letter or number.'
  if (projects.some((p) => p.projectId !== self?.projectId && p.projectName.toLowerCase() === name.toLowerCase()))
    return `A project called "${name}" already exists.`
  return undefined
}
