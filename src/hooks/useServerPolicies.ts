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

/** React Query hooks for server access policies. Every change refreshes the policies. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createServerPolicy,
  deleteServerPolicy,
  getServerPolicy,
  getServerPolicyCommands,
  listServerPolicies,
  saveServerPolicy,
  updateServerPolicyInfo,
} from '@/api/serverPolicies'
import type {
  ServerPolicyInfo,
  ServerPolicyInput,
  ServerPolicyModules,
  ServerPolicySettings,
  ServerPolicySummary,
} from '@/types/serverPolicy'

/** A policy's settings; without `commandMode` and `commands` when those couldn't be read. */
type Settings = ServerPolicyModules & Partial<ServerPolicySettings>

const KEYS = {
  all: ['serverPolicies'] as const,
  list: ['serverPolicies', 'list'] as const,
  detail: (id: number) => ['serverPolicies', 'detail', id] as const,
  commands: (id: number) => ['serverPolicies', 'commands', id] as const,
}

export const useServerPolicies = () => useQuery({ queryKey: KEYS.list, queryFn: listServerPolicies })

export const useServerPolicy = (policyId: number) =>
  useQuery({ queryKey: KEYS.detail(policyId), queryFn: () => getServerPolicy(policyId), enabled: Number.isFinite(policyId) })

/** The policy's per-command rules, loaded apart from the policy. */
export const useServerPolicyCommands = (policyId: number) =>
  useQuery({
    queryKey: KEYS.commands(policyId),
    queryFn: () => getServerPolicyCommands(policyId),
    enabled: Number.isFinite(policyId),
  })

const useInvalidate = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: KEYS.all })
}

export const useSaveServerPolicy = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ policyId, saved, draft }: { policyId: number; saved: Settings; draft: Settings }) =>
      saveServerPolicy(policyId, saved, draft),
    // a failure part-way may still have saved some parts
    onSettled: invalidate,
  })
}

export const useCreateServerPolicy = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({ input, others }: { input: ServerPolicyInput; others: readonly ServerPolicySummary[] }) =>
      createServerPolicy(input, others),
    onSuccess: invalidate,
  })
}

export const useUpdateServerPolicyInfo = () => {
  const invalidate = useInvalidate()
  return useMutation({
    mutationFn: ({
      policyId,
      info,
      others,
    }: {
      policyId: number
      info: ServerPolicyInfo
      others: readonly ServerPolicySummary[]
    }) => updateServerPolicyInfo(policyId, info, others),
    onSuccess: invalidate,
  })
}

export const useDeleteServerPolicy = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteServerPolicy,
    // only the list: refetching the open detail page would just 404 before it navigates away
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.list }),
  })
}
