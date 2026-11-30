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

/** Paging for list endpoints that take `limit` and `offset`. */

/** How many rows a list request asks for at a time. */
export const PAGE_SIZE = 100

/** Fetches page after page from `fetchPage` until one comes back short, and returns every row. */
export const fetchAllPages = async <T>(fetchPage: (offset: number) => Promise<T[]>): Promise<T[]> => {
  const rows: T[] = []
  for (;;) {
    const page = await fetchPage(rows.length)
    rows.push(...page)
    if (page.length < PAGE_SIZE) return rows
  }
}
