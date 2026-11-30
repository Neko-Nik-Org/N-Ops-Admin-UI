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

/** Audit log helpers. */

import moment from 'moment'
import { AUDIT_RETENTION_DAYS } from '@/constants/permissions'

/** The oldest day still kept (YYYY-MM-DD). */
export const retentionStart = () => moment().subtract(AUDIT_RETENTION_DAYS, 'days').format('YYYY-MM-DD')
