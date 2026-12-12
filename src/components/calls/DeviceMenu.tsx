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
 * Device menus beside the microphone and camera buttons, like a meeting app: the caret opens a list
 * of microphones and speakers, or cameras, to switch between. Opens upward from the call's controls, centred on its caret.
 */

import { useAtom } from 'jotai'
import { Check, ChevronUp, Mic, Video, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useMediaDevices, type DeviceOption } from '@/hooks/useMediaDevices'
import { callDevicesAtom } from '@/store/call'
import type { CallDevices } from '@/types/call'
import { cn } from '@/utils/cn'

const ITEMS = '[role="menuitemradio"], [data-menu-action]'

/** One section: a heading and its devices, the picked one checked. */
const Section = ({
  title,
  icon,
  options,
  value,
  onPick,
}: {
  title: string
  icon: ReactNode
  options: DeviceOption[]
  value: string
  onPick: (deviceId: string) => void
}) => {
  // a device that was unplugged falls back to the system default
  const current = options.some((o) => o.deviceId === value) ? value : 'default'
  return (
    <div role="group" aria-label={title} className="py-1">
      <p className="flex items-center gap-2 px-2.5 pt-1.5 pb-1 text-xs font-medium text-text-muted">
        {icon}
        {title}
      </p>
      {options.map((o) => (
        <button
          key={o.deviceId}
          type="button"
          role="menuitemradio"
          aria-checked={current === o.deviceId}
          onClick={() => onPick(o.deviceId)}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-text hover:bg-white/10 focus-visible:bg-white/10"
        >
          <Check size={15} aria-hidden="true" className={cn('shrink-0 text-signal', current !== o.deviceId && 'invisible')} />
          <span className="truncate">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** The caret and its menu. `kind` picks audio (microphone + speakers) or video (camera). */
export const DeviceMenu = ({ kind }: { kind: 'audio' | 'video' }) => {
  const [open, setOpen] = useState(false)
  const [devices, setDevices] = useAtom(callDevicesAtom)
  const media = useMediaDevices()
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const label = kind === 'audio' ? 'Audio settings' : 'Video settings'

  useEffect(() => {
    if (!open) return
    const menu = menuRef.current
    ;(menu?.querySelector<HTMLElement>('[aria-checked="true"]') ?? menu?.querySelector<HTMLElement>(ITEMS))?.focus()
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const close = () => {
    setOpen(false)
    buttonRef.current?.focus()
  }
  const pick = (key: keyof CallDevices) => (deviceId: string) => {
    setDevices({ ...devices, [key]: deviceId })
    close()
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>(ITEMS) ?? [])
      const i = items.indexOf(document.activeElement as HTMLElement)
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    } else if (e.key === 'Tab') setOpen(false)
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-12 w-8 items-center justify-center rounded-r-full pr-1 text-white/70 transition-colors hover:text-white"
      >
        <ChevronUp size={15} strokeWidth={2} className={cn('transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open && (
        <div
          ref={menuRef}
          role="menu"
          aria-label={label}
          onKeyDown={onKeyDown}
          className="call-in absolute bottom-full left-1/2 z-10 mb-4 max-h-[60vh] w-72 -translate-x-1/2 overflow-y-auto rounded-2xl border border-white/10 bg-black/70 p-1.5 shadow-2xl backdrop-blur-xl"
        >
          {kind === 'audio' ? (
            <>
              <Section
                title="Microphone"
                icon={<Mic size={13} strokeWidth={1.75} aria-hidden="true" />}
                options={media.mics}
                value={devices.mic}
                onPick={pick('mic')}
              />
              <div className="mx-2 my-1 border-t border-white/10" />
              <Section
                title="Speakers"
                icon={<Volume2 size={13} strokeWidth={1.75} aria-hidden="true" />}
                options={media.speakers}
                value={devices.speaker}
                onPick={pick('speaker')}
              />
            </>
          ) : (
            <Section
              title="Camera"
              icon={<Video size={13} strokeWidth={1.75} aria-hidden="true" />}
              options={media.cameras}
              value={devices.camera}
              onPick={pick('camera')}
            />
          )}
          {media.supported && !media.named && (
            <div className="m-1 rounded-xl bg-white/5 px-3 py-2.5 text-xs text-text-muted">
              Device names show once the browser lets N-Ops use your {kind === 'audio' ? 'microphone' : 'camera'}.
              <button
                type="button"
                data-menu-action
                onClick={() => void media.allow(kind === 'video')}
                className="mt-1.5 block font-semibold text-signal hover:underline"
              >
                Allow access
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
