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

/** My vault validation: folder and file names, notes, and sharing. */

export const TITLE_MAX_LENGTH = 100
export const NAME_MAX_LENGTH = 100
/** Most text one note may hold, all lines together. */
export const BODY_MAX_LENGTH = 20_000

/** Why `name` can't name a folder or file, or ''. */
export const itemNameError = (name: string, what: 'folder' | 'file') => {
  const n = name.trim()
  if (!n) return what === 'folder' ? 'Name the folder.' : 'Name the file.'
  if (n.length > NAME_MAX_LENGTH) return `Keep it under ${NAME_MAX_LENGTH} characters.`
  if (/[/\\\0]/.test(n) || n === '.' || n === '..') return 'A name can\'t contain "/" or "\\", or be "." or "..".'
  return ''
}

/** Why a note can't be saved, or ''. */
export const noteError = (title: string, textLength: number) => {
  if (title.trim().length > TITLE_MAX_LENGTH) return `Keep the title under ${TITLE_MAX_LENGTH} characters.`
  if (textLength > BODY_MAX_LENGTH) return `Notes can be at most ${BODY_MAX_LENGTH.toLocaleString()} characters.`
  return ''
}

/** A public link with a password needs one. */
export const linkPasswordError = (passwordOn: boolean, password: string) =>
  passwordOn && !password.trim() ? 'Set a password, or turn the password off.' : ''
