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

/** True once nobody has moved the pointer, touched or typed for `ms`; any of those wakes it again. */

import { useEffect, useState } from 'react'

const WAKE_EVENTS = ['pointermove', 'pointerdown', 'keydown', 'focusin'] as const

export const useIdle = (ms: number) => {
  const [idle, setIdle] = useState(false)
  useEffect(() => {
    let timer = setTimeout(() => setIdle(true), ms)
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = setTimeout(() => setIdle(true), ms)
    }
    WAKE_EVENTS.forEach((e) => window.addEventListener(e, wake))
    return () => {
      clearTimeout(timer)
      WAKE_EVENTS.forEach((e) => window.removeEventListener(e, wake))
    }
  }, [ms])
  return idle
}
