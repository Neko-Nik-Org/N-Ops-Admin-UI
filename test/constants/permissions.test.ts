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
import { ALL_PERMISSIONS, API_PERMISSIONS, PERMISSION_MATRIX, SERVER_ACCESS_KEYS, rowKeys } from '@/constants/permissions'

describe('PERMISSION_MATRIX', () => {
  it('lays out every permission exactly once, with server access on its own card', () => {
    const keys = [...PERMISSION_MATRIX.flatMap((s) => s.rows.flatMap(rowKeys)), ...SERVER_ACCESS_KEYS]
    expect(new Set(keys).size).toBe(keys.length)
    expect([...keys].sort()).toEqual([...ALL_PERMISSIONS].sort())
  })
})

describe('server access permissions', () => {
  it('has the rules PDF keys: commands:run, ssh:connect, metrics:read and read/write per module', () => {
    expect(SERVER_ACCESS_KEYS).toEqual(
      expect.arrayContaining(['commands:run', 'ssh:connect', 'metrics:read', 'files:read', 'files:write', 'containers:write']),
    )
    for (const m of ['files', 'logs', 'processes', 'services', 'cron', 'firewall', 'sshkeys', 'containers'])
      expect(SERVER_ACCESS_KEYS).toEqual(expect.arrayContaining([`${m}:read`, `${m}:write`]))
  })

  it('lists only real permissions as the API ones', () => {
    expect(API_PERMISSIONS).toHaveLength(26)
    for (const p of API_PERMISSIONS) expect(ALL_PERMISSIONS).toContain(p)
  })
})
