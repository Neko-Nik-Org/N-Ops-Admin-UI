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
import { ALLOWED_PATHS_MAX, checkAllowedPath } from '@/utils/serverPolicy'

const check = (raw: string, existing: string[] = []) => checkAllowedPath(raw, existing, '/opt/app')

describe('checkAllowedPath', () => {
  it('cleans repeated slashes, . segments and the trailing slash', () => {
    expect(check('//var//www/./app/')).toMatchObject({ path: '/var/www/app', error: '', warning: '' })
  })

  it('refuses relative, symbol, .. and empty paths', () => {
    expect(check('').error).toBe('Enter a path.')
    expect(check('var/www').error).toMatch(/absolute path/)
    expect(check('/var/my folder').error).toMatch(/"space" isn't allowed/)
    expect(check('/opt/../etc').error).toMatch(/".." is blocked/)
    expect(check('/opt/my..backup').error).toBe('')
  })

  it('refuses the whole disk and kernel folders', () => {
    expect(check('/').error).toMatch(/whole disk/)
    expect(check('///').error).toMatch(/whole disk/)
    expect(check('/proc').error).toMatch(/kernel/)
    expect(check('/sys/class').error).toMatch(/kernel/)
    expect(check('/devices').error).toBe('')
  })

  it('warns on system folders and on parents of them', () => {
    expect(check('/etc').warning).toMatch(/system config/)
    expect(check('/usr/local/bin').warning).toMatch(/is inside \/usr/)
    expect(check('/var').warning).toBe('')
    expect(check('/etcetera').warning).toBe('')
  })

  it('refuses duplicates and paths a parent already covers, and replaces children', () => {
    expect(check('/var/www/', ['/var/www']).error).toMatch(/already allowed/)
    expect(check('/var/www/app', ['/var/www']).error).toMatch(/Already covered: \/var\/www/)
    expect(check('/var/wwwroot', ['/var/www']).error).toBe('')
    expect(check('/var', ['/var/www', '/var/log', '/srv']).replaces).toEqual(['/var/www', '/var/log'])
  })

  it('limits length and count', () => {
    expect(check(`/${'a'.repeat(256)}`).error).toMatch(/255/)
    expect(check(`/${Array.from({ length: 1400 }, () => 'abc').join('/')}`).error).toMatch(/4096/)
    const full = Array.from({ length: ALLOWED_PATHS_MAX }, (_, i) => `/d${i}`)
    expect(check('/x', full).error).toMatch(/At most/)
  })
})
