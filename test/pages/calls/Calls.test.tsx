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

/** Tests for N-Ops Calls on sample data: the Calls page, the panel, calls ringing you, panic calls and going live. */

import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetGuestTries } from '@/api/calls'
import { CallLayer } from '@/components/calls/CallLayer'
import { CallPill, CallsButton } from '@/components/calls/TopbarCalls'
import { SHOW_GO_LIVE, SHOW_PANIC_CALL } from '@/constants/calls'
import { resetCallsMock } from '@/data/mockCalls'
import { activeCallAtom } from '@/store/call'
import { CallsPage } from '@/pages/calls'
import { makeUser, renderWithProviders } from '../../testUtils'

beforeEach(() => {
  resetCallsMock()
  resetGuestTries()
})

const renderCalls = (route = '/calls') =>
  renderWithProviders(
    <>
      <CallPill />
      <CallsButton />
      <CallsPage />
      <CallLayer />
    </>,
    { route, path: '/calls', user: makeUser({ displayName: 'Nik Kumar' }) },
  )

/** The top bar's phone button. */
const callsButton = () => screen.getByRole('button', { name: 'Calls' })
/** The page's Start a call card. */
const start = () => within(screen.getByRole('region', { name: 'Start a call' }))
/** Waits for the page's directory to load. */
const ready = () => start().findByText('Dev Menon')

