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

/** Types shared across all API calls. */

/** Error body returned by the N-Ops Main API on failed requests. */
export interface ApiErrorBody {
  /** e.g. "E221: Insufficient permissions"; some errors have no code prefix. */
  error: string
  /** The error code, e.g. "E221" (see N-Ops-Main-API/docs/Error-Codes.md). Older servers sent the HTTP status here. */
  code: string | number
  status?: number
}
