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
 * In-memory mock of the Server policy API. The API has the `server_policy` tables but no endpoints
 * yet, so `api/serverPolicies.ts` calls this. Changes are kept until reload.
 *
 * Tag ids follow the other mocks: 1 production, 2 staging, 3 development, 4 internal.
 * Command ids follow the Command library mock.
 */

import moment from 'moment'
import type { PolicyRoleProfile, ServerPolicy, ServerPolicySettings } from '@/types/serverPolicy'
import { applyPreset } from '@/utils/serverPolicy'

/** Ticked commands for a "selected" policy: the read-only ones, plus risky ones with approval. */
const DEFAULT_SELECTION: ServerPolicySettings['commands'] = {
  1: { allow: true, approval: false },
  2: { allow: true, approval: false },
  3: { allow: true, approval: false },
  4: { allow: true, approval: false },
  5: { allow: true, approval: false },
  7: { allow: true, approval: false },
  8: { allow: true, approval: true },
  9: { allow: true, approval: false },
  10: { allow: true, approval: false },
  11: { allow: true, approval: true },
}

const blank: ServerPolicySettings = {
  actions: {},
  commandMode: 'block',
  commands: DEFAULT_SELECTION,
  ssh: false,
  sshApproval: false,
  metrics: true,
  fileUser: 'deploy',
  folders: ['/var/www', '/srv', '/home', '/var/log'],
  logPaths: ['/var/log'],
}

const seed = (): ServerPolicy[] => [
  {
    ...applyPreset(structuredClone(blank), 'standard'),
    policyId: 1,
    name: 'prod-strict',
    tagId: 1,
    servers: ['prod-web-01', 'prod-web-02', 'prod-db-01'],
    updatedAt: moment().subtract(2, 'days').toISOString(),
    updatedBy: 'Neko Nik',
  },
  {
    ...applyPreset(structuredClone({ ...blank, folders: ['/var/www', '/srv'] }), 'full'),
    policyId: 2,
    name: 'staging-open',
    tagId: 2,
    servers: ['web-staging-01', 'api-staging-01'],
    updatedAt: moment().subtract(9, 'days').toISOString(),
    updatedBy: 'Priya Rao',
  },
  {
    ...applyPreset(structuredClone({ ...blank, fileUser: 'monitor', folders: ['/var/log'] }), 'readonly'),
    policyId: 3,
    name: 'internal-readonly',
    tagId: 4,
    servers: ['monitor-01'],
    updatedAt: moment().subtract(1, 'month').toISOString(),
    updatedBy: 'Neko Nik',
  },
]

/** Role profiles for "Preview as a role" (roles don't carry server permissions in the API yet). */
export const POLICY_ROLE_PROFILES: readonly PolicyRoleProfile[] = [
  {
    roleId: 1,
    name: 'Admin',
    tagIds: [],
    linuxUsers: ['deploy', 'root'],
    levels: {
      commands: 'manage',
      ssh: 'manage',
      metrics: 'view',
      files: 'manage',
      logs: 'view',
      processes: 'manage',
      services: 'manage',
      cron: 'manage',
      firewall: 'manage',
      sshkeys: 'manage',
      containers: 'manage',
    },
  },
  {
    roleId: 2,
    name: 'Support',
    tagIds: [1],
    linuxUsers: ['deploy'],
    levels: {
      commands: 'manage',
      ssh: 'none',
      metrics: 'view',
      files: 'manage',
      logs: 'view',
      processes: 'view',
      services: 'manage',
      cron: 'view',
      firewall: 'view',
      sshkeys: 'none',
      containers: 'manage',
    },
  },
  {
    roleId: 3,
    name: 'Intern',
    tagIds: [2],
    linuxUsers: ['deploy'],
    levels: {
      commands: 'none',
      ssh: 'none',
      metrics: 'view',
      files: 'view',
      logs: 'view',
      processes: 'view',
      services: 'view',
      cron: 'none',
      firewall: 'none',
      sshkeys: 'none',
      containers: 'view',
    },
  },
]

/** Settings a new policy starts with, before its preset is applied: no commands ticked, common folders. */
export const NEW_POLICY_BASE: ServerPolicySettings = {
  actions: {},
  commandMode: 'block',
  commands: {},
  ssh: false,
  sshApproval: false,
  metrics: true,
  fileUser: '',
  folders: ['/var/www', '/srv', '/home', '/var/log'],
  logPaths: ['/var/log'],
}

interface ServerPolicyState {
  policies: ServerPolicy[]
  nextId: number
}

const createState = (): ServerPolicyState => ({ policies: seed(), nextId: 100 })

/** The live server policy mock. Mutated by api/serverPolicies.ts. */
export let serverPolicyDb: ServerPolicyState = createState()

/** Fresh seed data; tests call this so each one starts from the same state. */
export const resetServerPolicyMock = () => {
  serverPolicyDb = createState()
}