describe('Calls page', () => {
  it('is a place to start or join a call, with no history or missed calls', async () => {
    renderCalls()
    await ready()
    expect(screen.getByText('Mock data')).toBeInTheDocument()
    const now = within(screen.getByRole('region', { name: 'Happening now' }))
    expect(now.getByText('Infra war-room')).toBeInTheDocument()
    expect(start().getByRole('list', { name: 'Saved groups' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Call history' })).toBeNull()
    expect(screen.queryByText(/missed/i)).toBeNull()
    expect(callsButton()).toHaveAccessibleName('Calls')
  })

  it('hides Go live and Panic call for now', async () => {
    renderCalls()
    await ready()
    expect(screen.queryByRole('button', { name: 'Go live' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Panic call' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Panic call me' })).toBeNull()
    fireEvent.click(callsButton())
    const panel = within(screen.getByRole('dialog', { name: 'Calls' }))
    expect(panel.queryByRole('button', { name: 'Go live' })).toBeNull()
    expect(panel.queryByRole('button', { name: 'Panic call' })).toBeNull()
    expect(panel.queryByRole('tab')).toBeNull()
  })

  it('searches people and groups, and calls a saved group', async () => {
    renderCalls()
    await ready()
    fireEvent.change(start().getByRole('searchbox', { name: 'Search people or groups' }), { target: { value: 'back' } })
    expect(start().queryByText('Dev Menon')).toBeNull()
    fireEvent.click(start().getByRole('button', { name: /^Video call Backend/ }))
    expect(await screen.findByRole('region', { name: 'Backend call' })).toBeInTheDocument()
  })
})

describe('Calls panel and calls', () => {
  it('rings someone from the panel, connects, and ends the call', async () => {
    renderCalls()
    await ready()
    fireEvent.click(callsButton())
    const panel = within(screen.getByRole('dialog', { name: 'Calls' }))
    fireEvent.click(await panel.findByRole('button', { name: 'Audio call Dev Menon' }))

    const call = within(await screen.findByRole('region', { name: 'Call with Dev Menon' }))
    expect(call.getByText('Ringing…')).toBeInTheDocument()
    expect(await call.findByText(/encrypted to your server/)).toBeInTheDocument()

    fireEvent.click(call.getByRole('button', { name: 'Mute microphone' }))
    expect(call.getByRole('button', { name: 'Unmute microphone' })).toBeInTheDocument()

    // minimise to the top-bar pill and back
    fireEvent.click(call.getByRole('button', { name: 'Minimise call' }))
    fireEvent.click(screen.getByRole('button', { name: 'Return' }))
    fireEvent.click(within(screen.getByRole('region', { name: 'Call with Dev Menon' })).getByRole('button', { name: 'End call' }))
    expect(screen.queryByRole('region', { name: 'Call with Dev Menon' })).not.toBeInTheDocument()
  })

  it("doesn't connect someone on Do not disturb", async () => {
    renderCalls()
    await ready()
    fireEvent.click(callsButton())
    const panel = within(screen.getByRole('dialog', { name: 'Calls' }))
    fireEvent.click(await panel.findByRole('button', { name: 'Audio call Meera Iyer' }))
    expect(await screen.findByText(/on Do not disturb/)).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Call with Meera Iyer' })).not.toBeInTheDocument()
  })

  it('joins the ongoing war-room call in the focus view', async () => {
    renderCalls()
    await ready()
    fireEvent.click(callsButton())
    fireEvent.click(await within(screen.getByRole('dialog', { name: 'Calls' })).findByRole('button', { name: 'Join' }))
    const focus = within(await screen.findByRole('region', { name: 'Infra war-room call' }))
    // People / Transcript is a sheet over the video, closed until you open it from the dock
    expect(focus.queryByRole('tab', { name: 'People · 8' })).not.toBeInTheDocument()
    fireEvent.click(focus.getByRole('button', { name: 'People · 8' }))
    expect(focus.getByRole('tab', { name: 'People · 8', selected: true })).toBeInTheDocument()
    expect(focus.getByText('Transcribing · started by Arjun')).toBeInTheDocument()
    expect(focus.getByText('Muted · relayed (TURN)')).toBeInTheDocument()
    expect(focus.getByText('Weak network · audio only')).toBeInTheDocument()
    // captions show who said what
    fireEvent.click(focus.getByRole('button', { name: 'Show captions' }))
    expect(focus.getByRole('button', { name: 'Hide captions' })).toBeInTheDocument()
    // one screen per call: yours takes the stage
    fireEvent.click(focus.getByRole('button', { name: 'Share your screen' }))
    expect(focus.getByText("You're sharing your screen")).toBeInTheDocument()
    fireEvent.click(focus.getAllByRole('button', { name: 'Stop sharing' })[0]!)
    expect(focus.queryByText("You're sharing your screen")).not.toBeInTheDocument()
    fireEvent.click(focus.getByRole('button', { name: 'Back to N-Ops' }))
    expect(await screen.findByRole('region', { name: 'Call with Infra war-room' })).toBeInTheDocument()
  })
  it('shows five people in the filmstrip, and everyone in a grid from "+N"', async () => {
    renderCalls()
    await ready()
    fireEvent.click(callsButton())
    fireEvent.click(await within(screen.getByRole('dialog', { name: 'Calls' })).findByRole('button', { name: 'Join' }))
    const focus = within(await screen.findByRole('region', { name: 'Infra war-room call' }))
    // 8 in the call: Arjun on the stage; the filmstrip is five with you (four of the other six), then "+2"
    expect(focus.getByText('Kabir')).toBeInTheDocument()
    expect(focus.queryByText('Rohan')).not.toBeInTheDocument()
    expect(focus.queryByText('Sara')).not.toBeInTheDocument()
    fireEvent.click(focus.getByRole('button', { name: 'Show everyone (2 more)' }))
    const grid = within(focus.getByRole('list', { name: 'Everyone in the call' }))
    expect(grid.getAllByRole('listitem')).toHaveLength(8)
    expect(grid.getByText('Sara Thomas')).toBeInTheDocument()
    // back to the speaker and the filmstrip
    fireEvent.click(focus.getByRole('button', { name: 'Speaker view' }))
    expect(focus.queryByRole('list', { name: 'Everyone in the call' })).not.toBeInTheDocument()
    expect(focus.getByRole('button', { name: 'Show everyone (2 more)' })).toBeInTheDocument()
  })

  it('asks the sharer to hand over the screen', async () => {
    const { store } = renderCalls()
    await ready()
    fireEvent.click(callsButton())
    fireEvent.click(await within(screen.getByRole('dialog', { name: 'Calls' })).findByRole('button', { name: 'Join' }))
    const focus = within(await screen.findByRole('region', { name: 'Infra war-room call' }))
    act(() => store.set(activeCallAtom, (c) => (c ? { ...c, share: { by: 'dev' } } : c)))
    expect(focus.getByText('Dev Menon is sharing')).toBeInTheDocument()
    fireEvent.click(focus.getByRole('button', { name: 'Ask to share' }))
    expect(focus.getByText(/Asked Dev to hand over the screen/)).toBeInTheDocument()
    expect(await focus.findByText("You're sharing your screen")).toBeInTheDocument()
  })
})

describe('Calls ringing you', () => {
  it('declines with a quick reply and ignores a group call quietly', async () => {
    renderCalls()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Ring me' }))
    const direct = within(screen.getByRole('alertdialog', { name: 'Dev Menon is calling' }))
    fireEvent.click(direct.getByRole('button', { name: 'In a meeting' }))
    expect(await screen.findByText(`Sent to Dev's Inbox: "In a meeting"`)).toBeInTheDocument()
    fireEvent.click(
      within(screen.getByRole('alertdialog', { name: 'Infra war-room group call' })).getByRole('button', { name: 'Ignore' }),
    )
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  })

  it('answers with video', async () => {
    renderCalls()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Ring me' }))
    fireEvent.click(
      within(screen.getByRole('alertdialog', { name: 'Dev Menon is calling' })).getByRole('button', { name: 'Video' }),
    )
    expect(await screen.findByRole('region', { name: 'Call with Dev Menon' })).toBeInTheDocument()
  })

  it.skipIf(!SHOW_PANIC_CALL)('takes over the screen for a panic call; declining needs a reason', async () => {
    renderCalls()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Panic call me' }))
    const takeover = within(screen.getByRole('alertdialog', { name: 'Panic call from Arjun' }))
    expect(takeover.getByText('Arjun needs you now')).toBeInTheDocument()
    fireEvent.click(takeover.getByRole('button', { name: "Can't answer" }))
    fireEvent.click(takeover.getByRole('button', { name: 'Driving' }))
    expect(await screen.findByText('Arjun sees: "Driving"')).toBeInTheDocument()
  })
})

describe.skipIf(!SHOW_PANIC_CALL)('Panic call', () => {
  it('sends only after holding the button, then joins when they answer', async () => {
    renderCalls()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Panic call' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Panic call' }))
    const send = dialog.getByRole('button', { name: /Hold to send panic call/ })
    expect(send).toBeDisabled()
    fireEvent.change(dialog.getByRole('combobox', { name: 'Add someone' }), { target: { value: 'dev' } })
    fireEvent.click(dialog.getByRole('radio', { name: 'Other' }))
    expect(send).toBeDisabled() // Other needs a note
    fireEvent.change(dialog.getByRole('textbox', { name: "What's wrong" }), { target: { value: 'disk full' } })

    // a short tap doesn't send
    fireEvent.pointerDown(send)
    expect(send).toHaveTextContent('Keep holding…')
    fireEvent.pointerUp(send)
    expect(send).toHaveTextContent('Hold to send panic call')

    fireEvent.pointerDown(send)
    const call = await screen.findByRole('region', { name: 'Call with Dev Menon' })
    expect(within(call).getByLabelText('Panic call')).toBeInTheDocument()
  })
})

