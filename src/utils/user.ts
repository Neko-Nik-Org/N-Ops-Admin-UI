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

/** User helpers. */

import type { AdminUser } from '@/types/user'
import { formatRelative } from '@/utils/format'

/** "Never" when the API's last sign-in is just the creation time (it can't be empty). */
export const lastSignIn = (u: AdminUser) =>
  !u.lastLoginAt || u.lastLoginAt === u.createdAt ? 'Never' : formatRelative(u.lastLoginAt)
