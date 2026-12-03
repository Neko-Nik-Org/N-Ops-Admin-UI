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

/** Small helpers for the Vault pages: environment colours, dates, item references and file types. */

/** Colour of an environment's dot, from its tag name: production red, staging amber, development green. */
export const envTone = (name: string) => {
  const n = name.toLowerCase()
  if (n.startsWith('prod')) return 'bg-danger'
  if (n.startsWith('stag') || n.startsWith('pre') || n.startsWith('uat')) return 'bg-warning'
  if (n.startsWith('dev') || n.startsWith('test') || n.startsWith('local')) return 'bg-signal'
  return 'bg-accent-secondary'
}

/** Days until an ISO date, rounded up. */
export const daysUntil = (iso: string) => Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000)

/** The reference a reveal request uses for a variable. */
export const secretRef = (secretId: number) => `secret:${secretId}`

/** The reference a download request uses for an org-wide file. */
export const fileRef = (fileId: number) => `file:${fileId}`

/** The reference a private-key request uses for an org-wide SSH key. */
export const sshRef = (keyId: number) => `ssh:${keyId}`

/** A config file's format, from its name, for the Format column. */
export const configFormat = (fileName: string): string => {
  const n = fileName.toLowerCase()
  if (/\.ya?ml$/.test(n)) return 'YAML'
  if (n.endsWith('.json')) return 'JSON'
  if (n.endsWith('.toml')) return 'TOML'
  if (/\.(ini|cfg)$/.test(n)) return 'INI'
  if (n.endsWith('.conf') || n.includes('nginx')) return 'conf'
  if (/(^|\/)\.?env(\.|$)/.test(n)) return 'dotenv'
  if (n.endsWith('.xml')) return 'XML'
  return 'Text'
}

/** A file type from its extension, for the upload form. */
export const guessFileType = (name: string): string => {
  const n = name.toLowerCase()
  if (/\.(tar|tgz|gz|zip|7z|bz2|xz)$/.test(n)) return 'Archive'
  if (n.endsWith('.json')) return 'JSON'
  if (/\.(pem|crt|key|cer)$/.test(n)) return 'PEM'
  if (/\.(p12|pfx)$/.test(n)) return 'PKCS#12'
  if (n.endsWith('.pdf')) return 'PDF'
  return 'Binary'
}
