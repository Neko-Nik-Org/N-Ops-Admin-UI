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
import { NEW_POLICY_BASE, POLICY_ROLE_PROFILES, serverPolicyDb } from '@/data/mockServerPolicies'
import type {
  PolicyRoleProfile,
  ServerPolicy,
  ServerPolicyBasics,
  ServerPolicyInput,
  ServerPolicySettings,
} from '@/types/serverPolicy'
import { applyPreset, checkFileUser, checkPolicyName, policyIssues } from '@/utils/serverPolicy'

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
  const issue = policyIssues(settings)[0]
  if (issue) throw new Error(issue.message)
  Object.assign(p, clone(settings), {
    fileUser: settings.fileUser.trim(),
    updatedAt: new Date().toISOString(),
    updatedBy: adminDb.users[0]!.displayName,
  })
  recordAudit('server_policy.update', 'server_policy', p.name)
  return clone(p)
}

/** Future: `POST /server-policy`. A new policy starts from a preset with no library commands ticked. */
export const createServerPolicy = async (input: ServerPolicyInput): Promise<ServerPolicy> => {
  await mockDelay()
  const error = checkPolicyName(input.name, serverPolicyDb.policies) || checkFileUser(input.fileUser)
  if (error) throw new Error(error)
  if (!Number.isInteger(input.tagId) || input.tagId <= 0) throw new Error('Pick a tag.')
  const policy: ServerPolicy = {
    ...applyPreset({ ...clone(NEW_POLICY_BASE), fileUser: input.fileUser.trim() }, input.preset),
    policyId: serverPolicyDb.nextId++,
    name: input.name.trim(),
    tagId: input.tagId,
    servers: [],
    updatedAt: new Date().toISOString(),
    updatedBy: adminDb.users[0]!.displayName,
  }
  serverPolicyDb.policies.push(policy)
  recordAudit('server_policy.create', 'server_policy', policy.name)
  return clone(policy)
}

/** Future: `PATCH /server-policy/{id}`. Renames a policy or moves it to another tag. */
export const updateServerPolicyBasics = async (policyId: number, basics: ServerPolicyBasics): Promise<ServerPolicy> => {
  await mockDelay()
  const p = findPolicy(policyId)
  const error = checkPolicyName(basics.name, serverPolicyDb.policies, policyId)
  if (error) throw new Error(error)
  if (!Number.isInteger(basics.tagId) || basics.tagId <= 0) throw new Error('Pick a tag.')
  const changes = [p.name !== basics.name.trim() && `Renamed from ${p.name}`, p.tagId !== basics.tagId && 'Tag changed']
  Object.assign(p, {
    name: basics.name.trim(),
    tagId: basics.tagId,
    updatedAt: new Date().toISOString(),
    updatedBy: adminDb.users[0]!.displayName,
  })
  recordAudit('server_policy.update', 'server_policy', p.name, changes.filter(Boolean).join(', '))
  return clone(p)
}

/**
 * Future: `DELETE /server-policy/{id}`. Refused while servers use it: in the schema a server's
 * policy is required and deleting the policy would delete those servers with it.
 */
export const deleteServerPolicy = async (policyId: number): Promise<void> => {
  await mockDelay()
  const p = findPolicy(policyId)
  if (p.servers.length)
    throw new Error(
      `${p.name} is used by ${p.servers.length} server${p.servers.length === 1 ? '' : 's'}. Move them to another policy first.`,
    )
  serverPolicyDb.policies = serverPolicyDb.policies.filter((x) => x.policyId !== policyId)
  recordAudit('server_policy.delete', 'server_policy', p.name)
}

/** Roles with their server permissions, for "Preview as a role". Future: part of `/role/list`. */
export const listPolicyRoleProfiles = async (): Promise<PolicyRoleProfile[]> => {
  await mockDelay()
  return clone([...POLICY_ROLE_PROFILES])
}
