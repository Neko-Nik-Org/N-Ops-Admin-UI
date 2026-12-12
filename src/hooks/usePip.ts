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

/** Pops the call out into a Picture-in-Picture window and back. Closing that window returns the call to the tab. */

import { useAtom, useSetAtom } from 'jotai'
import { activeCallAtom, pipWindowAtom } from '@/store/call'
import type { CallView } from '@/types/call'
import { canPip, openPipWindow } from '@/utils/pip'

export const usePip = () => {
  const [pipWindow, setPipWindow] = useAtom(pipWindowAtom)
  const setActive = useSetAtom(activeCallAtom)

  const popOut = async () => {
    const win = await openPipWindow()
    if (!win) return
    // closed with the window's own X: the call comes back to the tab as the floating window
    win.addEventListener('pagehide', () => {
      setPipWindow(null)
      setActive((c) => (c?.view === 'pip' ? { ...c, view: 'float' } : c))
    })
    setPipWindow(win)
    setActive((c) => (c ? { ...c, view: 'pip' } : c))
  }

  /** Back into the tab as `view`; the CallLayer closes the window once the view changes. */
  const popIn = (view: Exclude<CallView, 'pip'> = 'float') => {
    setActive((c) => (c ? { ...c, view } : c))
    window.focus()
  }

  return { supported: canPip(), popOut, popIn, pipWindow }
}
