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
/** Tests for src/api/serverPolicies.ts (`/policy/server-access/*`). */

import { describe, expect, it } from 'vitest'
import {
  createServerPolicy,
  getServerPolicy,
  getServerPolicyCommands,
  listServerPolicies,
  updateServerPolicyInfo,
} from '@/api/serverPolicies'
import { applyPreset } from '@/utils/serverPolicy'
import { ApiError } from '@/utils/apiError'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { api } from '../testUtils'

const T = '2026-12-01T00:00:00Z'

describe('server policies api', () => {
  it('sorts the list by name', async () => {
    api.get.mockResolvedValueOnce({
      data: [
        { policy_id: 2, policy_name: 'zeta', policy_description: null, created_at: T, updated_at: T },
        { policy_id: 1, policy_name: 'alpha', policy_description: 'x', created_at: T, updated_at: T },
      ],
    })
    expect((await listServerPolicies()).map((p) => [p.name, p.description])).toEqual([
      ['alpha', 'x'],
      ['zeta', ''],
    ])
  })

  it('reads missing or unknown module values as off, never as more access', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        policy_id: 5,
        policy_name: 'odd',
        policy_description: '',
        command_execution_policy_mode: 'SOMETHING_NEW',
        interactive_shell_policy: { interactive_shell_access: 'MAYBE' },
        server_metrics_policy: null,
        file_system_access_policy: { browse_folders: 'ALLOWED', allowed_folder_paths: ['/srv', 3] },
        server_logs_access_policy: {},
        created_at: T,
        updated_at: T,
      },
    })
    const p = await getServerPolicy(5)
    expect(p).toMatchObject({ commandMode: 'block', ssh: false, metrics: false, folders: ['/srv'], logPaths: [] })
    expect(p.actions['files.browse_folders']).toBe('allowed')
    expect(p.actions['files.delete_files']).toBe('off')
    expect(p.actions['containers.exec_into_container']).toBe('off')
  })

  it('reads the command mode in either spelling', async () => {
    const raw = (mode: string) => ({
      data: {
        policy_id: 1,
        policy_name: 'p',
        policy_description: '',
        command_execution_policy_mode: mode,
        created_at: T,
        updated_at: T,
      },
    })
    api.get.mockResolvedValueOnce(raw('Selective')).mockResolvedValueOnce(raw('ALLOW_ALL'))
    expect((await getServerPolicy(1)).commandMode).toBe('selected')
    expect((await getServerPolicy(1)).commandMode).toBe('all')
  })

  it('treats a 404 for the commands as none, and for the policy as gone', async () => {
    api.get.mockRejectedValueOnce(new ApiError('Not Found', 404))
    expect(await getServerPolicyCommands(1)).toEqual({})
    api.get.mockRejectedValueOnce(new ApiError('Not Found', 404))
    await expect(getServerPolicy(1)).rejects.toThrow('That policy no longer exists.')
  })

  it('sends command rules only under "Selected", as the API keeps them only there', async () => {
    const settings: ServerPolicySettings = applyPreset(
      {
        actions: {},
        commandMode: 'all',
        commands: { 1: { allow: true, approval: false }, 2: { allow: true, approval: true } },
        ssh: false,
        sshApproval: false,
        metrics: true,
        folders: ['/srv'],
        logPaths: [],
      },
      'readonly',
      { commands: false },
    )
    api.post.mockResolvedValueOnce({ data: 7 })
    expect(await createServerPolicy({ name: 'p', description: '', settings: { ...settings, commandMode: 'all' } }, [])).toBe(7)
    expect(api.post.mock.calls[0]![1]).toMatchObject({
      command_execution_policy_mode: 'ALLOW_ALL',
      command_template_associations: [],
    })
  })

  it('renames with the field names the API takes, and checks the name first', async () => {
    const others = [{ policyId: 2, name: 'taken', description: '', createdAt: T, updatedAt: T }]
    await expect(updateServerPolicyInfo(1, { name: 'Taken', description: '' }, others)).rejects.toThrow(/already exists/)
    expect(api.patch).not.toHaveBeenCalled()
    api.patch.mockResolvedValueOnce({ data: undefined })
    await updateServerPolicyInfo(1, { name: ' new-name ', description: ' Why ' }, others)
    expect(api.patch).toHaveBeenCalledWith('/policy/server-access/update/info/1', { policy_name: 'new-name', description: 'Why' })
  })
})
