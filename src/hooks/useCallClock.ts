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

/** Call clocks: seconds since a moment, ticking every second, and the same as mm:ss. */

import { useEffect, useState } from 'react'

/** Whole seconds since `from` (ms since epoch), updated every second; 0 while `from` is null. */
export const useElapsed = (from: number | null) => {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (from === null) return
    const t = setInterval(() => setNow(Date.now()), 1_000)
    return () => clearInterval(t)
  }, [from])
  return from === null ? 0 : Math.max(0, Math.floor((now - from) / 1_000))
}

/** mm:ss (or h:mm:ss) since `from`. */
export const useCallClock = (from: number | null) => {
  const s = useElapsed(from)
  const h = Math.floor(s / 3600)
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0')
  const ss = String(s % 60).padStart(2, '0')
  return h ? `${h}:${mm.padStart(2, '0')}:${ss}` : `${mm}:${ss}`
}
