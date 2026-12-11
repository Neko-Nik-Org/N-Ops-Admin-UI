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

/** React Query hooks for N-Ops Calls: people, groups, ongoing calls and broadcasts. */

import { useMutation, useQuery } from '@tanstack/react-query'
import {
  getGuestBroadcast,
  joinAsGuest,
  panicCallsLeft,
  listBroadcasts,
  listCallGroups,
  listCallPeople,
  listOngoingCalls,
  sendPanicCall,
} from '@/api/calls'
import { SHOW_GO_LIVE } from '@/constants/calls'
import type { PanicInput } from '@/types/call'

const KEYS = {
  people: ['calls', 'people'] as const,
  groups: ['calls', 'groups'] as const,
  ongoing: ['calls', 'ongoing'] as const,
  broadcasts: ['calls', 'broadcasts'] as const,
}

export const useCallPeople = () => useQuery({ queryKey: KEYS.people, queryFn: listCallPeople, staleTime: 60_000 })
export const useCallGroups = () => useQuery({ queryKey: KEYS.groups, queryFn: listCallGroups, staleTime: 60_000 })
export const useOngoingCalls = () => useQuery({ queryKey: KEYS.ongoing, queryFn: listOngoingCalls })
export const useBroadcasts = () => useQuery({ queryKey: KEYS.broadcasts, queryFn: listBroadcasts })

/** Calls and broadcasts you can join right now (the sidebar's badge). */
export const useJoinableCount = () => {
  const { data: ongoing } = useOngoingCalls()
  const { data: broadcasts } = useBroadcasts()
  // live broadcasts count only while Go live (and the panel's Live tab) is shown
  const live = SHOW_GO_LIVE ? (broadcasts?.filter((b) => b.state === 'live').length ?? 0) : 0
  return (ongoing?.length ?? 0) + live
}

export const useSendPanicCall = () =>
  useMutation({
    mutationFn: (input: PanicInput) => sendPanicCall(input),
  })

/** Panic calls you can still send this hour (3 an hour per person). */
export const usePanicCallsLeft = () => panicCallsLeft()

/** The public guest page's broadcast, by its link code; null when the link has ended. */
export const useGuestBroadcast = (code: string) =>
  useQuery({ queryKey: ['live', code], queryFn: () => getGuestBroadcast(code), retry: false })

export const useJoinAsGuest = () =>
  useMutation({
    mutationFn: ({ code, name, password }: { code: string; name: string; password: string }) => joinAsGuest(code, name, password),
  })
