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

/** Vault validation: secret values, matching the API's rules. */

import { SECRET_VALUE_MAX_BYTES } from '@/constants/vault'

/** Why a value can't be saved, or undefined when it's fine. Mirrors `validate_secret_value` in the API. */
export const secretValueError = (value: string): string | undefined => {
  if (!value.trim()) return 'Enter a value.'
  if (new TextEncoder().encode(value).length > SECRET_VALUE_MAX_BYTES)
    return `Values can be at most ${SECRET_VALUE_MAX_BYTES} bytes.`
  return undefined
}
