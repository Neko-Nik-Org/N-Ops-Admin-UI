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
 * My vault · Notes: a searchable list, and an editor made of lines (text, headings, bullets, to-dos,
 * code and quotes). Click a line to edit it, pick a type above to change it, and write new lines at
 * the bottom. Changes save by themselves a moment after you stop typing.
 */

import { Check, ChevronLeft, Link2, Plus, Share, Trash2, Users } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SearchInput } from '@/components/form/SearchInput'
import { useCreateMyNote, useDeleteMyNote, useSaveMyNote } from '@/hooks/useMyVault'
import type { MyNote, NoteBlock, NoteBlockType, ShareTarget } from '@/types/myVault'
import { cn } from '@/utils/cn'
import { formatDateTime, formatRelative } from '@/utils/format'
import { shareSummary } from './sharing'

const SAVE_DELAY_MS = 700

const BLOCK_TYPES: ReadonlyArray<{ type: NoteBlockType; label: string; glyph: string }> = [
  { type: 'p', label: 'Text', glyph: 'T' },
  { type: 'h1', label: 'Heading', glyph: 'H1' },
  { type: 'h2', label: 'Subheading', glyph: 'H2' },
  { type: 'li', label: 'Bullet', glyph: '•' },
  { type: 'todo', label: 'To-do', glyph: '☐' },
  { type: 'code', label: 'Code', glyph: '</>' },
  { type: 'quote', label: 'Quote', glyph: '❝' },
]

/** How each type of line looks, read and edited. */
const BLOCK_STYLE: Record<NoteBlockType, { text: string; box: string; wrap: string }> = {
  p: { text: 'text-[15px] leading-[1.7] text-text/85', box: '', wrap: '' },
  li: { text: 'text-[15px] leading-[1.7] text-text/85', box: '', wrap: '' },
  todo: { text: 'text-[15px] leading-[1.7] text-text/85', box: '', wrap: '' },
  h1: { text: 'text-2xl leading-snug font-bold text-text', box: '', wrap: 'mt-4 mb-0.5' },
  h2: { text: 'text-lg leading-normal font-semibold text-text', box: '', wrap: 'mt-3' },
  code: { text: 'font-mono text-[13px] leading-relaxed text-text', box: 'rounded-lg bg-ink/70 px-3 py-2.5', wrap: 'my-1.5' },
  quote: {
    text: 'text-[15px] leading-[1.7] italic text-text/85',
    box: 'border-l-[3px] border-accent-secondary pl-3.5',
    wrap: 'my-1.5',
  },
}

const textOf = (n: { title: string; blocks: readonly NoteBlock[] }) => [n.title, ...n.blocks.map((b) => b.text)].join(' ')
const snippetOf = (n: MyNote) => n.blocks.find((b) => b.text && b.type !== 'h1' && b.type !== 'h2')?.text ?? 'Empty note'

// ── The editor ─────────────────────────────────────────

