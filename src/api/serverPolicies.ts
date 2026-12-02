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
 * Server policies: list, view and save. Mock until `/server-policy/*` exists in the API; every
 * function here is what the UI will call, so swapping in real requests later doesn't touch pages.
 */

import { db as adminDb, recordAudit } from '@/data/mockAdmin'
import { clone, mockDelay, notFound } from '@/data/mockBackend'
import { POLICY_ROLE_PROFILES, serverPolicyDb } from '@/data/mockServerPolicies'
import type { PolicyRoleProfile, ServerPolicy, ServerPolicySettings } from '@/types/serverPolicy'

const findPolicy = (policyId: number) => serverPolicyDb.policies.find((p) => p.policyId === policyId) ?? notFound('policy')

/** Future: `GET /server-policy/list`. */
export const listServerPolicies = async (): Promise<ServerPolicy[]> => {
  await mockDelay()
  return clone(serverPolicyDb.policies)
}

/** Future: `GET /server-policy/{id}`. */
export const getServerPolicy = async (policyId: number): Promise<ServerPolicy> => {
  await mockDelay()
  return clone(findPolicy(policyId))
}

/** Future: `PUT /server-policy/{id}`. Saves every setting at once. */
export const saveServerPolicy = async (policyId: number, settings: ServerPolicySettings): Promise<ServerPolicy> => {
  await mockDelay()
  const p = findPolicy(policyId)
  if (!settings.fileUser.trim()) throw new Error('Set the OS user file actions run as.')
  Object.assign(p, clone(settings), {
    fileUser: settings.fileUser.trim(),
    updatedAt: new Date().toISOString(),
    updatedBy: adminDb.users[0]!.displayName,
  })
  recordAudit('server_policy.update', 'server_policy', p.name)
  return clone(p)
}

/** Roles with their server permissions, for "Preview as a role". Future: part of `/role/list`. */
export const listPolicyRoleProfiles = async (): Promise<PolicyRoleProfile[]> => {
  await mockDelay()
  return clone([...POLICY_ROLE_PROFILES])
}
