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

/** The N mark's SVG geometry, shared by the logo and every loader. */

/** The N mark drawn on a 160 × 160 grid: bottom-left → top-left → bottom-right → top-right. */
export const N_PATH = 'M50 110 L50 50 L110 110 L110 50'

/** The four points of the N, in stroke order. */
export const N_NODES = [
  { x: 50, y: 110 },
  { x: 50, y: 50 },
  { x: 110, y: 110 },
  { x: 110, y: 50 },
] as const

/** viewBox that crops tightly around the N (no rounded-square frame). */
export const N_VIEWBOX_TIGHT = '34 34 92 92'
/** viewBox for the full app icon, frame included. */
export const N_VIEWBOX_FRAMED = '0 0 160 160'
