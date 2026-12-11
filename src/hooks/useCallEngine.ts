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
 * The simulated other side of a call, until the media server exists: people answer, take turns
 * speaking (the server's active speaker), say their captions, switch to video when asked, and hand
 * the screen over. Mounted once, in the call layer.
 */

import { useAtom } from 'jotai'
import moment from 'moment'
import { useEffect, useRef } from 'react'
import { toast } from 'react-toastify'
import { RING_MS, SIM } from '@/constants/calls'
import { DIRECT_SCRIPT, GROUP_SCRIPT, LIVE_SCRIPT } from '@/data/mockCalls'
import { useCallPeople } from '@/hooks/useCalls'
import { activeCallAtom, incomingCallsAtom, liveSessionAtom } from '@/store/call'

export const useCallEngine = () => {
  const [active, setActive] = useAtom(activeCallAtom)
  const [incoming, setIncoming] = useAtom(incomingCallsAtom)
  const [live, setLive] = useAtom(liveSessionAtom)
  const { data: people = [] } = useCallPeople()
  const line = useRef(0)
  // the latest call, for timers that decide what happens next
  const latest = useRef(active)
  useEffect(() => {
    latest.current = active
  })

  const callId = active?.callId
  const ringing = active?.state === 'ringing'
  const anyoneRinging = !!active?.people.some((p) => p.ringing)
  const connected = active?.state === 'connected'
  const transcribing = !!active?.transcribing
  const videoAsk = !!active?.videoAsk
  const handOverToMe = active?.handOver?.to === 'me'
  const askedOfMe = active?.handOver?.from === 'me'
  const sharingInGroup = active?.share?.by === 'me' && active.kind === 'group'

  // ringing out: they answer (someone on Do not disturb doesn't)
  useEffect(() => {
    if (!callId || !anyoneRinging) return
    const t = setTimeout(() => {
      const now = latest.current
      const dnd = now?.kind === 'direct' && people.find((p) => p.personId === now.people[0]?.personId)?.presence === 'dnd'
      if (now?.callId === callId && dnd) {
        toast.info(`${now.title} is on Do not disturb and didn't answer.`)
        setActive(null)
        return
      }
      setActive((c) => {
        if (!c || c.callId !== callId) return c
        const first = c.people.find((p) => p.ringing)
        return {
          ...c,
          state: 'connected',
          connectedAt: c.connectedAt ?? Date.now(),
          people: c.people.map((p) => ({ ...p, ringing: false })),
          speakerId: c.speakerId ?? first?.personId ?? null,
        }
      })
    }, SIM.answer)
    return () => clearTimeout(t)
  }, [callId, anyoneRinging, ringing, people, setActive])

  // new call: start its captions from the top
  useEffect(() => {
    line.current = 0
  }, [callId])

  // the active speaker: the next unmuted person every few seconds (each stays big at least 2 s)
  useEffect(() => {
    if (!callId || !connected || transcribing) return
    const t = setInterval(() => {
      setActive((c) => {
        if (!c) return c
        const talkers = c.people.filter((p) => !p.muted && !p.ringing)
        if (!talkers.length) return c
        const i = talkers.findIndex((p) => p.personId === c.speakerId)
        return { ...c, speakerId: talkers[(i + 1) % talkers.length]!.personId }
      })
    }, SIM.speaker)
    return () => clearInterval(t)
  }, [callId, connected, transcribing, setActive])

  // transcribing: each speaker's lines arrive as captions, with the right name on every line
  useEffect(() => {
    if (!callId || !connected || !transcribing) return
    const say = () =>
      setActive((c) => {
        if (!c) return c
        const at = moment().format('HH:mm')
        if (c.kind === 'group') {
          const next = GROUP_SCRIPT[line.current % GROUP_SCRIPT.length]!
          const who = c.people.find((p) => p.personId === next.personId) ?? c.people[line.current % c.people.length]
          line.current++
          if (!who) return c
          // Dev said he'd share: he does, unless someone already is
          const share = next.text.includes('Sharing my screen') && !c.share ? { by: who.personId } : c.share
          return { ...c, speakerId: who.personId, share, heard: [...c.heard, { at, who: who.name, text: next.text }] }
        }
        const who = c.people[0]
        if (!who) return c
        const text = DIRECT_SCRIPT[line.current % DIRECT_SCRIPT.length]!
        line.current++
        return { ...c, speakerId: who.personId, heard: [...c.heard, { at, who: who.name, text }] }
      })
    say()
    const t = setInterval(say, SIM.caption)
    return () => clearInterval(t)
  }, [callId, connected, transcribing, setActive])

  // audio → video: the other side says yes
  useEffect(() => {
    if (!videoAsk) return
    const t = setTimeout(() => {
      setActive((c) =>
        c ? { ...c, videoAsk: false, media: 'video', camera: true, people: c.people.map((p) => ({ ...p, camera: true })) } : c,
      )
      toast.success('Switched to video.')
    }, SIM.videoAsk)
    return () => clearTimeout(t)
  }, [videoAsk, setActive])

  // you asked to share: the sharer hands over
  useEffect(() => {
    if (!handOverToMe) return
    const t = setTimeout(() => setActive((c) => (c?.handOver ? { ...c, share: { by: 'me' }, handOver: null } : c)), SIM.handOver)
    return () => clearTimeout(t)
  }, [handOverToMe, setActive])

  // you share in a group call: someone else asks for the screen
  useEffect(() => {
    if (!sharingInGroup || askedOfMe) return
    const t = setTimeout(
      () =>
        setActive((c) => {
          const asker = c?.people.find((p) => !p.ringing && p.personId !== c.speakerId) ?? c?.people.find((p) => !p.ringing)
          return c && asker && c.share?.by === 'me' && !c.handOver
            ? { ...c, handOver: { from: 'me', to: asker.personId, since: Date.now() } }
            : c
        }),
      SIM.askToShare,
    )
    return () => clearTimeout(t)
  }, [sharingInGroup, askedOfMe, setActive])

  // they asked you: no answer in 15 s and you keep sharing
  useEffect(() => {
    if (!askedOfMe) return
    const t = setTimeout(() => setActive((c) => (c?.handOver?.from === 'me' ? { ...c, handOver: null } : c)), SIM.handOverTimeout)
    return () => clearTimeout(t)
  }, [askedOfMe, setActive])

  // a call ringing you stops after 30 s (nothing is kept: no missed-call list)
  useEffect(() => {
    if (!incoming.length) return
    const timers = incoming.map((call) =>
      setTimeout(
        () => setIncoming((list) => list.filter((i) => i.callId !== call.callId)),
        Math.max(0, call.since + RING_MS - Date.now()),
      ),
    )
    return () => timers.forEach(clearTimeout)
  }, [incoming, setIncoming])

  // a broadcast's captions, and its audience moving a little
  const liveOn = live?.state === 'live'
  const liveId = live?.broadcastId
  useEffect(() => {
    if (!liveId || !liveOn) return
    let i = 0
    const tick = () => {
      setLive((l) =>
        l
          ? {
              ...l,
              caption: l.setup.captions
                ? {
                    at: moment().format('HH:mm'),
                    who: l.role === 'host' ? 'You' : 'Arjun',
                    text: LIVE_SCRIPT[i % LIVE_SCRIPT.length]!,
                  }
                : null,
              watching: Math.max(1, l.watching + Math.round(Math.random() * 6 - 2)),
            }
          : l,
      )
      i++
    }
    tick()
    const t = setInterval(tick, SIM.caption)
    return () => clearInterval(t)
  }, [liveId, liveOn, setLive])
}
