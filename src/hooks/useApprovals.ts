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

/** React Query hooks for approval requests. Deciding refreshes the list and the admin audit log. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { approveRequest, denyRequest, listApprovals } from '@/api/approvals'

const KEY = ['approvals'] as const

/** Every request; re-read each 30 s so ones that expire or get decided elsewhere move along. */
export const useApprovals = () => useQuery({ queryKey: KEY, queryFn: listApprovals, refetchInterval: 30_000 })

const useDecision = <A>(fn: (args: A) => Promise<unknown>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () =>
      Promise.all([queryClient.invalidateQueries({ queryKey: KEY }), queryClient.invalidateQueries({ queryKey: ['admin'] })]),
  })
}

export const useApproveRequest = () => useDecision((approvalId: number) => approveRequest(approvalId))

export const useDenyRequest = () =>
  useDecision(({ approvalId, note }: { approvalId: number; note?: string }) => denyRequest(approvalId, note))
