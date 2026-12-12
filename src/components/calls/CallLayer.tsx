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
 * Everything Calls draws over the admin, mounted once in the app shell: the simulated other side,
 * the Calls panel, calls ringing you, the call window, focus view or Picture-in-Picture window, panic calls and broadcasts.
 */

import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { AddPeopleDialog } from '@/components/calls/AddPeopleDialog'
import { CallFocusView } from '@/components/calls/CallFocusView'
import { CallsPanel } from '@/components/calls/CallsPanel'
import { CallWindow } from '@/components/calls/CallWindow'
import { GoLiveDialog } from '@/components/calls/GoLiveDialog'
import { IncomingCalls } from '@/components/calls/IncomingCalls'
import { LiveView } from '@/components/calls/LiveView'
import { PanicDialog } from '@/components/calls/PanicDialog'
import { PanicTakeover } from '@/components/calls/PanicTakeover'
import { useCallEngine } from '@/hooks/useCallEngine'
import { activeCallAtom, pipWindowAtom } from '@/store/call'

export const CallLayer = () => {
  useCallEngine()
  const call = useAtomValue(activeCallAtom)
  const [pipWindow, setPipWindow] = useAtom(pipWindowAtom)
  const [adding, setAdding] = useState(false)
  const inPip = call?.view === 'pip'

  // the call ended or came back to the tab: close the Picture-in-Picture window
  useEffect(() => {
    if (pipWindow && !inPip) {
      pipWindow.close()
      setPipWindow(null)
    }
  }, [pipWindow, inPip, setPipWindow])
  return (
    <>
      <CallsPanel />
      <LiveView />
      {call?.view === 'float' && <CallWindow call={call} onAdd={() => setAdding(true)} />}
      {call?.view === 'focus' && <CallFocusView call={call} onAdd={() => setAdding(true)} />}
      {call &&
        inPip &&
        pipWindow &&
        createPortal(<CallWindow call={call} onAdd={() => setAdding(true)} pip />, pipWindow.document.body)}
      {call && <AddPeopleDialog call={call} open={adding} onClose={() => setAdding(false)} />}
      <IncomingCalls />
      <PanicDialog />
      <GoLiveDialog />
      <PanicTakeover />
    </>
  )
}
