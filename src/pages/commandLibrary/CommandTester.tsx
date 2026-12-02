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
 * "Test it": a dry check of a command, either by filling in each placeholder or by typing the line
 * the way a user would. Shows whether it would run and the exact arguments the program gets.
 */

import { Check, Minus, X } from 'lucide-react'
import { useState } from 'react'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Input } from '@/components/form/Input'
import type { Command } from '@/types/command'
import {
  PLACEHOLDER_HINTS,
  checkValue,
  exampleLines,
  lineFromValues,
  matchLine,
  matchValues,
  parseTemplate,
  sampleValue,
  sampleValues,
  typeLabel,
} from '@/utils/commandTemplate'
import { cn } from '@/utils/cn'

type Mode = 'form' | 'type'

export const CommandTester = ({ command }: { command: Command }) => {
  const parts = parseTemplate(command.template)
  const examples = exampleLines(parts)
  const [mode, setMode] = useState<Mode>('form')
  const [values, setValues] = useState(() => sampleValues(parts))
  const [line, setLine] = useState(examples[0]!.line)
  const setValue = (i: number, v: string) => setValues((cur) => ({ ...cur, [i]: v }))

  const placeholders = parts.flatMap((p, i) => (p.placeholder ? [{ p, i }] : []))
  const result = mode === 'form' ? matchValues(parts, values) : matchLine(parts, line)

  return (
    <div className="flex flex-col gap-4">
      {command.archived && (
        <p className="rounded-lg bg-danger/10 px-3 py-2.5 text-sm text-danger">
          Archived: this command no longer matches anything on any server. The tester still shows how it used to behave.
        </p>
      )}
      <SegmentedControl
        label="How to test"
        value={mode}
        onChange={setMode}
        options={[
          { value: 'form', label: 'Fill in values' },
          { value: 'type', label: 'Type a command' },
        ]}
      />

      {mode === 'form' ? (
        <div className="flex flex-col gap-3.5">
          {!placeholders.length && (
            <p className="text-sm text-text-muted">This command takes no values. It always runs exactly as written.</p>
          )}
          {placeholders.map(({ p, i }) => {
            const id = `cmd-${command.commandId}-${i}`
            const value = values[i] ?? ''
            const err = checkValue(p, value)
            return (
              <div key={i} className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline gap-2">
                  <label htmlFor={id} className="font-mono text-[13px] font-semibold text-text">
                    {p.name}
                  </label>
                  <span className="rounded bg-signal/10 px-1.5 font-mono text-[11px] font-semibold text-signal">
                    {typeLabel(p)}
                  </span>
                  <span className="text-xs text-text-muted">{PLACEHOLDER_HINTS[p.type]}</span>
                </div>
                {p.type === 'enum' ? (
                  <div role="group" aria-label={p.name} className="flex flex-wrap gap-1.5">
                    {p.choices.map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        aria-pressed={value === ch}
                        onClick={() => setValue(i, ch)}
                        className={cn(
                          'h-8 rounded-md border px-3 font-mono text-xs font-semibold',
                          value === ch
                            ? 'border-signal/40 bg-signal/10 text-signal'
                            : 'border-border text-text-muted hover:text-text',
                        )}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                ) : (
                  <Input
                    id={id}
                    value={value}
                    onChange={(e) => setValue(i, e.target.value)}
                    spellCheck={false}
                    autoComplete="off"
                    placeholder={sampleValue(p, parts)}
                    hasError={!!err}
                    className="font-mono"
                  />
                )}
                <span className={cn('text-xs', err ? 'text-danger' : 'text-signal')}>{err || 'Looks good.'}</span>
              </div>
            )
          })}
          <div className="flex flex-col gap-1 rounded-lg border border-border bg-ink px-3 py-2.5">
            <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">Same as typing</span>
            <code className="font-mono text-[13px] break-all text-text">{lineFromValues(parts, values)}</code>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <form
            onSubmit={(e) => e.preventDefault()}
            className={cn(
              'flex h-11 items-center gap-2.5 rounded-lg border bg-ink px-3',
              !line.trim() ? 'border-border' : result.ok ? 'border-signal/40' : 'border-danger/50',
            )}
          >
            <span aria-hidden="true" className="font-mono text-sm font-semibold text-signal">
              ›
            </span>
            <input
              id="cmd-line"
              aria-label="Command line"
              value={line}
              onChange={(e) => setLine(e.target.value)}
              spellCheck={false}
              autoComplete="off"
              placeholder="Type the command the way a user would"
              className="min-w-0 flex-1 bg-transparent font-mono text-sm text-text outline-none placeholder:text-text-muted"
            />
          </form>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-xs text-text-muted">Try:</span>
            {examples.map((ex) => (
              <button
                key={ex.label}
                type="button"
                title={ex.line}
                onClick={() => setLine(ex.line)}
                className="flex h-7 items-center gap-1.5 rounded-full border border-border px-2.5 text-xs text-text-muted hover:bg-ink hover:text-text"
              >
                <span aria-hidden="true" className={cn('size-1.5 rounded-full', ex.ok ? 'bg-signal' : 'bg-danger')} />
                {ex.label}
              </button>
            ))}
          </div>
          {result.rows.length > 0 && (
            <table className="w-full table-fixed overflow-hidden rounded-lg border border-border text-xs">
              <thead className="bg-ink text-left text-[11px] tracking-wider text-text-muted uppercase">
                <tr>
                  <th className="px-3 py-2 font-semibold">You typed</th>
                  <th className="px-3 py-2 font-semibold">Matched to</th>
                  <th className="w-[42%] px-3 py-2 font-semibold">Check</th>
                </tr>
              </thead>
              <tbody>
                {result.rows.map((r, i) => (
                  <tr key={i} className="border-t border-border">
                    <td className="px-3 py-2 font-mono break-all text-text">{r.word}</td>
                    <td className={cn('px-3 py-2 font-mono break-all', r.literal ? 'text-text-muted' : 'text-signal')}>
                      {r.role}
                    </td>
                    <td className={cn('px-3 py-2', r.ok ? 'text-signal' : 'text-danger')}>{r.message}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <div
        role="status"
        className={cn(
          'flex flex-col gap-2.5 rounded-xl border px-4 py-3.5',
          result.ok ? 'border-signal/40 bg-signal/10' : result.empty ? 'border-border bg-ink' : 'border-danger/40 bg-danger/10',
        )}
      >
        <div className="flex items-start gap-2.5">
          <span
            aria-hidden="true"
            className={cn(
              'flex size-6 shrink-0 items-center justify-center rounded-full',
              result.ok ? 'bg-signal text-ink' : result.empty ? 'bg-border text-text-muted' : 'bg-danger text-ink',
            )}
          >
            {result.ok ? (
              <Check size={14} strokeWidth={3} />
            ) : result.empty ? (
              <Minus size={14} />
            ) : (
              <X size={14} strokeWidth={3} />
            )}
          </span>
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className={cn('font-semibold', result.ok ? 'text-signal' : result.empty ? 'text-text' : 'text-danger')}>
              {result.ok ? 'Would run' : result.empty ? 'Nothing to check yet' : 'Rejected'}
            </span>
            <span className="text-sm text-text-muted">
              {result.ok
                ? parts.length === 1 && !placeholders.length
                  ? 'Matches exactly.'
                  : 'Every word matches the template and every value passes its type check.'
                : result.reason}
            </span>
          </span>
        </div>
        {result.ok && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">
              Arguments the program receives
            </span>
            <ol aria-label="Arguments" className="flex flex-wrap gap-1.5">
              {result.argv.map((arg, i) => (
                <li key={i} className="inline-flex items-center gap-1.5 rounded-md border border-border bg-ink py-0.5 pr-2 pl-1">
                  <span className="rounded bg-border px-1 font-mono text-[10px] font-semibold text-text-muted">{i}</span>
                  <code className="font-mono text-xs break-all whitespace-pre-wrap text-text">{arg}</code>
                </li>
              ))}
            </ol>
            <span className="text-xs text-text-muted">
              No shell, clean environment, 60 s timeout
              {command.streaming ? ', streams until Stop (10 min max)' : ''}.
            </span>
          </div>
        )}
      </div>
      <p className="text-xs text-text-muted">
        Dry check only. Nothing runs here. On a real server the policy, approvals and the agent's own check still apply.
      </p>
    </div>
  )
}
