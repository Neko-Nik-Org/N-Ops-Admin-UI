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
 * Everything you can do with a call: start, answer, mute, share, add people, end; send and answer
 * panic calls; set up, host and watch a broadcast. The simulated other side (answering, speaking,
 * handing over) runs in useCallEngine.
 */

import { useAtom, useAtomValue, useSetAtom } from 'jotai'
import { toast } from 'react-toastify'
import { askMedia, askScreen, blockedMessage, canAskMedia, canAskScreen, type MediaAccess } from '@/utils/mediaAccess'
import { GROUP_LIMIT, STAGE_LIMIT } from '@/constants/calls'
import { LOBBY_SEED, QUESTIONS_SEED } from '@/data/mockCalls'
import { useCallPeople } from '@/hooks/useCalls'
import {
  activeCallAtom,
  callsPanelOpenAtom,
  goLiveOpenAtom,
  incomingCallsAtom,
  incomingPanicAtom,
  liveSessionAtom,
  panicDialogAtom,
} from '@/store/call'
import { currentUserAtom } from '@/store/session'
import type {
  ActiveCall,
  Broadcast,
  CallMedia,
  CallParticipant,
  CallPerson,
  GoLiveInput,
  IncomingCall,
  OngoingCall,
} from '@/types/call'

/** A random guest password like 7Q4K-X9M2 (no 0/O or 1/I). */
export const newGuestPassword = () => {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const pick = () => abc[crypto.getRandomValues(new Uint32Array(1))[0]! % abc.length]
  return `${Array.from({ length: 4 }, pick).join('')}-${Array.from({ length: 4 }, pick).join('')}`
}

/** A random link code like k7f-29q. */
export const newLinkCode = () => {
  const abc = 'abcdefghjkmnpqrstuvwxyz23456789'
  const pick = () => abc[crypto.getRandomValues(new Uint32Array(1))[0]! % abc.length]
  return `${Array.from({ length: 3 }, pick).join('')}-${Array.from({ length: 3 }, pick).join('')}`
}

const participant = (p: CallPerson, ringing = false, media: CallMedia = 'video'): CallParticipant => ({
  personId: p.personId,
  name: p.name,
  tone: p.tone,
  muted: false,
  camera: media === 'video',
  network: 'good',
  relayed: false,
  ringing,
})

/** Your first name, as the call screens and transcripts show you. */
export const useMyName = () => {
  const user = useAtomValue(currentUserAtom)
  return user?.displayName?.split(' ')[0] || user?.userName || 'You'
}

