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
 * The call's control dock: a glass bar of round buttons that floats over the video (microphone and
 * camera with their device carets, screen share, captions, add people), a divider, then End / Leave.
 * Call screens are always dark, so the glass is plain white-on-black. The broadcast view uses the
 * same dock and buttons.
 */

import { Captions, Mic, MicOff, Phone, ScreenShare, ScreenShareOff, UserRoundPlus, Video, VideoOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { DeviceMenu } from '@/components/calls/DeviceMenu'
import { CALL_ICON, CALL_ICON_SMALL } from '@/constants/calls'
import { useCallActions } from '@/hooks/useCallActions'
import type { ActiveCall } from '@/types/call'
import { cn } from '@/utils/cn'

/** The bar the controls sit in. `bare` drops the frame (inside the floating window's own footer). */
export const ControlDock = ({ label, children, bare }: { label: string; children: ReactNode; bare?: boolean }) => (
  <div
    role="toolbar"
    aria-label={label}
    className={cn(
      'flex items-center justify-center gap-1.5',
      !bare && 'w-fit rounded-full border border-white/10 bg-black/45 p-2 shadow-2xl backdrop-blur-xl',
    )}
  >
    {children}
  </div>
)

/** A thin divider between groups of controls. */
export const DockDivider = () => <span aria-hidden="true" className="mx-1 h-7 w-px bg-white/15" />

/** One round glass control. `on` fills it white (captions on, sharing); `off` fills it red (muted, camera off). */
export const ControlButton = ({
  label,
  onClick,
  children,
  on,
  off,
  small,
  wide,
  className,
}: {
  label: string
  onClick: () => void
  children: ReactNode
  on?: boolean
  off?: boolean
  small?: boolean
  /** Shows the label beside the icon. */
  wide?: boolean
  className?: string
}) => (
  <button
    type="button"
    aria-label={wide ? undefined : label}
    aria-pressed={on || off ? true : undefined}
    title={label}
    onClick={onClick}
    className={cn(
      'flex shrink-0 items-center justify-center gap-2 rounded-full text-sm font-medium transition',
      small ? 'size-10' : wide ? 'h-12 px-5' : 'size-12',
      on
        ? 'bg-white text-ink hover:bg-white/90'
        : off
          ? 'bg-danger text-ink hover:brightness-110'
          : 'bg-white/10 text-white hover:bg-white/20',
      className,
    )}
  >
    {children}
    {wide && <span>{label}</span>}
  </button>
)

/** A control with its device caret, like a meeting app; the floating window shows the control alone. */
const DeviceGroup = ({ kind, compact, children }: { kind: 'audio' | 'video'; compact?: boolean; children: ReactNode }) =>
  compact ? (
    <>{children}</>
  ) : (
    <div className="flex items-center rounded-full bg-white/10">
      {children}
      <DeviceMenu kind={kind} />
    </div>
  )

/** The call's controls. `onAdd` opens the add-people picker; `compact` for the floating window. */
export const CallControls = ({ call, onAdd, compact }: { call: ActiveCall; onAdd?: () => void; compact?: boolean }) => {
  const a = useCallActions()
  const icon = compact ? CALL_ICON_SMALL : CALL_ICON
  const sharing = call.share?.by === 'me'
  const waiting = call.handOver?.to === 'me'
  const someoneElse = !!call.share && !sharing
  const leave = call.kind === 'group' ? 'Leave' : 'End'
  return (
    <ControlDock label="Call controls" bare={compact}>
      {/* the microphone and camera, each with its device caret beside it */}
      <DeviceGroup kind="audio" compact={compact}>
        <ControlButton
          small={compact}
          label={call.muted ? 'Unmute microphone' : 'Mute microphone'}
          off={call.muted}
          onClick={a.toggleMute}
        >
          {call.muted ? <MicOff {...icon} /> : <Mic {...icon} />}
        </ControlButton>
      </DeviceGroup>
      <DeviceGroup kind="video" compact={compact}>
        <ControlButton
          small={compact}
          label={call.videoAsk ? 'Asking to switch to video…' : call.camera ? 'Turn camera off' : 'Turn camera on'}
          off={!call.camera && call.media === 'video'}
          onClick={a.toggleCamera}
        >
          {call.camera ? <Video {...icon} /> : <VideoOff {...icon} />}
        </ControlButton>
      </DeviceGroup>
      <ControlButton
        small={compact}
        wide={!compact && someoneElse}
        label={
          sharing ? 'Stop sharing' : waiting ? 'Waiting for the sharer…' : someoneElse ? 'Ask to share' : 'Share your screen'
        }
        on={sharing}
        onClick={a.shareScreen}
        className={waiting ? 'bg-warning text-ink hover:bg-warning/90' : undefined}
      >
        {sharing ? <ScreenShareOff {...icon} /> : <ScreenShare {...icon} />}
      </ControlButton>
      <ControlButton
        small={compact}
        label={call.captions ? 'Hide captions' : 'Show captions'}
        on={call.captions}
        onClick={a.toggleCaptions}
      >
        <Captions {...icon} />
      </ControlButton>
      {onAdd && (
        <ControlButton small={compact} label="Add people" onClick={onAdd}>
          <UserRoundPlus {...icon} />
        </ControlButton>
      )}
      <DockDivider />
      <button
        type="button"
        onClick={a.endCall}
        aria-label={compact ? `${leave} call` : undefined}
        title={`${leave} call`}
        className={cn(
          'flex shrink-0 items-center justify-center gap-2 rounded-full bg-danger text-sm font-semibold text-ink transition hover:brightness-110',
          compact ? 'h-10 w-14' : 'h-12 px-6',
        )}
      >
        <Phone {...icon} className="rotate-[135deg]" aria-hidden="true" />
        {!compact && <span>{leave}</span>}
      </button>
    </ControlDock>
  )
}
