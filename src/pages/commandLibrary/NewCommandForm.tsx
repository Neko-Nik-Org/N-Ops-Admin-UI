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
 * New command: a template, what it does, and the save-time checks (V1–V11) that
 * update as you type. Failing checks block saving; warnings need a tick to confirm.
 */

import { Check, Minus, X } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { toast } from 'react-toastify'
import { CommandTemplate } from '@/components/CommandTemplate'
import { LoadingButton } from '@/components/LoadingButton'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { useCreateCommand } from '@/hooks/useCommands'
import type { Command, TemplateRule } from '@/types/command'
import { DESCRIPTION_MAX_LENGTH, templateRules } from '@/utils/commandTemplate'
import { cn } from '@/utils/cn'

const RULE_LOOK: Record<TemplateRule['state'], { icon: ReactNode; badge: string; text: string }> = {
  pass: { icon: <Check size={11} strokeWidth={3} />, badge: 'bg-signal/15 text-signal', text: 'text-text-muted' },
  fail: { icon: <X size={11} strokeWidth={3} />, badge: 'bg-danger/15 text-danger', text: 'text-danger' },
  warn: { icon: <span className="text-[11px] font-bold">!</span>, badge: 'bg-warning/15 text-warning', text: 'text-warning' },
  idle: { icon: <Minus size={11} />, badge: 'bg-border text-text-muted', text: 'text-text-muted' },
}

export const NewCommandForm = ({
  library,
  orgName,
  onCancel,
  onCreated,
  onDirtyChange,
}: {
  library: readonly Command[]
  orgName: string
  onCancel: () => void
  onCreated: (command: Command) => void
  /** Told whether anything has been typed, so leaving the form can ask first. */
  onDirtyChange?: (dirty: boolean) => void
}) => {
  const [template, setTemplate] = useState('')
  const [description, setDescription] = useState('')
  const [streaming, setStreaming] = useState(false)
  const [ack, setAck] = useState(false)
  const { mutateAsync, isPending } = useCreateCommand()
  const dirty = !!template.trim() || !!description.trim() || streaming
  useEffect(() => onDirtyChange?.(dirty), [dirty, onDirtyChange])

  const rules = templateRules(template, library)
  const fails = rules.filter((r) => r.state === 'fail').length
  const warns = rules.filter((r) => r.state === 'warn').length
  const canSave = !!template.trim() && !!description.trim() && !fails && (!warns || ack)
  const hint = !template.trim()
    ? 'Write a template to run the checks.'
    : fails
      ? `${fails} check${fails > 1 ? 's' : ''} failing.`
      : !description.trim()
        ? 'Add a short description.'
        : warns && !ack
          ? 'Confirm the warnings first.'
          : 'Ready. It starts unticked in Selected policies.'

  const save = async () => {
    if (!canSave) return
    try {
      const created = await mutateAsync({ template, description, streaming })
      toast.success('Command added to the library.')
      onCreated(created)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="flex flex-col">
      <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-lg font-bold text-text">New command</h2>
          <span className="text-xs text-text-muted">Added to {orgName}'s library. Policies can then allow it.</span>
        </div>
        <LoadingButton size="sm" variant="secondary" onClick={onCancel}>
          Cancel
        </LoadingButton>
      </div>
      <div className="flex flex-col gap-4 px-5 pt-4 pb-5">
        <div className="flex flex-col gap-1.5">
          <FormField id="new-cmd-template" label="Command template" required>
            <Input
              id="new-cmd-template"
              value={template}
              onChange={(e) => {
                setTemplate(e.target.value)
                setAck(false)
              }}
              spellCheck={false}
              autoComplete="off"
              placeholder="journalctl -u {unit:string} -n {lines:int}"
              className="bg-ink font-mono"
            />
          </FormField>
          <span className="text-xs text-text-muted">
            Write it like a normal command. Put <code className="font-mono text-signal">{'{name:type}'}</code> where a value goes.
            Types: string, int, path, text, or a choice like{' '}
            <code className="font-mono text-signal">{'{action:start|stop}'}</code>.
          </span>
        </div>
        {template.trim() && (
          <div aria-label="Preview" className="rounded-lg border border-dashed border-border bg-ink px-3 py-2.5">
            <CommandTemplate template={template} />
          </div>
        )}
        <FormField id="new-cmd-desc" label="What it does" required>
          <Input
            id="new-cmd-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Shown to admins when they pick commands for a policy"
            maxLength={DESCRIPTION_MAX_LENGTH}
          />
        </FormField>
        <label className="flex items-center gap-2 text-sm text-text-muted">
          <input type="checkbox" checked={streaming} onChange={() => setStreaming((v) => !v)} className="accent-signal" />
          Streaming (like tail -f)
        </label>

        <section aria-label="Checks before saving" className="overflow-hidden rounded-xl border border-border">
          <h3 className="bg-ink px-3.5 py-2.5 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
            Checks before saving
          </h3>
          <ul>
            {rules.map((r) => {
              const look = RULE_LOOK[r.state]
              return (
                <li key={r.code} data-state={r.state} className="flex items-start gap-2.5 border-t border-border px-3.5 py-2">
                  <span
                    aria-hidden="true"
                    className={cn('mt-0.5 flex size-[18px] shrink-0 items-center justify-center rounded-full', look.badge)}
                  >
                    {look.icon}
                  </span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm text-text">
                      <code className="mr-1.5 font-mono text-[11px] font-semibold text-text-muted">{r.code}</code>
                      {r.label}
                    </span>
                    {r.message && <span className={cn('text-xs', look.text)}>{r.message}</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>

        {warns > 0 && (
          <label className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm text-text">
            <input type="checkbox" checked={ack} onChange={() => setAck((v) => !v)} className="mt-0.5 accent-warning" />I
            understand the warnings above and still want to add this command.
          </label>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <LoadingButton onClick={save} disabled={!canSave} loading={isPending}>
            Add to library
          </LoadingButton>
          <span className="text-xs text-text-muted">{hint}</span>
        </div>
      </div>
    </div>
  )
}