export const useCallActions = () => {
  const [active, setActive] = useAtom(activeCallAtom)
  const setIncoming = useSetAtom(incomingCallsAtom)
  const [panic, setPanic] = useAtom(incomingPanicAtom)
  const setPanelOpen = useSetAtom(callsPanelOpenAtom)
  const setPanicDialog = useSetAtom(panicDialogAtom)
  const setGoLiveOpen = useSetAtom(goLiveOpenAtom)
  const [live, setLive] = useAtom(liveSessionAtom)
  const { data: people = [] } = useCallPeople()
  const me = useMyName()
  const person = (id: string) => people.find((p) => p.personId === id)

  const busy = () => {
    if (!active) return false
    toast.info(`You're already in a call with ${active.title}. End it first.`)
    return true
  }

  const update = (fn: (c: ActiveCall) => ActiveCall) => setActive((c) => (c ? fn(c) : c))

  /** Asks the browser for the mic and/or camera, then goes on with what was allowed (a blocked mic joins you muted). */
  const withMedia = (want: MediaAccess, go: (got: MediaAccess) => void) => {
    if (!canAskMedia()) return go(want)
    void askMedia(want).then((got) => {
      const blocked = blockedMessage(want, got)
      if (blocked) toast.warning(blocked)
      go(got)
    })
  }

  /** Opens the browser's screen picker, then shares if you picked something. */
  const withScreen = (go: () => void) => {
    if (!canAskScreen()) return go()
    void askScreen().then((ok) => ok && go())
  }

  const base = (over: Partial<ActiveCall> & Pick<ActiveCall, 'kind' | 'title' | 'people'>): ActiveCall => ({
    callId: `call-${Date.now()}`,
    media: 'audio',
    state: 'ringing',
    ringingSince: Date.now(),
    connectedAt: null,
    muted: false,
    camera: false,
    view: 'float',
    position: null,
    captions: false,
    transcribing: null,
    speakerId: null,
    share: null,
    handOver: null,
    videoAsk: false,
    heard: [],
    ...over,
  })

  /** Rings one person (a one-to-one call) or several (a group call). */
  const startCall = (personIds: string[], media: CallMedia, title?: string) => {
    if (busy()) return
    const picked = personIds.map(person).filter((p): p is CallPerson => !!p)
    if (!picked.length) return
    if (picked.length + 1 > GROUP_LIMIT) {
      toast.error(`A group call holds at most ${GROUP_LIMIT} people.`)
      return
    }
    const group = picked.length > 1
    withMedia({ audio: true, video: media === 'video' }, (got) => {
      setActive(
        base({
          kind: group ? 'group' : 'direct',
          title: title ?? (group ? picked.map((p) => p.name.split(' ')[0]).join(', ') : picked[0]!.name),
          media,
          muted: !got.audio,
          camera: got.video,
          people: picked.map((p) => participant(p, true, media)),
          view: group ? 'focus' : 'float',
        }),
      )
      setPanelOpen(false)
    })
  }

  /** Joins a group call that's already going on. */
  const joinOngoing = (call: OngoingCall) => {
    if (busy()) return
    const extra = ['kabir', 'rohan', 'sara'].filter((id) => !call.personIds.includes(id))
    const inCall = [...call.personIds, ...extra].map(person).filter((p): p is CallPerson => !!p)
    const starter = person(call.startedBy)
    const parts = inCall.map((p) => participant(p))
    // the design's mix: someone muted, someone relayed, someone on a weak network
    for (const p of parts) {
      if (p.personId === 'priya') p.muted = true
      if (p.personId === 'kabir') Object.assign(p, { muted: true, relayed: true })
      if (p.personId === 'rohan') Object.assign(p, { network: 'poor', camera: false })
    }
    withMedia({ audio: true, video: true }, (got) => {
      setActive(
        base({
          callId: call.callId,
          kind: 'group',
          title: call.title,
          media: 'video',
          muted: !got.audio,
          camera: got.video,
          state: 'connected',
          connectedAt: new Date(call.startedAt).getTime(),
          people: parts,
          view: 'focus',
          transcribing: starter ? { by: starter.name.split(' ')[0]! } : null,
          speakerId: call.startedBy,
        }),
      )
      setIncoming((list) => list.filter((i) => i.callId !== call.callId))
      setPanelOpen(false)
    })
  }

  /** Ends the call (or stops ringing). Nothing is kept afterwards: no history, no recording. */
  const endCall = () => {
    if (!active) return
    setActive(null)
  }

  /** Unmuting asks for the microphone first; if it's blocked you stay muted. */
  const toggleMute = () => {
    if (!active) return
    if (!active.muted) return update((c) => ({ ...c, muted: true }))
    withMedia({ audio: true, video: false }, (got) => got.audio && update((c) => ({ ...c, muted: false })))
  }

  /** Camera on or off. On an audio one-to-one call, video asks the other side first. */
  const toggleCamera = () => {
    if (!active) return
    if (active.media === 'audio' && active.kind === 'direct' && !active.camera) {
      update((c) => ({ ...c, videoAsk: true }))
      return
    }
    if (active.camera) return update((c) => ({ ...c, camera: false }))
    withMedia({ audio: false, video: true }, (got) => got.video && update((c) => ({ ...c, camera: true })))
  }

  const toggleCaptions = () => update((c) => ({ ...c, captions: !c.captions }))

  /** Transcription is a room switch; only the call starter (you, on calls you started) can turn it off. */
  const toggleTranscribing = () =>
    update((c) => ({ ...c, transcribing: c.transcribing ? null : { by: me }, captions: c.transcribing ? c.captions : true }))

  const setView = (view: ActiveCall['view']) => update((c) => ({ ...c, view }))
  const setPosition = (position: ActiveCall['position']) => update((c) => ({ ...c, position }))

  /** Shares your screen; one screen per call, so with someone sharing you ask them to hand over. */
  const shareScreen = () => {
    if (!active) return
    if (active.share?.by === 'me') return update((c) => ({ ...c, share: null }))
    if (active.share) return update((c) => ({ ...c, handOver: { from: c.share!.by, to: 'me', since: Date.now() } }))
    withScreen(() => update((c) => ({ ...c, share: { by: 'me' } })))
  }

  const cancelHandOver = () => update((c) => ({ ...c, handOver: null }))

  /** Gives your screen to whoever asked for it. */
  const handOver = () => update((c) => (c.handOver?.from === 'me' ? { ...c, share: { by: c.handOver.to }, handOver: null } : c))

  /** The call starter or host can stop anyone's share. */
  const stopShare = () => update((c) => ({ ...c, share: null, handOver: null }))

  /** Adds people mid-call: a one-to-one call becomes a group call. */
  const addPeople = (personIds: string[]) => {
    if (!active) return
    const fresh = personIds
      .filter((id) => !active.people.some((p) => p.personId === id))
      .map(person)
      .filter((p): p is CallPerson => !!p)
    if (!fresh.length) return
    if (active.people.length + fresh.length + 1 > GROUP_LIMIT) {
      toast.error(`A group call holds at most ${GROUP_LIMIT} people.`)
      return
    }
    update((c) => ({
      ...c,
      kind: c.kind === 'panic' ? 'panic' : 'group',
      title: c.kind === 'direct' ? `${c.title.split(' ')[0]}, ${fresh.map((p) => p.name.split(' ')[0]).join(', ')}` : c.title,
      people: [...c.people, ...fresh.map((p) => participant(p, true, c.media))],
    }))
  }

  /** Answers a call ringing you. */
  const answer = (call: IncomingCall, media: CallMedia) => {
    setIncoming((list) => list.filter((i) => i.callId !== call.callId))
    if (busy()) return
    const p = people.find((x) => x.name === call.from)
    withMedia({ audio: true, video: media === 'video' }, (got) =>
      setActive(
        base({
          callId: call.callId,
          kind: 'direct',
          title: call.from,
          media,
          muted: !got.audio,
          camera: got.video,
          state: 'connected',
          connectedAt: Date.now(),
          people: [
            participant(
              p ?? { personId: call.from, name: call.from, tone: call.tone, presence: 'available', status: '' },
              false,
              media,
            ),
          ],
          speakerId: p?.personId ?? call.from,
        }),
      ),
    )
  }

  /** Declines; a reply, if picked, lands in their Inbox. */
  const decline = (call: IncomingCall, reply?: string) => {
    setIncoming((list) => list.filter((i) => i.callId !== call.callId))
    if (reply) toast.success(`Sent to ${call.from.split(' ')[0]}'s Inbox: "${reply}"`)
  }

  /** Ignoring a group call is quiet: it stays in Calls as "Ongoing · Join" until it ends. */
  const ignore = (call: IncomingCall) => setIncoming((list) => list.filter((i) => i.callId !== call.callId))

  /** Answers the panic call ringing you: it's always transcribed. */
  const answerPanic = () => {
    if (!panic) return
    setPanic(null)
    if (busy()) return
    const from = people.find((x) => x.name.startsWith(panic.from))
    const caller = from ?? {
      personId: 'caller',
      name: panic.from,
      tone: 'mint' as const,
      presence: 'available' as const,
      status: '',
    }
    const { callId, reason } = panic
    withMedia({ audio: true, video: false }, (got) =>
      setActive(
        base({
          callId,
          kind: 'panic',
          title: caller.name,
          muted: !got.audio,
          state: 'connected',
          connectedAt: Date.now(),
          people: [participant(caller, false, 'audio')],
          transcribing: { by: 'panic call' },
          captions: true,
          panicReason: reason,
          speakerId: caller.personId,
        }),
      ),
    )
  }

  /** Declining a panic call needs a reason; the caller sees it right away. */
  const declinePanic = (reason: string) => {
    if (panic) toast.info(`${panic.from} sees: "${reason}"`)
    setPanic(null)
  }

  // ── sample data: ring yourself, to try the incoming screens ──

  const previewIncoming = () => {
    const now = Date.now()
    setIncoming([
      { callId: `in-${now}`, kind: 'direct', from: 'Dev Menon', tone: 'amber', media: 'video', since: now },
      {
        callId: 'g-war-room',
        kind: 'group',
        from: 'Arjun Kumar',
        tone: 'violet',
        media: 'audio',
        title: 'Infra war-room',
        ringing: 4,
        since: now,
      },
    ])
  }

  const previewPanic = () =>
    setPanic({
      callId: `panic-in-${Date.now()}`,
      from: 'Arjun',
      reason: 'Prod down',
      note: 'prod-db-01 disk full, failover is 40 s behind',
      where: 'Servers › prod-db-01 · Down',
      backup: 'Dev Menon',
      since: Date.now(),
    })

  // ── panic and broadcast dialogs ──

  const openPanic = (personIds: string[] = [], where: string | null = null) => {
    setPanelOpen(false)
    setPanicDialog({ personIds, where })
  }

  const openGoLive = () => {
    setPanelOpen(false)
    setGoLiveOpen(true)
  }

  /** Starts the panic call you sent, once they answer: you join right away. */
  const panicAnswered = (personId: string, reason: string, callId: string) => {
    const p = person(personId)
    if (!p || active) return
    withMedia({ audio: true, video: false }, (got) =>
      setActive(
        base({
          callId,
          kind: 'panic',
          title: p.name,
          muted: !got.audio,
          state: 'connected',
          connectedAt: Date.now(),
          people: [participant(p, false, 'audio')],
          transcribing: { by: 'panic call' },
          captions: true,
          panicReason: reason,
          speakerId: p.personId,
        }),
      ),
    )
  }

  /** Opens backstage: speakers meet first; viewers see "Starting soon" until you go live. */
  const openBackstage = (setup: GoLiveInput, password: string, code = newLinkCode()) => {
    if (busy()) return
    setGoLiveOpen(false)
    // you're on stage: the browser asks for the mic and camera now, before speakers meet backstage
    withMedia({ audio: true, video: true }, () => undefined)
    setLive({
      broadcastId: `live-${Date.now()}`,
      role: 'host',
      title: setup.title.trim(),
      state: 'backstage',
      startedAt: null,
      setup,
      password,
      code,
      locked: false,
      watching: 0,
      guests: 0,
      team: 0,
      lobby: setup.audience === 'guests' && setup.lobby ? LOBBY_SEED() : [],
      hands: [],
      questions: setup.questions ? QUESTIONS_SEED() : [],
      sharing: false,
      handRaised: false,
      caption: null,
    })
  }

  const updateLive = (fn: (l: NonNullable<typeof live>) => NonNullable<typeof live>) => setLive((l) => (l ? fn(l) : l))

  const goLiveNow = () =>
    updateLive((l) => ({
      ...l,
      state: 'live',
      startedAt: Date.now(),
      watching: 846,
      guests: l.setup.audience === 'guests' ? 804 : 0,
      team: l.setup.audience === 'guests' ? 42 : 846,
      hands: l.setup.raiseHand
        ? [
            { personId: 'meera', since: Date.now() - 120_000 },
            { personId: 'kabir', since: Date.now() - 30_000 },
          ]
        : [],
    }))

  const admit = (guestIds: string[]) =>
    updateLive((l) => ({
      ...l,
      lobby: l.lobby.filter((g) => !guestIds.includes(g.guestId)),
      guests: l.guests + guestIds.length,
      watching: l.watching + guestIds.length,
    }))

  const deny = (guestId: string) => updateLive((l) => ({ ...l, lobby: l.lobby.filter((g) => g.guestId !== guestId) }))

  /** Moves someone with a raised hand on stage (their send transport is made then). */
  const bringOnStage = (personId: string) => {
    if (!live) return
    if (live.setup.stage.length >= STAGE_LIMIT) {
      toast.error(`The stage holds ${STAGE_LIMIT} people. Take someone off first.`)
      return
    }
    updateLive((l) => ({
      ...l,
      hands: l.hands.filter((h) => h.personId !== personId),
      setup: { ...l.setup, stage: [...l.setup.stage, personId] },
    }))
  }

  const takeOffStage = (personId: string) =>
    updateLive((l) => ({ ...l, setup: { ...l.setup, stage: l.setup.stage.filter((s) => s !== personId) } }))

  const toggleLock = () => updateLive((l) => ({ ...l, locked: !l.locked }))

  const rotatePassword = () => {
    const password = newGuestPassword()
    updateLive((l) => ({ ...l, password }))
    toast.success(`New guest password: ${password}. Guests already in stay in.`)
  }

  /** Sharing in a broadcast opens the browser's screen picker first. */
  const toggleLiveShare = () => {
    if (live?.sharing) return updateLive((l) => ({ ...l, sharing: false }))
    withScreen(() => updateLive((l) => ({ ...l, sharing: true })))
  }

  /** Ends the broadcast; the guest link dies with it. */
  const endBroadcast = () => setLive(null)

  /** Watches a live broadcast as a team viewer: no camera, no mic, no send transport. */
  const watch = (b: Broadcast) => {
    if (busy()) return
    setPanelOpen(false)
    setLive({
      broadcastId: b.broadcastId,
      role: 'viewer',
      title: b.title,
      state: 'live',
      startedAt: new Date(b.startsAt).getTime(),
      setup: {
        title: b.title,
        audience: b.audience,
        quality: '720p',
        lobby: false,
        emailCode: false,
        requireName: false,
        maxGuests: 0,
        stage: ['arjun'],
        captions: b.captions,
        questions: true,
        raiseHand: true,
        chat: false,
      },
      password: '',
      code: '',
      locked: false,
      watching: b.watching,
      guests: b.guests,
      team: b.watching - b.guests,
      lobby: [],
      hands: [],
      questions: QUESTIONS_SEED(),
      sharing: false,
      handRaised: false,
      caption: null,
    })
  }

  const raiseHand = () => updateLive((l) => ({ ...l, handRaised: !l.handRaised }))

  const vote = (questionId: string) =>
    updateLive((l) => ({
      ...l,
      questions: l.questions.map((q) =>
        q.questionId === questionId ? { ...q, votes: q.votes + (q.voted ? -1 : 1), voted: !q.voted } : q,
      ),
    }))

  const ask = (text: string) =>
    updateLive((l) => ({
      ...l,
      questions: [
        ...l.questions,
        { questionId: `q-${Date.now()}`, text: text.trim(), by: me, guest: false, votes: 1, voted: true },
      ],
    }))

  return {
    startCall,
    joinOngoing,
    endCall,
    toggleMute,
    toggleCamera,
    toggleCaptions,
    toggleTranscribing,
    setView,
    setPosition,
    shareScreen,
    cancelHandOver,
    handOver,
    stopShare,
    addPeople,
    answer,
    decline,
    ignore,
    answerPanic,
    declinePanic,
    previewIncoming,
    previewPanic,
    openPanic,
    openGoLive,
    panicAnswered,
    openBackstage,
    goLiveNow,
    admit,
    deny,
    bringOnStage,
    takeOffStage,
    toggleLock,
    rotatePassword,
    toggleLiveShare,
    endBroadcast,
    watch,
    raiseHand,
    vote,
    ask,
  }
}
