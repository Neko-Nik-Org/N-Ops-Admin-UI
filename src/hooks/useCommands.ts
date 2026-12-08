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

/** React Query hooks for the Command library. Every change refreshes the library. */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createCommand, deleteCommand, listCommands, updateCommandDescription } from '@/api/commands'
import type { Command, CommandInput } from '@/types/command'

const KEYS = { all: ['commands'] as const }

const useCommandMutation = <V, R>(fn: (vars: V) => Promise<R>) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: KEYS.all }),
  })
}

export const useCommands = () => useQuery({ queryKey: KEYS.all, queryFn: listCommands })

export const useCreateCommand = () => useCommandMutation((input: CommandInput) => createCommand(input))

export const useUpdateCommandDescription = () =>
  useCommandMutation(({ command, description }: { command: Command; description: string }) =>
    updateCommandDescription(command, description),
  )

export const useDeleteCommand = () => useCommandMutation((commandId: number) => deleteCommand(commandId))
