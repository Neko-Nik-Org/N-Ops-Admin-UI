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

/** Tailwind class strings shared by components that style different elements (a link and a button, a label and a heading). */

/** The red "*" after a required field's label. A CSS ::after, so it isn't part of the label's text. */
export const REQUIRED_MARK = "after:ml-0.5 after:text-danger after:content-['*']"

/** Shared look for an item inside a DropdownMenu. */
export const MENU_ITEM_CLASS =
  'flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-text-muted hover:bg-surface-raised hover:text-text focus-visible:bg-surface-raised focus-visible:text-text'