const NoteEditor = ({ note, onBack, onShare }: { note: MyNote; onBack: () => void; onShare: () => void }) => {
  const save = useSaveMyNote()
  const remove = useDeleteMyNote()
  const [title, setTitle] = useState(note.title)
  const [blocks, setBlocks] = useState<NoteBlock[]>(note.blocks)
  const [editing, setEditing] = useState(-1)
  const [draft, setDraft] = useState('')
  const [newType, setNewType] = useState<NoteBlockType>('p')
  const [newText, setNewText] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [savedAt, setSavedAt] = useState(note.updatedAt)
  // what the server has, to know when there's something to save
  const saved = useRef(JSON.stringify({ title: note.title, blocks: note.blocks }))
  const latest = useRef({ title, blocks })

  const flush = () => {
    const body = JSON.stringify(latest.current)
    if (body === saved.current) return
    saved.current = body
    save
      .mutateAsync({ noteId: note.noteId, input: latest.current })
      .then((n) => setSavedAt(n.updatedAt))
      .catch((e: Error) => toast.error(`Couldn't save: ${e.message}`))
  }
  const flushRef = useRef(flush)

  useEffect(() => {
    latest.current = { title, blocks }
    flushRef.current = flush
  })
  useEffect(() => {
    const t = setTimeout(() => flushRef.current(), SAVE_DELAY_MS)
    return () => clearTimeout(t)
  }, [title, blocks])
  // save what's left when the editor closes
  useEffect(() => () => flushRef.current(), [])

  const curType = editing >= 0 && blocks[editing] ? blocks[editing]!.type : newType
  const words = textOf({ title, blocks }).split(/\s+/).filter(Boolean).length
  const share = shareSummary(note.sharing)
  const shareText = share.private
    ? 'Only you'
    : [share.people && `Shared with ${share.people}`, share.link].filter(Boolean).join(' · ')

  const pickType = (type: NoteBlockType) => {
    if (editing >= 0) setBlocks((bs) => bs.map((b, i) => (i === editing ? { ...b, type } : b)))
    else setNewType(type)
  }
  const doneEditing = () => {
    setBlocks((bs) => bs.map((b, i) => (i === editing ? { ...b, text: draft } : b)))
    setEditing(-1)
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    const text = newText.trim()
    if (!text) return
    setBlocks((bs) => [...bs, newType === 'todo' ? { type: newType, text, done: false } : { type: newType, text }])
    setNewText('')
  }

  return (
    <div className="flex max-w-[55rem] flex-col overflow-hidden rounded-2xl border border-border bg-surface-raised">
      <div className="flex flex-wrap items-center gap-2.5 border-b border-border px-3.5 py-2.5">
        <button
          type="button"
          onClick={() => {
            flush()
            onBack()
          }}
          className="flex h-8.5 items-center gap-1.5 rounded-md pr-2.5 pl-1.5 text-sm font-semibold text-text-muted hover:bg-text/[0.07] hover:text-text"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          Notes
        </button>
        <span className="flex flex-1 items-center gap-1.5 text-xs text-text-muted" aria-live="polite">
          <span aria-hidden="true" className={cn('size-1.5 rounded-full', save.isPending ? 'bg-warning' : 'bg-signal')} />
          {save.isPending ? 'Saving…' : <span title={formatDateTime(savedAt)}>Saved · {formatRelative(savedAt)}</span>}
        </span>
        <span className="text-xs text-text-muted">{shareText}</span>
        <LoadingButton size="sm" icon={<Share size={14} />} onClick={onShare}>
          Share
        </LoadingButton>
        <button
          type="button"
          onClick={() => setDeleting(true)}
          aria-label="Delete note"
          title="Delete note"
          className="flex size-8.5 items-center justify-center rounded-md text-text-muted hover:bg-text/[0.07] hover:text-danger"
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </div>
      <div role="toolbar" aria-label="Block type" className="flex flex-wrap gap-1 border-b border-border bg-ink/50 px-3.5 py-2">
        {BLOCK_TYPES.map((t) => {
          const on = t.type === curType
          return (
            <button
              key={t.type}
              type="button"
              onClick={() => pickType(t.type)}
              aria-pressed={on}
              className={cn(
                'flex h-7.5 items-center gap-1.5 rounded-md border px-2.5 text-xs font-semibold',
                on ? 'border-border bg-surface-raised text-text' : 'border-transparent text-text-muted hover:text-text',
              )}
            >
              <span aria-hidden="true" className="font-mono text-xs font-bold opacity-80">
                {t.glyph}
              </span>
              {t.label}
            </button>
          )
        })}
        <span className="ml-auto self-center text-xs text-text-muted">{words} words</span>
      </div>
      <div className="flex flex-col gap-1.5 px-6 pt-7.5 pb-8.5 sm:px-14">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          aria-label="Note title"
          placeholder="Untitled"
          maxLength={100}
          className="border-none bg-transparent p-0 text-[2rem] leading-tight font-bold tracking-tight text-text outline-none placeholder:text-text-muted"
        />
        <span className="mb-3.5 text-xs text-text-muted">Edited {formatRelative(savedAt)} · click any line to edit it</span>
        {blocks.map((b, i) => {
          const st = BLOCK_STYLE[b.type]
          const done = b.type === 'todo' && !!b.done
          return (
            <div key={i} className={cn('flex items-start gap-2.5', st.wrap)}>
              {b.type === 'todo' && (
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={!!b.done}
                  aria-label={`${b.done ? 'Done' : 'To do'}: ${b.text}`}
                  onClick={() => setBlocks((bs) => bs.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}
                  className={cn(
                    'mt-1 flex size-4.5 shrink-0 items-center justify-center rounded-[5px] border-[1.5px]',
                    b.done ? 'border-signal bg-signal text-ink' : 'border-border-strong',
                  )}
                >
                  {b.done && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                </button>
              )}
              {b.type === 'li' && (
                <span aria-hidden="true" className="w-4.5 shrink-0 text-center text-[15px] leading-[1.7] font-bold text-signal">
                  •
                </span>
              )}
              {editing === i ? (
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={b.type === 'code' ? 4 : 3}
                    aria-label="Edit block"
                    autoFocus
                    className={cn('w-full resize-y rounded-lg border border-signal bg-ink/40 px-2.5 py-2 outline-none', st.text)}
                  />
                  <div className="flex flex-wrap items-center gap-1.5">
                    <LoadingButton size="sm" onClick={doneEditing}>
                      Done
                    </LoadingButton>
                    <LoadingButton
                      size="sm"
                      variant="secondary"
                      className="text-danger"
                      onClick={() => {
                        setBlocks((bs) => bs.filter((_, j) => j !== i))
                        setEditing(-1)
                      }}
                    >
                      Delete line
                    </LoadingButton>
                    <span className="text-xs text-text-muted">Pick a type above to change this line.</span>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (editing >= 0) doneEditing()
                    setEditing(i)
                    setDraft(b.text)
                  }}
                  className={cn(
                    'min-w-0 flex-1 cursor-text text-left break-words whitespace-pre-wrap',
                    st.text,
                    st.box,
                    done && 'text-text-muted line-through',
                  )}
                >
                  {b.text}
                </button>
              )}
            </div>
          )
        })}
        <form
          onSubmit={add}
          className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-dashed border-border px-2.5 py-2"
        >
          <span className="flex h-5.5 shrink-0 items-center rounded-md bg-ink px-2 text-[11px] font-semibold text-text-muted">
            {BLOCK_TYPES.find((t) => t.type === newType)?.label}
          </span>
          <input
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            aria-label="New line"
            placeholder="Write here and press Enter"
            className="min-w-0 flex-1 border-none bg-transparent text-[15px] text-text outline-none placeholder:text-text-muted"
          />
        </form>
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete note"
        confirmLabel="Delete note"
        successMessage={`Deleted ${title || 'the note'}.`}
        onConfirm={() => {
          saved.current = JSON.stringify(latest.current) // nothing left to save
          return remove.mutateAsync(note.noteId).then(onBack)
        }}
        onClose={() => setDeleting(false)}
      >
        <p>
          Delete <span className="font-medium text-text">{title || 'this note'}</span>? Anyone you shared it with loses access,
          and its link stops working. This can't be undone.
        </p>
      </ConfirmDialog>
    </div>
  )
}

