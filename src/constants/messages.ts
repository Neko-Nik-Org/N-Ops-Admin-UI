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

/** Messages shown in the UI, e.g. on disabled buttons, that more than one page uses. */

/** Shown on edit / delete controls for the signed-in user's own row. */
export const NOT_SELF = 'Use your Profile and Security pages (in the profile menu) to change your own account.'

/** Shown on edit / delete buttons for a role wider than the signed-in user's own access. */
export const OUT_OF_SCOPE = 'This role has permissions or tags your own role lacks, so you can’t change it.'

/** Shown on a disabled Edit button. */
export const NO_ROLE_EDIT = 'Editing roles needs the “Edit roles” permission (user:role:edit), which your role doesn’t have.'

/** Shown on a disabled Edit button. */
export const NO_POLICY_EDIT =
  'Editing access policies needs the “Edit access policies” permission (policy:ar:edit), which your role doesn’t have.'
