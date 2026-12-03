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

/**
 * A role's level on a server module, stored as permissions: None = neither, View = `<module>:read`,
 * Manage = `<module>:read` + `<module>:write` (Command & SSH Access Rules, G2).
 */

import type { RoleModuleLevel } from '@/types/serverPolicy'

/** The level a permission list gives on `module`. Write without read still counts as Manage. */
export const moduleLevel = (permissions: readonly string[], module: string): RoleModuleLevel =>
  permissions.includes(`${module}:write`) ? 'manage' : permissions.includes(`${module}:read`) ? 'view' : 'none'

/** The keys a level stands for. */
export const levelKeys = (module: string, level: RoleModuleLevel): string[] =>
  level === 'manage' ? [`${module}:read`, `${module}:write`] : level === 'view' ? [`${module}:read`] : []

/** `permissions` with `module` set to `level`; other permissions keep their order. */
export const setModuleLevel = (permissions: readonly string[], module: string, level: RoleModuleLevel): string[] => [
  ...permissions.filter((p) => p !== `${module}:read` && p !== `${module}:write`),
  ...levelKeys(module, level),
]
