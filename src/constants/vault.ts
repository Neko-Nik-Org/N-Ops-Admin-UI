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
/** Vault constants: the sections of a project page, and the API's size and name limits. */

import { Award, FileCog, KeyRound, NotebookPen, type LucideIcon } from 'lucide-react'
import type { VaultSection } from '@/types/vault'

export interface SectionInfo {
  label: string
  /** One line under the section's title. */
  hint: string
  /** The small print under the section: how it's stored and who can read it. `{project}` is replaced. */
  footnote: string
  icon: LucideIcon
  /** What one item is called, e.g. "variable". */
  noun: string
}

export const SECTIONS: Readonly<Record<VaultSection, SectionInfo>> = {
  env: {
    label: 'Environment variables',
    hint: 'Every change is a new version you can roll back to. Switch environment with the tag in the top bar.',
    footnote:
      "Values are encrypted with {project}'s key. Lists never carry values: revealing or copying loads one value at a time.",
    icon: KeyRound,
    noun: 'variable',
  },
  configs: {
    label: 'Config files',
    hint: 'Whole files for this environment, versioned like variables.',
    footnote: "Config files are encrypted with {project}'s key and read by API keys of the same environment.",
    icon: FileCog,
    noun: 'config file',
  },
  notes: {
    label: 'Notes',
    hint: 'Runbooks and context, shared by every environment. Private to whoever writes them unless shared.',
    footnote: 'Notes are encrypted like everything else and keep every version.',
    icon: NotebookPen,
    noun: 'note',
  },
  certs: {
    label: 'Certificates',
    hint: 'N-Ops reads each expiry date and warns 30 days before a certificate runs out.',
    footnote: 'Expiry, names and issuer are stored as plain data so alerts work. Private keys stay encrypted.',
    icon: Award,
    noun: 'certificate',
  },
}

/** Project names: lowercase letters, numbers and dashes; the name is also the project's path in the API. */
export const PROJECT_NAME = /^[a-z0-9][a-z0-9-]{1,39}$/

/** Days before expiry when a certificate counts as expiring. */
export const CERT_WARN_DAYS = 30

/** Largest file the store accepts. */
export const MAX_CONFIG_BYTES = 256 * 1024

/** Env var names: letters, digits and underscores, not starting with a digit (`secret_name` is VARCHAR(100)). */
export const SECRET_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/

/** The API refuses values longer than this many bytes (UTF-8). */
export const SECRET_VALUE_MAX_BYTES = 255