// ── The tab ─────────────────────────────────────────

export const NotesTab = ({
  notes,
  openId,
  onOpen,
  onShare,
}: {
  notes: readonly MyNote[]
  /** The note in the editor, or null for the list. */
  openId: number | null
  onOpen: (noteId: number | null) => void
  onShare: (target: ShareTarget) => void
}) => {
  const create = useCreateMyNote()
  const [search, setSearch] = useState('')
  const open = notes.find((n) => n.noteId === openId)

  if (open)
    return (
      <NoteEditor
        key={open.noteId}
        note={open}
        onBack={() => onOpen(null)}
        onShare={() => onShare({ kind: 'note', id: open.noteId })}
      />
    )

  const q = search.trim().toLowerCase()
  const rows = notes.filter((n) => !q || textOf(n).toLowerCase().includes(q))
  const newNote = async () => {
    try {
      const n = await create.mutateAsync()
      setSearch('')
      onOpen(n.noteId)
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="flex max-w-[55rem] flex-col gap-3">
      <div className="flex items-center gap-2.5">
        <SearchInput value={search} onChange={setSearch} placeholder="Search notes" className="flex-1" />
        <LoadingButton icon={<Plus size={15} />} loading={create.isPending} onClick={newNote}>
          New note
        </LoadingButton>
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-surface-raised [&>*+*]:border-t [&>*+*]:border-border/70">
        {rows.map((n) => {
          const s = shareSummary(n.sharing)
          return (
            <button
              key={n.noteId}
              type="button"
              onClick={() => onOpen(n.noteId)}
              className="flex w-full items-center gap-4 px-4.5 py-3.5 text-left hover:bg-text/[0.03]"
            >
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="truncate text-[15px] font-semibold text-text">{n.title || 'Untitled'}</span>
                <span className="truncate text-sm text-text-muted">{snippetOf(n)}</span>
              </span>
              {s.people && (
                <Users size={16} role="img" aria-label="Shared with people" className="shrink-0 text-accent-secondary" />
              )}
              {s.link && <Link2 size={16} role="img" aria-label="Shared by link" className="shrink-0 text-signal" />}
              <span className="w-20 shrink-0 text-right text-xs text-text-muted" title={formatDateTime(n.updatedAt)}>
                {formatRelative(n.updatedAt)}
              </span>
            </button>
          )
        })}
        {!rows.length && (
          <p className="px-4.5 py-6 text-sm text-text-muted">
            {q ? 'No notes match.' : 'No notes yet. Start one with New note.'}
          </p>
        )}
      </div>
    </div>
  )
}
