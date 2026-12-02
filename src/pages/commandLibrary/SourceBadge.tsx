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

/** "N-Ops default" or "Custom" pill for a command. */

import { Badge } from '@/components/Badge'
import type { CommandSource } from '@/types/command'

export const SourceBadge = ({ source }: { source: CommandSource }) =>
  source === 'nops' ? <Badge>N-Ops default</Badge> : <Badge tone="accent">Custom</Badge>
