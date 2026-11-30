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

/** Device constants. */

/** How long a device token stays usable after it's made (the API keeps it 5 minutes). */
export const DEVICE_TOKEN_TTL_MS = 5 * 60 * 1000

/**
 * A device not used for this long can't renew its sign-in, and the API deletes it (a job every 6 hours).
 * Counted from `last_accessed_at`.
 */
export const DEVICE_IDLE_LIMIT_MS = 7 * 24 * 60 * 60 * 1000
