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

/** The round call buttons: microphone, camera, screen share, captions, add people, and end / leave. */

import { Captions, Mic, MicOff, MonitorUp, PhoneOff, UserPlus, Video, VideoOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { DeviceMenu } from '@/components/calls/DeviceMenu'
import { useCallActions } from '@/hooks/useCallActions'
import type { ActiveCall } from '@/types/call'
import { cn } from '@/utils/cn'

/** One round control. `on` lights it (captions on); `off` marks it red (muted). */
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
      'flex shrink-0 items-center justify-center gap-2 rounded-full font-semibold transition-colors',
      small ? 'size-10' : wide ? 'h-[52px] px-5' : 'size-[52px]',
      on ? 'bg-text text-ink' : off ? 'bg-danger/20 text-danger' : 'bg-[#1a2430] text-text hover:bg-[#223040]',
      className,
    )}
  >
    {children}
    {wide && <span>{label}</span>}
  </button>
)

/** A control with its device menu in one pill, like a meeting app; the small floating window shows the control alone. */
const DeviceGroup = ({ kind, compact, children }: { kind: 'audio' | 'video'; compact?: boolean; children: ReactNode }) =>
  compact ? (
    <>{children}</>
  ) : (
    <div className="flex items-center rounded-full bg-[#1a2430]">
      <DeviceMenu kind={kind} />
      {children}
    </div>
  )

/** The call's controls. `onAdd` opens the add-people picker; `compact` for the floating window. */
export const CallControls = ({ call, onAdd, compact }: { call: ActiveCall; onAdd?: () => void; compact?: boolean }) => {
  const a = useCallActions()
  const size = compact ? 18 : 20
  const sharing = call.share?.by === 'me'
  const waiting = call.handOver?.to === 'me'
  const someoneElse = !!call.share && !sharing
  return (
    <div role="toolbar" aria-label="Call controls" className="flex items-center justify-center gap-2.5">
      {/* the microphone and camera, each with its device menu beside it */}
      <DeviceGroup kind="audio" compact={compact}>
        <ControlButton
          small={compact}
          label={call.muted ? 'Unmute microphone' : 'Mute microphone'}
          off={call.muted}
          onClick={a.toggleMute}
        >
          {call.muted ? <MicOff size={size} /> : <Mic size={size} />}
        </ControlButton>
      </DeviceGroup>
      <DeviceGroup kind="video" compact={compact}>
        <ControlButton
          small={compact}
          label={call.videoAsk ? 'Asking to switch to video…' : call.camera ? 'Turn camera off' : 'Turn camera on'}
          off={!call.camera && call.media === 'video'}
          onClick={a.toggleCamera}
        >
          {call.camera ? <Video size={size} /> : <VideoOff size={size} />}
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
        className={waiting ? 'bg-warning/15 text-warning' : undefined}
      >
        <MonitorUp size={size} />
      </ControlButton>
      <ControlButton
        small={compact}
        label={call.captions ? 'Hide captions' : 'Show captions'}
        on={call.captions}
        onClick={a.toggleCaptions}
      >
        <Captions size={size} />
      </ControlButton>
      {onAdd && (
        <ControlButton small={compact} label="Add people" onClick={onAdd}>
          <UserPlus size={size} />
        </ControlButton>
      )}
      <button
        type="button"
        onClick={a.endCall}
        aria-label={compact ? (call.kind === 'group' ? 'Leave call' : 'End call') : undefined}
        title={call.kind === 'group' ? 'Leave call' : 'End call'}
        className={cn(
          'flex items-center justify-center gap-2 rounded-full bg-danger font-semibold text-ink hover:brightness-110',
          compact ? 'size-10' : 'h-[52px] px-6',
        )}
      >
        <PhoneOff size={size} />
        {!compact && <span>{call.kind === 'group' ? 'Leave' : 'End'}</span>}
      </button>
    </div>
  )
}