describe('The floating call window', () => {
  afterEach(() => {
    Reflect.deleteProperty(window, 'documentPictureInPicture')
  })

  /** Starts a call with Dev from the panel and returns its floating window. */
  const startCall = async () => {
    fireEvent.click(callsButton())
    fireEvent.click(
      await within(screen.getByRole('dialog', { name: 'Calls' })).findByRole('button', { name: 'Audio call Dev Menon' }),
    )
    return screen.findByRole('region', { name: 'Call with Dev Menon' })
  }

  it('stays wherever you drop it, kept on the page', async () => {
    const { store } = renderCalls()
    await ready()
    const win = await startCall()
    fireEvent.pointerDown(win, { button: 0, clientX: 20, clientY: 20 })
    fireEvent.pointerMove(win, { clientX: 320, clientY: 220 })
    fireEvent.pointerUp(win, { clientX: 320, clientY: 220 })
    expect(store.get(activeCallAtom)?.position).toEqual({ x: 300, y: 200 })
    expect(win).toHaveStyle({ left: '300px', top: '200px' })
    // dropped past the top-left edge: pulled back onto the page
    fireEvent.pointerDown(win, { button: 0, clientX: 300, clientY: 200 })
    fireEvent.pointerUp(win, { clientX: -50, clientY: -80 })
    expect(store.get(activeCallAtom)?.position).toEqual({ x: 12, y: 12 })
  })

  it("doesn't offer Picture-in-Picture where the browser can't do it", async () => {
    renderCalls()
    await ready()
    const win = within(await startCall())
    expect(win.queryByRole('button', { name: 'Pop out (Picture-in-Picture)' })).not.toBeInTheDocument()
  })

  it('pops out into a Picture-in-Picture window and comes back', async () => {
    // an iframe stands in for the PiP window: a real window with its own document
    const frame = document.createElement('iframe')
    document.body.append(frame)
    const pipWin = frame.contentWindow!
    const pipDoc = pipWin.document
    pipWin.close = vi.fn()
    const requestWindow = vi.fn().mockResolvedValue(pipWin)
    Object.defineProperty(window, 'documentPictureInPicture', { value: { requestWindow }, configurable: true })
    const { store } = renderCalls()
    await ready()
    const win = within(await startCall())
    fireEvent.click(win.getByRole('button', { name: 'Pop out (Picture-in-Picture)' }))

    // the call moves into the PiP window, and the tab keeps a pill to bring it back
    expect(await within(pipDoc.body).findByRole('region', { name: 'Call with Dev Menon' })).toBeInTheDocument()
    expect(requestWindow).toHaveBeenCalledWith({ width: 400, height: 300 })
    expect(store.get(activeCallAtom)?.view).toBe('pip')
    expect(screen.queryByRole('region', { name: 'Call with Dev Menon' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Return' }))
    expect(pipWin.close).toHaveBeenCalled()
    expect(await screen.findByRole('region', { name: 'Call with Dev Menon' })).toBeInTheDocument()
    frame.remove()
  })
})

describe('Broadcasts', () => {
  it.skipIf(!SHOW_GO_LIVE)('sets up a guest broadcast, goes live from backstage and runs the lobby', async () => {
    renderCalls()
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Go live' }))
    const dialog = within(await screen.findByRole('dialog', { name: 'Go live' }))
    fireEvent.click(dialog.getByRole('button', { name: 'Open backstage' }))
    expect(dialog.getByText('Give the broadcast a title.')).toBeInTheDocument()

    fireEvent.change(dialog.getByLabelText('Title'), { target: { value: 'Release v2.5 walkthrough' } })
    fireEvent.click(dialog.getByRole('radio', { name: /Team \+ guests/ }))
    expect(dialog.getByLabelText('Guest password').textContent).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}$/)
    fireEvent.change(dialog.getByRole('spinbutton'), { target: { value: '1500' } })
    expect(dialog.getByText(/above what this server can carry/)).toBeInTheDocument()
    fireEvent.click(dialog.getByRole('radio', { name: 'Audio only' }))
    expect(dialog.queryByText(/above what this server can carry/)).not.toBeInTheDocument()
    fireEvent.click(dialog.getByRole('button', { name: 'Open backstage' }))

    const live = within(await screen.findByRole('region', { name: 'Broadcast: Release v2.5 walkthrough' }))
    expect(live.getByText('BACKSTAGE')).toBeInTheDocument()
    fireEvent.click(live.getByRole('button', { name: 'Go live' }))
    expect(live.getByText(/^LIVE/)).toBeInTheDocument()
    expect(live.getByText('Lobby · 3 waiting')).toBeInTheDocument()
    fireEvent.click(live.getByRole('button', { name: 'Admit all' }))
    expect(live.getByText('Lobby · 0 waiting')).toBeInTheDocument()
    fireEvent.click(live.getAllByRole('button', { name: 'Bring on stage' })[0]!)
    expect(live.getByText('Raised hands · 1')).toBeInTheDocument()
    fireEvent.click(live.getByRole('button', { name: 'End broadcast' }))
    expect(screen.queryByRole('region', { name: /Broadcast:/ })).not.toBeInTheDocument()
    await act(async () => {})
  })

  it.skipIf(!SHOW_GO_LIVE)('watches a live broadcast and votes on questions', async () => {
    renderCalls()
    await ready()
    fireEvent.click(callsButton())
    const panel = within(screen.getByRole('dialog', { name: 'Calls' }))
    fireEvent.click(panel.getByRole('tab', { name: 'live' }))
    fireEvent.click(await panel.findByRole('button', { name: 'Watch' }))
    const live = within(await screen.findByRole('region', { name: /Broadcast: Incident review/ }))
    fireEvent.click(live.getByRole('button', { name: /48 votes/ }))
    expect(live.getByRole('button', { name: /49 votes/ })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(live.getByRole('button', { name: 'Raise hand' }))
    expect(live.getByRole('button', { name: 'Lower hand' })).toBeInTheDocument()
    fireEvent.click(live.getByRole('button', { name: 'Leave' }))
    expect(screen.queryByRole('region', { name: /Broadcast:/ })).not.toBeInTheDocument()
  })
})
