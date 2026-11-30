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
/** Vault constants: the three folders inside every project, and the API's size and name limits. */

import { FileCog, KeyRound, NotebookPen, type LucideIcon } from 'lucide-react'
import type { VaultSection } from '@/types/vault'

export interface SectionInfo {
  label: string
  /** What the folder holds, shown as its "type" and in the preview pane. */
  purpose: string
  icon: LucideIcon
  /** What one item is called, e.g. "key". */
  noun: string
}

export const SECTIONS: Readonly<Record<VaultSection, SectionInfo>> = {
  env: {
    label: 'Env',
    purpose: 'Deployment credentials and application secrets, as environment variables.',
    icon: KeyRound,
    noun: 'key',
  },
  conf: {
    label: 'Conf',
    purpose: 'Deployable configuration files, like nginx.conf or docker-compose.yml.',
    icon: FileCog,
    noun: 'file',
  },
  notes: {
    label: 'Notes',
    purpose: 'Human-readable sensitive information: docs, recovery instructions, runbooks. Private unless shared; not tagged.',
    icon: NotebookPen,
    noun: 'note',
  },
}

export const SECTION_ORDER: readonly VaultSection[] = ['env', 'conf', 'notes']

/** Largest file the store accepts. */
export const MAX_CONFIG_BYTES = 256 * 1024

/** Env var names: letters, digits and underscores, not starting with a digit (`secret_name` is VARCHAR(100)). */
export const SECRET_NAME = /^[A-Za-z_][A-Za-z0-9_]{0,99}$/

/** The API refuses values longer than this many bytes (UTF-8). */
export const SECRET_VALUE_MAX_BYTES = 255
