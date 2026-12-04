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
 * Pieces shared by the Vault's pages: page and section heads, tabs, lists as tables with a panel
 * beside them, status pills, environment dots, and the request-to-reveal dialog.
 */

import { Copy, Eye, EyeOff, FlaskConical, ShieldCheck, X, type LucideIcon } from 'lucide-react'
import { Children, Fragment, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'react-toastify'
import { SkeletonText } from '@/components/loading/Skeleton'
import { SearchInput } from '@/components/form/SearchInput'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { FormField } from '@/components/form/FormField'
import { Select } from '@/components/form/Select'
import { Textarea } from '@/components/form/Textarea'
import { useRequestReveal } from '@/hooks/useVault'
import type { RevealAction } from '@/types/vault'
import { cn } from '@/utils/cn'
import { envTone } from '@/utils/vault'
import { REASON_MIN_LENGTH } from '@/validation/vault'

/** A bordered card holding a list of rows; rows after the first get a top border. */
export const ListCard = ({ label, children, className }: { label?: string; children: ReactNode; className?: string }) => (
  <div
    aria-label={label}
    role={label ? 'region' : undefined}
    className={cn(
      'overflow-hidden rounded-xl border border-border bg-surface-raised [&>*+*]:border-t [&>*+*]:border-border',
      className,
    )}
  >
    {children}
  </div>
)

/** The message a list shows when it has nothing in it. */
export const EmptyRow = ({ title, children }: { title?: string; children?: ReactNode }) => (
  <div className="flex flex-col gap-1.5 px-4 py-7">
    {title && <span className="font-semibold text-text">{title}</span>}
    {children && <span className="text-sm text-text-muted">{children}</span>}
  </div>
)

export type PillTone = 'ok' | 'warn' | 'crit' | 'violet' | 'muted'
const PILL: Record<PillTone, string> = {
  ok: 'bg-signal/15 text-signal',
  warn: 'bg-warning/15 text-warning',
  crit: 'bg-danger/15 text-danger',
  violet: 'bg-accent-secondary/15 text-accent-secondary',
  muted: 'bg-ink text-text-muted',
}

/** A small rounded status label. `dashed` is for "waiting" states. */
export const Pill = ({ tone = 'muted', dashed, children }: { tone?: PillTone; dashed?: boolean; children: ReactNode }) => (
  <span
    className={cn(
      'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap',
      dashed ? 'border border-dashed border-accent-secondary/60 text-accent-secondary' : PILL[tone],
    )}
  >
    {children}
  </span>
)

/** An environment's name with its coloured dot. */
export const EnvChip = ({ name }: { name: string }) => (
  <span className="inline-flex items-center gap-1.5 rounded-md border border-border bg-ink px-2 py-0.5 font-mono text-[11px] text-text-muted">
    <span aria-hidden="true" className={cn('size-1.5 rounded-full', envTone(name))} />
    {name}
  </span>
)

/** A big letter tile for a project. */
export const ProjectTile = ({ name, size = 'md' }: { name: string; size?: 'md' | 'lg' }) => (
  <span
    aria-hidden="true"
    className={cn(
      'flex shrink-0 items-center justify-center rounded-xl bg-signal/15 font-bold text-signal',
      size === 'md' ? 'size-9 text-[15px]' : 'size-12 text-xl',
    )}
  >
    {name.charAt(0).toUpperCase()}
  </span>
)

/** What a reveal request is about, while its dialog is open. */
export interface RevealTarget {
  itemRef: string
  itemName: string
  projectName: string
  action: RevealAction
}

const VERB: Record<RevealAction, string> = { reveal: 'reveal', copy: 'copy', download: 'download' }

const RevealForm = ({ target, onClose }: { target: RevealTarget; onClose: () => void }) => {
  const [reason, setReason] = useState('')
  const [minutes, setMinutes] = useState<10 | 60>(10)
  const [error, setError] = useState('')
  const { mutateAsync, isPending } = useRequestReveal()

  const submit = async () => {
    const r = reason.trim()
    if (r.length < REASON_MIN_LENGTH) return setError(`Say why you need it (at least ${REASON_MIN_LENGTH} characters).`)
    try {
      await mutateAsync({ itemRef: target.itemRef, itemName: target.itemName, action: target.action, reason: r, minutes })
      toast.success(`Request sent. Admins of ${target.projectName} see it in Approvals.`)
      onClose()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex gap-3 rounded-lg border border-accent-secondary/40 bg-accent-secondary/10 px-3.5 py-3 text-sm text-text">
        <ShieldCheck size={18} aria-hidden="true" className="shrink-0 text-accent-secondary" />
        <span>
          <span className="font-mono font-semibold">{target.itemName}</span> in {target.projectName} needs approval before you can{' '}
          {VERB[target.action]} it. The project's Admins get your request, and it opens once one of them approves.
        </span>
      </div>
      <FormField id="reveal-reason" label="Why do you need it?" required error={error || undefined}>
        <Textarea
          id="reveal-reason"
          value={reason}
          onChange={(e) => {
            setReason(e.target.value)
            setError('')
          }}
          rows={3}
          maxLength={500}
          placeholder="Debugging a failed payout on prod-web-02"
          hasError={!!error}
          autoFocus
        />
      </FormField>
      <FormField id="reveal-minutes" label="Open it for">
        <Select id="reveal-minutes" value={minutes} onChange={(e) => setMinutes(Number(e.target.value) as 10 | 60)}>
          <option value={10}>10 minutes</option>
          <option value={60}>1 hour</option>
        </Select>
      </FormField>
      <p className="text-xs text-text-muted">The request, who approved it and the reveal are all written to the audit log.</p>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton loading={isPending} onClick={submit}>
          Send request
        </LoadingButton>
      </div>
    </div>
  )
}

/** Asks the project's Admins to open an item that needs approval. */
export const RevealRequestDialog = ({ target, onClose }: { target: RevealTarget | null; onClose: () => void }) => (
  <Dialog open={!!target} title="Request access" onClose={onClose}>
    {target && <RevealForm key={target.itemRef} target={target} onClose={onClose} />}
  </Dialog>
)

// ── Page and section heads ─────────────────────────────────────────

/** "Mock data": the page runs on sample data until its API exists. */
export const MockBadge = () => (
  <span
    className="inline-flex items-center gap-1 rounded-full border border-warning/40 bg-warning/10 px-2 py-0.5 text-xs font-medium text-warning"
    title="The API for this page isn't built yet. Changes are kept until you reload."
  >
    <FlaskConical size={12} aria-hidden="true" />
    Mock data
  </span>
)

/** The head of a top-level Vault page: a small mono eyebrow, the title, one line and the page's buttons. */
export const VaultPageHead = ({
  eyebrow,
  title,
  description,
  actions,
  mock,
}: {
  eyebrow: string
  title: string
  description: ReactNode
  actions?: ReactNode
  mock?: boolean
}) => (
  <section className="flex flex-wrap items-end justify-between gap-4">
    <div className="flex max-w-3xl min-w-0 flex-col gap-2">
      <span className="font-mono text-[11px] font-semibold tracking-widest text-signal uppercase">{eyebrow}</span>
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="text-3xl leading-tight font-bold tracking-tight text-text">{title}</h1>
        {mock && <MockBadge />}
      </div>
      <p className="text-sm leading-relaxed text-text-muted">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </section>
)

/** Title of a project section, with the open environment beside it, a hint, and the section's buttons. */
export const SectionHead = ({
  title,
  env,
  hint,
  actions,
}: {
  title: string
  env?: string
  hint: ReactNode
  actions?: ReactNode
}) => (
  <div className="flex flex-wrap items-start gap-3.5">
    <div className="flex min-w-0 flex-[1_1_18rem] flex-col gap-1">
      <h2 className="flex flex-wrap items-center gap-2.5 text-xl font-semibold text-text">
        {title}
        {env && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-0.5 font-mono text-xs font-semibold text-text-muted">
            <span aria-hidden="true" className={cn('size-1.5 rounded-full', envTone(env))} />
            {env}
          </span>
        )}
      </h2>
      <p className="text-sm text-text-muted">{hint}</p>
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
)

// ── Tabs ─────────────────────────────────────────

export interface TabItem<K extends string> {
  key: K
  label: string
  icon: LucideIcon
  /** A small count beside the label. */
  count?: number
  /** Makes it a link; otherwise `onSelect` is called. */
  to?: string
}

/** A row of underlined tabs. Links when the items have `to`, buttons otherwise. */
export const Tabs = <K extends string>({
  label,
  items,
  current,
  onSelect,
}: {
  label: string
  items: readonly TabItem<K>[]
  current: K
  onSelect?: (key: K) => void
}) => (
  <nav aria-label={label} className="flex flex-wrap gap-0.5 border-b border-border">
    {items.map(({ key, label: text, icon: Icon, count, to }) => {
      const on = key === current
      const cls = cn(
        '-mb-px flex items-center gap-2 border-b-2 px-3 pt-2.5 pb-[11px] text-sm font-semibold',
        on ? 'border-signal text-text' : 'border-transparent text-text-muted hover:text-text',
      )
      const inner = (
        <>
          <Icon size={16} aria-hidden="true" className={on ? 'text-signal' : undefined} />
          {text}
          {count !== undefined && (
            <span className="rounded-full bg-text/[0.07] px-1.5 py-px font-mono text-[11px] font-semibold text-text-muted">
              {count}
            </span>
          )}
        </>
      )
      return to ? (
        <Link key={key} to={to} aria-current={on ? 'page' : undefined} className={cls}>
          {inner}
        </Link>
      ) : (
        <button key={key} type="button" aria-current={on ? 'page' : undefined} onClick={() => onSelect?.(key)} className={cls}>
          {inner}
        </button>
      )
    })}
  </nav>
)

// ── A list as a table with a toolbar ─────────────────────────────────────────

export interface ListColumn {
  label: string
  /** CSS grid track, e.g. `minmax(0,1fr)` or `4rem`. */
  width: string
}

/** A small labelled select for a list's toolbar (sort, type filter). */
export const ToolbarSelect = ({
  label,
  value,
  onChange,
  options,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  options: ReadonlyArray<{ value: string; label: string }>
}) => (
  <label className="flex h-8.5 items-center gap-1.5 rounded-md border border-border bg-ink/40 pr-1 pl-2.5 text-xs text-text-muted">
    {label}
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      aria-label={label}
      className="h-7 bg-transparent text-xs font-semibold text-text outline-none"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  </label>
)

/**
 * A bordered list: a toolbar (filter box, an optional select and a count), column heads, then the
 * rows. Rows are `DataRow`s using the same `columns`.
 */
export const DataList = ({
  label,
  search,
  onSearch,
  searchLabel,
  select,
  count,
  columns,
  actionsWidth = '0rem',
  minWidth = '40rem',
  empty,
  children,
  className,
}: {
  label: string
  search: string
  onSearch: (value: string) => void
  searchLabel: string
  select?: ReactNode
  count: ReactNode
  columns: readonly ListColumn[]
  /** Width of the row buttons on the right. */
  actionsWidth?: string
  minWidth?: string
  /** Shown instead of the rows when there are none. */
  empty?: ReactNode
  children?: ReactNode
  className?: string
}) => (
  <section
    aria-label={label}
    className={cn('min-w-0 overflow-hidden rounded-xl border border-border bg-surface-raised', className)}
  >
    <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-3.5 py-3">
      <SearchInput value={search} onChange={onSearch} placeholder={searchLabel} className="w-full max-w-90 flex-[1_1_14rem]" />
      {select}
      <span className="ml-auto text-xs text-text-muted">{count}</span>
    </div>
    <div className="overflow-x-auto">
      <div style={{ minWidth }}>
        <div className="flex items-center gap-3.5 border-b border-border bg-ink/60 py-2 pr-2.5 pl-4 text-[11px] font-semibold tracking-wider text-text-muted uppercase">
          <div
            className="grid flex-1 items-center gap-3.5"
            style={{ gridTemplateColumns: columns.map((c) => c.width).join(' ') }}
          >
            {columns.map((c) => (
              <span key={c.label} className="truncate">
                {c.label}
              </span>
            ))}
          </div>
          <span aria-hidden="true" style={{ width: actionsWidth }} className="shrink-0" />
        </div>
        <div className="max-h-[37.5rem] overflow-y-auto [&>*+*]:border-t [&>*+*]:border-border/70">{empty || children}</div>
      </div>
    </div>
  </section>
)

/** One row of a `DataList`: its children are the cells, which open it; the buttons on the right act on it. */
export const DataRow = ({
  columns,
  children,
  actions,
  actionsWidth = '0rem',
  selected,
  dimmed,
  onSelect,
  label,
}: {
  columns: readonly ListColumn[]
  children: ReactNode
  actions?: ReactNode
  actionsWidth?: string
  selected?: boolean
  dimmed?: boolean
  onSelect?: () => void
  /** Accessible name of the row button. */
  label: string
}) => (
  <div
    className={cn(
      'flex items-center gap-3.5 pr-2.5 pl-4',
      selected ? 'bg-surface shadow-[inset_2px_0_0_var(--color-signal)]' : 'hover:bg-text/[0.03]',
      dimmed && 'opacity-60',
    )}
  >
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={onSelect ? !!selected : undefined}
      aria-label={label}
      className="grid min-h-11.5 min-w-0 flex-1 items-center gap-3.5 py-1.5 text-left text-sm"
      style={{ gridTemplateColumns: columns.map((c) => c.width).join(' ') }}
    >
      {Children.map(children, (c) => (
        <span className="flex min-w-0 items-center">{c}</span>
      ))}
    </button>
    <span className="flex shrink-0 justify-end gap-0.5" style={{ width: actionsWidth }}>
      {actions}
    </span>
  </div>
)

/** Text in a list cell, cut with an ellipsis. */
export const Cell = ({
  mono,
  strong,
  muted,
  className,
  children,
}: {
  mono?: boolean
  strong?: boolean
  muted?: boolean
  className?: string
  children: ReactNode
}) => (
  <span
    className={cn(
      'truncate',
      mono ? 'font-mono text-[13px]' : 'text-[13px]',
      strong ? 'font-semibold text-text' : muted ? 'text-text-muted' : 'text-text/85',
      className,
    )}
  >
    {children}
  </span>
)

/** A small square icon button for list rows and panels. */
export const IconButton = ({
  label,
  icon: Icon,
  onClick,
  className,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
  className?: string
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={label}
    title={label}
    className={cn(
      'flex size-8 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-text/[0.07] hover:text-text',
      className,
    )}
  >
    <Icon size={16} aria-hidden="true" />
  </button>
)

/** The message a `DataList` shows when nothing is in it. */
export const ListEmpty = ({ children }: { children: ReactNode }) => (
  <p className="px-4.5 py-7 text-sm text-text-muted">{children}</p>
)

// ── The panel beside a list ─────────────────────────────────────────

/** The opened item, beside its list: kind, title and a meta line, then whatever the item shows. */
export const DetailPanel = ({
  kind,
  title,
  meta,
  onClose,
  wide,
  children,
}: {
  kind: string
  title: string
  meta?: ReactNode
  onClose: () => void
  /** For long content, like a config file. */
  wide?: boolean
  children: ReactNode
}) => (
  <aside
    aria-label={title}
    className={cn(
      'flex min-w-0 flex-col gap-3.5 self-start rounded-xl border border-border bg-surface-raised p-4.5',
      wide ? 'max-w-[40rem] flex-[1_1_26rem]' : 'max-w-[26rem] flex-[1_1_20rem]',
    )}
  >
    <div className="flex items-start gap-2.5">
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-text-muted uppercase">{kind}</span>
        <span className="font-mono text-base font-semibold break-all text-text">{title}</span>
        {meta && <span className="text-xs text-text-muted">{meta}</span>}
      </span>
      <IconButton label="Close" icon={X} onClick={onClose} />
    </div>
    {children}
  </aside>
)

/** An uppercase label over a block of a panel. */
export const PanelLabel = ({ children }: { children: ReactNode }) => (
  <span className="text-[11px] font-semibold tracking-wider text-text-muted uppercase">{children}</span>
)

/** A secret or a file's content in a code box, with reveal and copy buttons. */
export const ValueBox = ({
  label,
  value,
  masked,
  onReveal,
  onCopy,
  muted,
}: {
  label: string
  value: ReactNode
  /** The value is hidden: the eye shows it. */
  masked?: boolean
  onReveal?: () => void
  onCopy?: () => void
  muted?: boolean
}) => (
  <div className="flex flex-col gap-2">
    <PanelLabel>{label}</PanelLabel>
    <div className="flex items-start gap-1 rounded-lg border border-border bg-ink/50 py-1.5 pr-1.5 pl-3">
      <span
        className={cn(
          'max-h-72 min-w-0 flex-1 overflow-y-auto py-1.5 font-mono text-[13px] leading-relaxed break-all whitespace-pre-wrap',
          masked ? 'tracking-widest text-text-muted' : muted ? 'text-text-muted' : 'text-text',
        )}
      >
        {value}
      </span>
      {onReveal && <IconButton label={masked ? 'Reveal' : 'Hide'} icon={masked ? Eye : EyeOff} onClick={onReveal} />}
      {onCopy && <IconButton label="Copy" icon={Copy} onClick={onCopy} />}
    </div>
  </div>
)

/** Key and value pairs, like a certificate's issuer and dates. */
export const Facts = ({ items }: { items: ReadonlyArray<{ label: string; value: ReactNode; mono?: boolean }> }) => (
  <dl className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm">
    {items.map((f) => (
      <Fragment key={f.label}>
        <dt className="text-text-muted">{f.label}</dt>
        <dd className={cn('break-all text-text', f.mono && 'font-mono text-xs leading-5')}>{f.value}</dd>
      </Fragment>
    ))}
  </dl>
)

export interface VersionItem {
  version: number
  current: boolean
  /** When, who and why. */
  sub: string
  title?: string
  onRollback?: () => void
  /** Shows or hides this version's value; leave out where it can't be shown. */
  onView?: () => void
  /** The value being shown under the row (View toggles it). */
  shown?: ReactNode
}

/** The versions of a variable or a file, newest first, with View and Roll back on the older ones. */
export const VersionList = ({ items, label = 'Versions' }: { items?: readonly VersionItem[]; label?: string }) => (
  <div className="flex flex-col">
    <span className="pb-1.5">
      <PanelLabel>{label}</PanelLabel>
    </span>
    {!items ? (
      <SkeletonText lines={2} />
    ) : (
      <ol className="max-h-64 overflow-y-auto">
        {items.map((v) => (
          <li key={v.version} className="flex flex-col gap-2 border-t border-border/70 py-2">
            <span className="flex items-center gap-2.5">
              <span
                aria-hidden="true"
                className={cn('size-2 shrink-0 rounded-full', v.current ? 'bg-signal' : 'bg-border-strong')}
              />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-center gap-2 font-mono text-[13px] font-semibold text-text">
                  v{v.version}
                  {v.current && <Pill tone="ok">current</Pill>}
                </span>
                <span className="truncate text-xs text-text-muted" title={v.title}>
                  {v.sub}
                </span>
              </span>
              {v.onView && (
                <LoadingButton
                  size="sm"
                  variant="ghost"
                  icon={v.shown === undefined ? <Eye size={14} /> : <EyeOff size={14} />}
                  onClick={v.onView}
                  aria-label={`${v.shown === undefined ? 'View' : 'Hide'} v${v.version}`}
                >
                  {v.shown === undefined ? 'View' : 'Hide'}
                </LoadingButton>
              )}
              {v.onRollback && (
                <LoadingButton size="sm" variant="secondary" onClick={v.onRollback} aria-label={`Roll back to v${v.version}`}>
                  Roll back
                </LoadingButton>
              )}
            </span>
            {v.shown !== undefined && (
              <span className="ml-4.5 rounded-md border border-border bg-ink px-2.5 py-1.5 font-mono text-xs break-all whitespace-pre-wrap text-text">
                {v.shown}
              </span>
            )}
          </li>
        ))}
      </ol>
    )}
  </div>
)

/** The amber note at the top of a panel, e.g. a certificate about to expire. */
export const WarnNote = ({ children }: { children: ReactNode }) => (
  <p className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm leading-snug text-text">{children}</p>
)
