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
/** Tests for the organization limits in src/validation/organization.ts. */

import { describe, expect, it } from 'vitest'
import { createSchema, DEFAULT_LIMITS, toLimitsValues } from '@/validation/organization'

const limitsError = async (change: Record<string, number>) => {
  const values = {
    organizationName: 'Initech',
    limits: { ...toLimitsValues(DEFAULT_LIMITS), ...change },
    profile: {},
    billing: [],
  }
  try {
    await createSchema.validateAt(`limits.${Object.keys(change)[0]}`, values)
    return ''
  } catch (error) {
    return (error as Error).message
  }
}

describe('organization limits', () => {
  it('takes 0 (none allowed) for every limit except users, like the API', async () => {
    for (const key of [
      'serverLimit',
      'workflowLimit',
      'vaultProjectLimit',
      'vaultKeysPerProjectLimit',
      'vaultNotesLimit',
      'aiCredit',
    ])
      expect(await limitsError({ [key]: 0 }), key).toBe('')
    expect(await limitsError({ userLimit: 0 })).toBe('At least 1.')
    expect(await limitsError({ serverLimit: -1 })).toBe("Can't be negative.")
  })
})
