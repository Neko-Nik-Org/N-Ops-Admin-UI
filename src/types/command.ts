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
 * Command library: the commands a server policy can allow (the `command` table in
 * N-Ops-Main-API/docs/Schema/PGSQL.sql). A template is a normal command line with `{name:type}`
 * placeholders, e.g. `journalctl -u {unit:string} -n {lines:int}`. Nothing runs through a shell:
 * each value goes in as one argument.
 */

/** Where a command comes from: shipped by N-Ops (read-only) or added by the organization. */
export type CommandSource = 'nops' | 'custom'

/** One command in the library. */
export interface Command {
  commandId: number
  template: string
  description: string
  source: CommandSource
  /** Streams output until stopped (like `tail -f`). */
  streaming: boolean
  archived: boolean
  /** Who added a custom command. */
  createdBy?: string
}

/** What the New command form sends. */
export interface CommandInput {
  template: string
  description: string
  streaming: boolean
}

/** Placeholder value types. `enum` is written `{name:a|b|c}`. */
export type PlaceholderType = 'string' | 'int' | 'path' | 'text' | 'enum'

/** One word of a parsed template: a fixed word or a placeholder. */
export type TemplatePart =
  { word: string; placeholder: false } | { word: string; placeholder: true; name: string; type: string; choices: string[] }

/** One save-time check (V1–V11) on a new template. */
export interface TemplateRule {
  code: string
  label: string
  state: 'idle' | 'pass' | 'fail' | 'warn'
  message: string
}
