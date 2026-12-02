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

/** Tests for src/utils/commandTemplate.ts: parsing, value checks, the typed-line matcher and the save checks. */

import { describe, expect, it } from 'vitest'
import { commandDb, resetCommandMock } from '@/data/mockCommands'
import {
  checkValue,
  exampleLines,
  matchLine,
  matchValues,
  parseTemplate,
  templateRules,
  tokenizeLine,
} from '@/utils/commandTemplate'
import type { TemplatePart } from '@/types/command'

const ph = (template: string, index: number) => parseTemplate(template)[index] as Extract<TemplatePart, { placeholder: true }>

describe('parseTemplate', () => {
  it('reads fixed words, typed placeholders and choices, numbering repeated names', () => {
    const parts = parseTemplate('systemctl {action:start|stop}  {unit:string} {path} {path}')
    expect(parts.map((p) => p.word)).toEqual(['systemctl', '{action:start|stop}', '{unit:string}', '{path}', '{path}'])
    expect(parts[1]).toMatchObject({ placeholder: true, name: 'action', type: 'enum', choices: ['start', 'stop'] })
    expect(parts[2]).toMatchObject({ name: 'unit', type: 'string' })
    expect(parts[3]).toMatchObject({ name: 'path', type: 'path' })
    expect(parts[4]).toMatchObject({ name: 'path2' })
  })
})

describe('checkValue', () => {
  it('checks each type and blocks option injection everywhere', () => {
    expect(checkValue(ph('x {s:string}', 1), 'nginx')).toBe('')
    expect(checkValue(ph('x {s:string}', 1), 'a;b')).toMatch(/";" isn't allowed/)
    expect(checkValue(ph('x {n:int}', 1), '50')).toBe('')
    expect(checkValue(ph('x {n:int}', 1), 'fifty')).toMatch(/whole number/)
    expect(checkValue(ph('x {path}', 1), '/var/../etc')).toMatch(/".." is blocked/)
    expect(checkValue(ph('x {path}', 1), 'var/log')).toMatch(/absolute path/)
    expect(checkValue(ph('x {t:text}', 1), '$(cat /etc/passwd)')).toBe('')
    expect(checkValue(ph('x {a:on|off}', 1), 'mask')).toMatch(/Must be one of: on, off/)
    expect(checkValue(ph('x {t:text}', 1), '--help')).toMatch(/option/)
    expect(checkValue(ph('x {t:text}', 1), '')).toMatch(/Empty/)
  })
})

describe('tokenizeLine / matchLine', () => {
  const parts = parseTemplate('tail -n {lines:int} {path}')

  it('honours quotes and refuses shell syntax outside them', () => {
    expect(tokenizeLine(`echo 'a b' "c\\"d"`)).toEqual({ words: ['echo', 'a b', 'c"d'] })
    expect(tokenizeLine('ls; reboot')).toMatchObject({ error: expect.stringMatching(/";" outside quotes/) })
    expect(tokenizeLine('ls && reboot')).toMatchObject({ error: expect.stringMatching(/"&&"/) })
    expect(tokenizeLine('cat x | grep y')).toMatchObject({ error: expect.stringMatching(/pipe/) })
    expect(tokenizeLine("echo 'open")).toMatchObject({ error: expect.stringMatching(/never closed/) })
  })

  it('matches word by word and returns the program arguments', () => {
    const ok = matchLine(parts, 'tail -n 50 /var/log/syslog')
    expect(ok.ok).toBe(true)
    expect(ok.argv).toEqual(['tail', '-n', '50', '/var/log/syslog'])

    expect(matchLine(parts, 'tail -n fifty /var/log/syslog').reason).toMatch(/^lines: Must be a whole number/)
    expect(matchLine(parts, 'head -n 50 /x').reason).toMatch(/different program than "tail"/)
    expect(matchLine(parts, 'tail -n 50').reason).toMatch(/Too few words/)
    expect(matchLine(parts, 'tail -n 50 /a /b').reason).toMatch(/Too many words/)
    expect(matchLine(parts, '  ').empty).toBe(true)
  })

  it('checks filled-in values the same way', () => {
    expect(matchValues(parts, { 2: '10', 3: '/var/log/x' })).toMatchObject({ ok: true, argv: ['tail', '-n', '10', '/var/log/x'] })
    expect(matchValues(parts, { 2: '10', 3: '' }).reason).toMatch(/^path: Empty/)
  })

  it('every example line behaves as labelled', () => {
    for (const template of [
      'systemctl {action:start|stop|restart} {unit:string}',
      'df -h',
      'grep -i {pattern:text}',
      parts.map((p) => p.word).join(' '),
    ]) {
      const tpl = parseTemplate(template)
      for (const ex of exampleLines(tpl)) expect(matchLine(tpl, ex.line).ok, `${template}: ${ex.label}`).toBe(ex.ok)
    }
  })
})

describe('templateRules', () => {
  const state = (template: string) =>
    Object.fromEntries(templateRules(template, commandDb.commands).map((r) => [r.code, r.state]))

  it('is idle while empty and passes a clean template', () => {
    resetCommandMock()
    expect(new Set(Object.values(state('')))).toEqual(new Set(['idle']))
    expect(new Set(Object.values(state('journalctl -u {unit:string} -n {lines:int} --no-pager')))).toEqual(new Set(['pass']))
  })

  it('fails the dangerous shapes and warns on code runners', () => {
    expect(state('{prog:string} -h').V1).toBe('fail')
    expect(state('ls ; reboot').V3).toBe('fail')
    expect(state('tail --lines={n:int}').V4).toBe('fail')
    expect(state('ls {x:float}').V5).toBe('fail')
    expect(state('svc {a:start}').V5).toBe('fail')
    expect(state('svc {a:start|start}').V6).toBe('fail')
    expect(state('svc {a:start|-x}').V6).toBe('fail')
    expect(state('vim {path}').V7).toBe('fail')
    expect(state('top').V7).toBe('fail')
    expect(state('top -b').V7).toBe('pass')
    expect(state('python3 {t:text}').V8).toBe('warn')
    expect(state('df   -h').V9).toBe('fail')
  })
})
