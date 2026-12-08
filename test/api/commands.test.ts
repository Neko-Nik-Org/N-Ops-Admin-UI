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
/** Tests for src/api/commands.ts (`/command-template/*`). */

import { describe, expect, it } from 'vitest'
import { createCommand, deleteCommand, listCommands, updateCommandDescription } from '@/api/commands'
import { ApiError } from '@/utils/apiError'
import { api } from '../testUtils'

const raw = (id: number, template: string, description: string | null = 'Does a thing') => ({
  command_id: id,
  organization_id: 'org-1',
  template,
  description,
  is_streaming: false,
})

describe('commands api', () => {
  it('pages through the list, sorted by template, and reads a missing description as empty', async () => {
    const first = Array.from({ length: 100 }, (_, i) => raw(i + 1, `cmd${i}`))
    api.get.mockResolvedValueOnce({ data: first }).mockResolvedValueOnce({ data: [raw(101, 'zz', null)] })
    const commands = await listCommands()
    expect(commands).toHaveLength(101)
    expect(commands[100]).toEqual({ commandId: 101, template: 'zz', description: '', streaming: false })
    expect(api.get).toHaveBeenLastCalledWith('/command-template/list', {
      params: { sort_ascending: true, limit: 100, offset: 100 },
    })
  })

  it('creates a command and reads it back by its template', async () => {
    api.post.mockResolvedValue({ status: 201, data: '' })
    api.get.mockResolvedValue({ data: [raw(7, 'df -h', 'Disk usage')] })
    await expect(createCommand({ template: ' df   -h ', description: ' Disk usage ', streaming: true })).resolves.toMatchObject({
      commandId: 7,
    })
    expect(api.post).toHaveBeenCalledWith('/command-template/create', {
      template: 'df -h',
      description: 'Disk usage',
      is_streaming: true,
    })
  })

  it('checks the description before calling the API', async () => {
    await expect(createCommand({ template: 'df -h', description: ' ', streaming: false })).rejects.toThrow(
      'Add a short description.',
    )
    expect(api.post).not.toHaveBeenCalled()
  })

  it('words a duplicate (bare E112) and a missing permission', async () => {
    api.post.mockRejectedValueOnce(new ApiError('SQL Database error', 422, 'E112'))
    await expect(createCommand({ template: 'df -h', description: 'Disk', streaming: false })).rejects.toThrow(
      'This template is already in the library.',
    )
    api.post.mockRejectedValueOnce(new ApiError('Insufficient permissions', 403, 'E221'))
    await expect(createCommand({ template: 'df -h', description: 'Disk', streaming: false })).rejects.toThrow(
      'It needs the command_template:create permission.',
    )
  })

  it('updates with the whole command, and deletes by id', async () => {
    api.put.mockResolvedValue({ data: '' })
    await updateCommandDescription(
      { commandId: 3, template: 'tail -f {path}', description: 'Old', streaming: true },
      'Follow a file',
    )
    expect(api.put).toHaveBeenCalledWith('/command-template/update/3', {
      template: 'tail -f {path}',
      description: 'Follow a file',
      is_streaming: true,
    })
    api.delete.mockResolvedValue({ data: '' })
    await deleteCommand(3)
    expect(api.delete).toHaveBeenCalledWith('/command-template/delete/3')
  })
})
