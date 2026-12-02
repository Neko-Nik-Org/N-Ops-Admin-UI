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

/** React Query hooks for the Command library. Every change refreshes the library and the admin audit log. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { archiveCommand, createCommand, listCommands, updateCommandDescription } from '@/api/commands'
import type { CommandInput } from '@/types/command'

const KEYS = { all: ['commands'] as const }

const useCommandMutation = <V, R>(fn: (vars: V) => Promise<R>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: KEYS.all }),
        queryClient.invalidateQueries({ queryKey: ['admin'] }),
      ]),
  })
}

export const useCommands = () => useQuery({ queryKey: KEYS.all, queryFn: listCommands })

export const useCreateCommand = () => useCommandMutation((input: CommandInput) => createCommand(input))

export const useUpdateCommandDescription = () =>
  useCommandMutation(({ commandId, description }: { commandId: number; description: string }) =>
    updateCommandDescription(commandId, description),
  )

export const useArchiveCommand = () => useCommandMutation((commandId: number) => archiveCommand(commandId))
