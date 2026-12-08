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
/**
 * A small in-memory `/command-template/*` backend for page tests, on top of the mocked apiClient.
 * Call it after `serveLiveReads()`: requests it doesn't know fall through to what was set before.
 * It behaves like the Main API: the list is sorted by template and paged, create answers with no
 * body, and a duplicate template fails with a bare E112.
 */

import { api } from './testUtils'
import type { AxiosRequestConfig } from 'axios'
import { ApiError } from '@/utils/apiError'
import type { Command } from '@/types/command'

const ROWS: Array<[string, string, boolean?]> = [
  ['ls -la {path}', 'List a folder'],
  ['df -h', 'Disk usage'],
  ['free -m', 'Memory usage'],
  ['uptime', 'Uptime and load average'],
  ['tail -n {lines:int} {path}', 'Last lines of a file'],
  ['tail -f {path}', 'Follow a file live', true],
  ['systemctl status {unit:string}', 'Is a service running?'],
  ['systemctl {action:start|stop|restart} {unit:string}', 'Start, stop or restart a service'],
  ['journalctl -u {unit:string} -n {lines:int}', 'Recent logs of a service'],
  ['grep -i {pattern:text}', 'Filter text, for use after a pipe'],
  ['postsuper -d {queue_id:string}', 'Delete one mail from the Postfix queue'],
  ['php /var/www/artisan cache:clear', 'Clear the Laravel app cache'],
  ['redis-cli SET {key:string} {value:text}', 'Set a Redis key to a value'],
]

/** The sample library, ids 1–13 (the server policy mock refers to them). */
export const sampleCommands = (): Command[] =>
  ROWS.map(([template, description, streaming = false], i) => ({ commandId: i + 1, template, description, streaming }))

type Body = { template: string; description: string; is_streaming: boolean }

const toRaw = (c: Command) => ({
  command_id: c.commandId,
  organization_id: 'org-1',
  template: c.template,
  description: c.description,
  is_streaming: c.streaming,
})

/** Serves the command-template endpoints from a fresh copy of the sample library, and returns that store. */
export const serveCommands = (initial: Command[] = sampleCommands()): Command[] => {
  const commands = initial
  let nextId = 100

  const get = api.get.getMockImplementation()
  api.get.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
    if (url === '/command-template/list') {
      const p = (config?.params ?? {}) as Record<string, unknown>
      const offset = Number(p.offset ?? 0)
      const limit = Number(p.limit ?? commands.length)
      const sorted = [...commands].sort((a, b) =>
        p.sort_ascending === false ? b.template.localeCompare(a.template) : a.template.localeCompare(b.template),
      )
      return { data: sorted.slice(offset, offset + limit).map(toRaw) }
    }
    return get?.(url, config)
  })

  const post = api.post.getMockImplementation()
  api.post.mockImplementation(async (url: string, data?: unknown, config?: AxiosRequestConfig) => {
    if (url === '/command-template/create') {
      const b = data as Body
      if (commands.some((c) => c.template === b.template)) throw new ApiError('SQL Database error', 422, 'E112')
      commands.push({ commandId: nextId++, template: b.template, description: b.description, streaming: b.is_streaming })
      return { status: 201, data: '' }
    }
    return post?.(url, data, config)
  })

  const put = api.put.getMockImplementation()
  api.put.mockImplementation(async (url: string, data?: unknown, config?: AxiosRequestConfig) => {
    if (url.startsWith('/command-template/update/')) {
      const c = commands.find((x) => x.commandId === Number(url.split('/').pop()))
      if (!c) return { status: 406, data: 'Failed to update command template' }
      const b = data as Body
      Object.assign(c, { template: b.template, description: b.description, streaming: b.is_streaming })
      return { data: '' }
    }
    return put?.(url, data, config)
  })

  const del = api.delete.getMockImplementation()
  api.delete.mockImplementation(async (url: string, config?: AxiosRequestConfig) => {
    if (url.startsWith('/command-template/delete/')) {
      const i = commands.findIndex((x) => x.commandId === Number(url.split('/').pop()))
      if (i < 0) throw new ApiError('Command template not found, it may have already been deleted', 404)
      commands.splice(i, 1)
      return { data: '' }
    }
    return del?.(url, config)
  })

  return commands
}
