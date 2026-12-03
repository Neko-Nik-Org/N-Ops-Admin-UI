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

/** Helpers for the Vault's lists: copying a value, and the sort choices most lists offer. */

import { toast } from 'react-toastify'

/** Copies `text` and says so; `what` names it in the toast. */
export const copyText = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text)
    toast.success(`Copied ${what}.`)
  } catch {
    toast.error("Couldn't copy. Your browser blocked the clipboard.")
  }
}

/** Sort choices most lists offer. */
export const SORT_OPTIONS = [
  { value: 'az', label: 'A to Z' },
  { value: 'recent', label: 'Recently changed' },
] as const
export type SortKey = (typeof SORT_OPTIONS)[number]['value']
