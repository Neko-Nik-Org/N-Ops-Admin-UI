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
 * Command library (`/command-template/*`): the commands a server policy can allow. Every command
 * belongs to the organization; listing needs no permission, while adding, editing and deleting need
 * `command_template:create`, `:edit` and `:delete`. Templates are unique per organization.
 */

import { apiClient } from '@/api/client'
import { fetchAllPages, PAGE_SIZE } from '@/api/paging'
import type { Command, CommandInput } from '@/types/command'
import { ApiError, errorCode, errorStatus } from '@/utils/apiError'
import { DESCRIPTION_MAX_LENGTH, normaliseTemplate } from '@/utils/commandTemplate'

const BASE = '/command-template'

/** A command as the API sends it (`CommandTemplate`). */
interface RawCommand {
  command_id: number
  template: string
  description: string | null
  is_streaming: boolean
}

const toCommand = (c: RawCommand): Command => ({
  commandId: c.command_id,
  template: c.template,
  description: c.description ?? '',
  streaming: c.is_streaming === true,
})

/** What the create and update endpoints take (`CmdTemplateDto`): always the whole command. */
const toBody = (input: CommandInput) => ({
  template: normaliseTemplate(input.template),
  description: input.description.trim(),
  is_streaming: input.streaming,
})

/** Words a 403 or a bare database error (E112) for people. */
const explain = (error: unknown, action: 'add' | 'edit' | 'delete'): never => {
  if (errorStatus(error) === 403)
    throw new ApiError(
      `Your role can't ${action} commands. It needs the command_template:${action === 'add' ? 'create' : action} permission.`,
      403,
      errorCode(error),
    )
  if (errorCode(error) === 'E112')
    throw new ApiError('This template is already in the library. (E112)', errorStatus(error), 'E112')
  throw error
}

/** Checks the description the way the form does, so a request never fails on it. */
const checkDescription = (description: string) => {
  if (!description.trim()) throw new Error('Add a short description.')
  if (description.trim().length > DESCRIPTION_MAX_LENGTH)
    throw new Error(`The description is too long: ${DESCRIPTION_MAX_LENGTH} characters at most.`)
}

/** `GET /command-template/list` — every command, sorted by template. */
export const listCommands = async (): Promise<Command[]> => {
  const rows = await fetchAllPages(async (offset) => {
    const { data } = await apiClient.get<RawCommand[]>(`${BASE}/list`, {
      params: { sort_ascending: true, limit: PAGE_SIZE, offset },
    })
    return Array.isArray(data) ? data : []
  })
  return rows.map(toCommand)
}

/**
 * `POST /command-template/create` — answers 201 with no body, so the new command is read back from
 * the list by its template (unique per organization).
 */
export const createCommand = async (input: CommandInput): Promise<Command> => {
  checkDescription(input.description)
  const body = toBody(input)
  try {
    await apiClient.post(`${BASE}/create`, body)
  } catch (error) {
    explain(error, 'add')
  }
  const created = (await listCommands()).find((c) => c.template === body.template)
  if (!created) throw new Error('The command was added, but the list did not return it. Refresh to see it.')
  return created
}

/** `PUT /command-template/update/{id}` — replaces the whole command; the library only changes the description. */
export const updateCommandDescription = async (command: Command, description: string): Promise<void> => {
  checkDescription(description)
  try {
    await apiClient.put(`${BASE}/update/${command.commandId}`, toBody({ ...command, description }))
  } catch (error) {
    explain(error, 'edit')
  }
}

/** `DELETE /command-template/delete/{id}` — removes it, and with it every server policy's rule for it. */
export const deleteCommand = async (commandId: number): Promise<void> => {
  try {
    await apiClient.delete(`${BASE}/delete/${commandId}`)
  } catch (error) {
    explain(error, 'delete')
  }
}
