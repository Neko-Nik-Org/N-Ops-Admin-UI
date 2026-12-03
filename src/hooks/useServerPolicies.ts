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

/** React Query hooks for server policies. Saving refreshes the policies and the admin audit log. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createServerPolicy,
  deleteServerPolicy,
  updateServerPolicyBasics,
  getServerPolicy,
  listPolicyRoleProfiles,
  listServerPolicies,
  saveServerPolicy,
} from '@/api/serverPolicies'
import type { ServerPolicyBasics, ServerPolicyInput, ServerPolicySettings } from '@/types/serverPolicy'

const KEYS = {
  all: ['serverPolicies'] as const,
  list: ['serverPolicies', 'list'] as const,
  detail: (id: number) => ['serverPolicies', 'detail', id] as const,
  roles: ['serverPolicies', 'roles'] as const,
}

export const useServerPolicies = () => useQuery({ queryKey: KEYS.list, queryFn: listServerPolicies })

export const useServerPolicy = (policyId: number) =>
  useQuery({ queryKey: KEYS.detail(policyId), queryFn: () => getServerPolicy(policyId), enabled: Number.isFinite(policyId) })

export const usePolicyRoleProfiles = () =>
  useQuery({ queryKey: KEYS.roles, queryFn: listPolicyRoleProfiles, staleTime: Infinity })

export const useSaveServerPolicy = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, settings }: { policyId: number; settings: ServerPolicySettings }) =>
      saveServerPolicy(policyId, settings),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]),
  })
}

export const useCreateServerPolicy = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: ServerPolicyInput) => createServerPolicy(input),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]),
  })
}

export const useUpdateServerPolicyBasics = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ policyId, basics }: { policyId: number; basics: ServerPolicyBasics }) =>
      updateServerPolicyBasics(policyId, basics),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]),
  })
}

export const useDeleteServerPolicy = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deleteServerPolicy,
    // only the list: refetching the open detail page would just 404 before it navigates away
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.list }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]),
  })
}
