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
 * In-memory mock of the Command library API. The API has the `command` table but no endpoints yet,
 * so `api/commands.ts` calls this. Changes are kept until reload.
 */

import type { Command } from '@/types/command'

const nops = (commandId: number, template: string, description: string, extra: Partial<Command> = {}): Command => ({
  commandId,
  template,
  description,
  source: 'nops',
  streaming: false,
  archived: false,
  ...extra,
})

const custom = (commandId: number, template: string, description: string): Command => ({
  commandId,
  template,
  description,
  source: 'custom',
  streaming: false,
  archived: false,
  createdBy: 'Neko Nik',
})

const seed = (): Command[] => [
  nops(1, 'ls -la {path}', 'List a folder'),
  nops(2, 'df -h', 'Disk usage'),
  nops(3, 'free -m', 'Memory usage'),
  nops(4, 'uptime', 'Uptime and load average'),
  nops(5, 'tail -n {lines:int} {path}', 'Last lines of a file'),
  nops(6, 'tail -f {path}', 'Follow a file live', { streaming: true }),
  nops(7, 'systemctl status {unit:string}', 'Is a service running?'),
  nops(8, 'systemctl {action:start|stop|restart} {unit:string}', 'Start, stop or restart a service'),
  nops(9, 'journalctl -u {unit:string} -n {lines:int}', 'Recent logs of a service'),
  nops(10, 'grep -i {pattern:text}', 'Filter text, for use after a pipe'),
  custom(11, 'postsuper -d {queue_id:string}', 'Delete one mail from the Postfix queue'),
  custom(12, 'php /var/www/artisan cache:clear', 'Clear the Laravel app cache'),
  custom(13, 'redis-cli SET {key:string} {value:text}', 'Set a Redis key to a value'),
]

interface CommandState {
  commands: Command[]
  nextId: number
}

const createState = (): CommandState => ({ commands: seed(), nextId: 100 })

/** The live command mock. Mutated by api/commands.ts. */
export let commandDb: CommandState = createState()

/** Fresh seed data; tests call this so each one starts from the same state. */
export const resetCommandMock = () => {
  commandDb = createState()
}
