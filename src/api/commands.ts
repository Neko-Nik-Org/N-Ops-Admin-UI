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

/** MOCK: no backend endpoint yet */
/**
 * Command library: list, add, describe and archive commands. Mock until `/command/*` exists in the
 * API; every function here is what the UI will call, so swapping in real requests later doesn't
 * touch pages.
 */

import { db as adminDb, recordAudit } from '@/data/mockAdmin'
import { clone, mockDelay, notFound } from '@/data/mockBackend'
import { commandDb } from '@/data/mockCommands'
import type { Command, CommandInput } from '@/types/command'
import { DESCRIPTION_MAX_LENGTH, normaliseTemplate, templateRules } from '@/utils/commandTemplate'

const findCommand = (commandId: number) => commandDb.commands.find((c) => c.commandId === commandId) ?? notFound('command')

/** Future: `GET /command/list`. N-Ops defaults first, then custom ones, each in the order added. */
export const listCommands = async (): Promise<Command[]> => {
  await mockDelay()
  return clone(commandDb.commands)
}

/**
 * Future: `POST /command/create`. The server repeats the template checks; failing ones are refused
 * (warnings are the admin's call, confirmed in the form).
 */
export const createCommand = async (input: CommandInput): Promise<Command> => {
  await mockDelay()
  const failing = templateRules(input.template, commandDb.commands).find((r) => r.state === 'fail')
  if (failing) throw new Error(failing.message)
  if (!input.description.trim()) throw new Error('Add a short description.')
  if (input.description.trim().length > DESCRIPTION_MAX_LENGTH)
    throw new Error(`The description is too long: ${DESCRIPTION_MAX_LENGTH} characters at most.`)
  const command: Command = {
    commandId: commandDb.nextId++,
    template: normaliseTemplate(input.template),
    description: input.description.trim(),
    source: 'custom',
    streaming: input.streaming,
    archived: false,
    createdBy: adminDb.users[0]!.displayName,
  }
  commandDb.commands.push(command)
  recordAudit('command.create', 'command', command.template)
  return clone(command)
}

/** Future: `PATCH /command/{id}`. Only a custom, active command's description can change; the template is locked. */
export const updateCommandDescription = async (commandId: number, description: string): Promise<Command> => {
  await mockDelay()
  const c = findCommand(commandId)
  if (c.source !== 'custom' || c.archived) throw new Error("This command can't be changed.")
  if (!description.trim()) throw new Error('The description is required.')
  if (description.trim().length > DESCRIPTION_MAX_LENGTH)
    throw new Error(`The description is too long: ${DESCRIPTION_MAX_LENGTH} characters at most.`)
  c.description = description.trim()
  recordAudit('command.update', 'command', c.template, 'Description changed')
  return clone(c)
}

/** Future: `POST /command/{id}/archive`. It stops matching on every server; policies keep the row. */
export const archiveCommand = async (commandId: number): Promise<Command> => {
  await mockDelay()
  const c = findCommand(commandId)
  if (c.source !== 'custom') throw new Error("N-Ops defaults can't be archived.")
  c.archived = true
  recordAudit('command.archive', 'command', c.template)
  return clone(c)
}
