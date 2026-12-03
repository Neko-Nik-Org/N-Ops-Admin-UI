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

import { describe, expect, it } from 'vitest'
import { levelKeys, moduleLevel, setModuleLevel } from '@/utils/serverAccess'

describe('server module levels', () => {
  it('reads None / View / Manage from <module>:read and :write', () => {
    expect(moduleLevel([], 'files')).toBe('none')
    expect(moduleLevel(['files:read'], 'files')).toBe('view')
    expect(moduleLevel(['files:read', 'files:write'], 'files')).toBe('manage')
    expect(moduleLevel(['files:write'], 'files')).toBe('manage')
  })

  it('sets a level without touching other permissions', () => {
    expect(levelKeys('cron', 'manage')).toEqual(['cron:read', 'cron:write'])
    expect(setModuleLevel(['tag:create', 'cron:read', 'cron:write'], 'cron', 'view')).toEqual(['tag:create', 'cron:read'])
    expect(setModuleLevel(['tag:create', 'cron:read'], 'cron', 'none')).toEqual(['tag:create'])
  })
})
