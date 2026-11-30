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

/** Workflow constants. */

import type { EdgeHandle, WorkflowNodeType } from '@/types/workflow'

/** Which outgoing handles each node type has. Alert is the end; Ansible only has an error path. */
export const NODE_HANDLES: Readonly<Record<WorkflowNodeType, readonly EdgeHandle[]>> = {
  trigger: ['out'],
  alert: [],
  condition: ['true', 'false'],
  remoteExec: ['out', 'error'],
  ansible: ['error'],
  ai: ['out', 'error'],
  apiCall: ['out', 'error'],
  parser: ['out', 'error'],
}
