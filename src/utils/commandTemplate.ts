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
 * Command templates: parsing `{name:type}` placeholders, checking values by type, matching a typed
 * line against a template, and the save-time checks (V1–V11). Pure functions; the Command library's
 * tester and New command form use them as a dry run of what the agent checks on a server.
 */

import type { Command, TemplatePart, TemplateRule } from '@/types/command'

/** Help text per placeholder type. */
export const PLACEHOLDER_HINTS: Record<string, string> = {
  string: 'Letters, numbers, . _ - (up to 128). No spaces or symbols.',
  int: 'A whole number, digits only.',
  path: 'Absolute path. Letters, numbers, . _ - /. No ".." or spaces.',
  text: 'Anything, spaces and symbols included. Always one argument.',
  enum: 'Exactly one of the listed values.',
}

const KNOWN_TYPES = ['string', 'int', 'path', 'text']

/** Splits a template into words; `{…}` words become placeholders (repeated names get a number). */
export const parseTemplate = (template: string): TemplatePart[] => {
  const seen: Record<string, number> = {}
  return template
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((word): TemplatePart => {
      const m = /^\{(.+)\}$/.exec(word)
      if (!m) return { word, placeholder: false }
      let inner = m[1]!
      let name = ''
      const colon = inner.indexOf(':')
      if (colon >= 0) {
        name = inner.slice(0, colon)
        inner = inner.slice(colon + 1)
      }
      const isEnum = inner.includes('|')
      const type = isEnum ? 'enum' : inner
      const choices = isEnum ? inner.split('|') : []
      if (!name) name = isEnum ? 'choice' : type
      seen[name] = (seen[name] ?? 0) + 1
      if (seen[name] > 1) name = `${name}${seen[name]}`
      return { word, placeholder: true, name, type, choices }
    })
}

/** The type as shown in labels: `int`, or the choices `start|stop`. */
export const typeLabel = (p: Extract<TemplatePart, { placeholder: true }>) => (p.type === 'enum' ? p.choices.join('|') : p.type)

const describeChar = (c: string) => (c === ' ' ? 'space' : c)

/** Why `value` isn't valid for placeholder `p`, or '' when it is. */
export const checkValue = (p: Extract<TemplatePart, { placeholder: true }>, value: string): string => {
  if (!value) return 'Empty. Fill in a value.'
  if (value.startsWith('-')) return 'Starts with "-", so the program would read it as an option. Blocked for every type.'
  switch (p.type) {
    case 'string': {
      if (value.length > 128) return 'Too long: 128 characters at most.'
      const bad = /[^A-Za-z0-9._-]/.exec(value)
      return bad ? `"${describeChar(bad[0])}" isn't allowed. {string} takes letters, numbers, . _ - only.` : ''
    }
    case 'int':
      return /^[0-9]{1,9}$/.test(value) ? '' : 'Must be a whole number, digits only.'
    case 'path': {
      if (!value.startsWith('/')) return 'Must be an absolute path starting with /.'
      if (value.length > 4096) return 'Too long: 4096 characters at most.'
      const bad = /[^A-Za-z0-9._/-]/.exec(value)
      if (bad) return `"${describeChar(bad[0])}" isn't allowed in a path.`
      // the trailing slash of a folder is fine; other empty or "." segments hide what the path points to
      const segs = value.replace(/\/$/, '').split('/').slice(1)
      if (segs.includes('..')) return `".." is blocked, so a path can't climb out of where it points.`
      if (value !== '/' && segs.some((seg) => seg === '' || seg === '.')) return 'Write the path plainly: no // or /./ in it.'
      if (segs.some((seg) => seg.length > 255)) return 'A folder or file name in it is longer than 255 characters.'
      return ''
    }
    case 'text':
      if (/[\n\r\0]/.test(value)) return `Newlines aren't allowed.`
      return value.length > 4096 ? 'Too long: 4096 characters at most.' : ''
    case 'enum':
      return p.choices.includes(value) ? '' : `Must be one of: ${p.choices.join(', ')}.`
    default:
      return 'Unknown type.'
  }
}

/** A plausible valid value for a placeholder, to pre-fill the tester. */
export const sampleValue = (p: Extract<TemplatePart, { placeholder: true }>, parts: readonly TemplatePart[]): string => {
  const n = p.name.toLowerCase()
  if (p.type === 'enum') return p.choices[p.choices.length > 2 ? 2 : 0] ?? ''
  if (p.type === 'int') return '50'
  if (p.type === 'path') return parts[0]?.word === 'tail' ? '/var/log/nginx/error.log' : '/var/www'
  if (p.type === 'text') return n.includes('pattern') ? 'timed out' : '{"test":"cats?;no"}'
  if (n.includes('queue')) return 'A1B2C3D4E5'
  if (n.includes('key')) return 'feature_flags'
  return 'nginx'
}

/** Sample values keyed by word index. */
export const sampleValues = (parts: readonly TemplatePart[]): Record<number, string> =>
  Object.fromEntries(parts.flatMap((p, i) => (p.placeholder ? [[i, sampleValue(p, parts)]] : [])))

/** Shell-quotes a value only when it needs it, so the "same as typing" line reads naturally. */
export const quoteValue = (v: string) => (/^[A-Za-z0-9._/:=@%+,-]+$/.test(v) ? v : `'${v.replace(/'/g, `'\\''`)}'`)

/** The command line a user would type for these values. */
export const lineFromValues = (parts: readonly TemplatePart[], values: Record<number, string>) =>
  parts.map((p, i) => (p.placeholder ? quoteValue(values[i] ?? '') : p.word)).join(' ')

/** A one-click example for the tester; `ok` is whether it should pass. */
export interface TemplateExample {
  label: string
  line: string
  ok: boolean
}

/** A valid line plus the attacks that matter for this template's placeholders. */
export const exampleLines = (parts: readonly TemplatePart[]): TemplateExample[] => {
  const base = sampleValues(parts)
  const line = (over: Record<number, string> = {}) => lineFromValues(parts, { ...base, ...over })
  const phs = parts.flatMap((p, i) => (p.placeholder ? [{ p, i }] : []))
  const find = (...types: string[]) => phs.find((x) => types.includes(x.p.type))
  const ex: TemplateExample[] = [{ label: 'Valid', line: line(), ok: true }]

  const strOrPath = find('string', 'path')
  if (strOrPath) {
    const raw = line().split(' ')
    raw[strOrPath.i] = `${base[strOrPath.i]};reboot`
    ex.push({ label: 'Chain a command', line: raw.join(' '), ok: false })
    ex.push({ label: 'Same, quoted', line: line({ [strOrPath.i]: `${base[strOrPath.i]};reboot` }), ok: false })
  }
  if (phs[0]) ex.push({ label: 'Option injection', line: line({ [phs[0].i]: '--help' }), ok: false })
  const int = find('int')
  if (int) ex.push({ label: 'Wrong type', line: line({ [int.i]: 'fifty' }), ok: false })
  const path = find('path')
  if (path) ex.push({ label: 'Escape with ..', line: line({ [path.i]: '/var/www/../../etc/shadow' }), ok: false })
  const choice = find('enum')
  if (choice) ex.push({ label: 'Not a choice', line: line({ [choice.i]: 'mask' }), ok: false })
  const text = find('text')
  if (text) ex.push({ label: 'Symbols in text', line: line({ [text.i]: '$(cat /etc/passwd)' }), ok: true })
  if (!phs.length) {
    ex.push({ label: 'Extra word', line: `${line()} /tmp`, ok: false })
    ex.push({ label: 'Chain with &&', line: `${line()} && reboot`, ok: false })
  }
  ex.push({ label: 'Redirect', line: `${line()} > /etc/motd`, ok: false })
  return ex
}

/**
 * Splits a typed line into words the way a POSIX shell would quote them, but refuses anything a
 * shell would act on (pipes, chaining, redirects, substitution), since commands run without one.
 */
export const tokenizeLine = (line: string): { words: string[] } | { error: string } => {
  const words: string[] = []
  let cur = ''
  let inWord = false
  let quote = ''
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!
    if (quote === "'") {
      if (ch === "'") quote = ''
      else cur += ch
      continue
    }
    if (quote === '"') {
      const next = line[i + 1]
      if (ch === '\\' && (next === '"' || next === '\\')) {
        cur += next
        i++
      } else if (ch === '"') quote = ''
      else cur += ch
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      inWord = true
      continue
    }
    if (/\s/.test(ch)) {
      if (inWord) words.push(cur)
      cur = ''
      inWord = false
      continue
    }
    if (ch === '|')
      return {
        error: 'A pipe "|" outside quotes. Pipes are checked part by part on the server, and this tester checks one command.',
      }
    if (';&><`'.includes(ch) || (ch === '$' && line[i + 1] === '(')) {
      const sym = ch === '&' && line[i + 1] === '&' ? '&&' : ch === '$' ? '$(' : ch
      return {
        error: `"${sym}" outside quotes. Command mode runs no shell, so it can't chain, redirect or substitute. Use SSH for that.`,
      }
    }
    cur += ch
    inWord = true
  }
  if (quote) return { error: 'A quote was opened and never closed.' }
  if (inWord) words.push(cur)
  return { words }
}

/** One word of the "type a command" breakdown. */
export interface WordCheck {
  word: string
  /** The template word or `{name:type}` it was matched to. */
  role: string
  literal: boolean
  ok: boolean
  message: string
}

/** Result of checking a command (typed or filled in) against a template. */
export interface MatchResult {
  ok: boolean
  /** Why it was rejected; empty when ok. */
  reason: string
  /** Nothing typed yet. */
  empty?: boolean
  rows: WordCheck[]
  /** The arguments the program would receive. */
  argv: string[]
}

/** Checks a typed line word by word against the template. */
export const matchLine = (parts: readonly TemplatePart[], line: string): MatchResult => {
  if (!line.trim()) return { ok: false, reason: 'Type a command to check it.', empty: true, rows: [], argv: [] }
  const t = tokenizeLine(line)
  if ('error' in t) return { ok: false, reason: t.error, rows: [], argv: [] }
  const { words } = t
  const rows: WordCheck[] = []
  let firstErr = ''
  for (let i = 0; i < Math.max(words.length, parts.length); i++) {
    const w = words[i]
    const p = parts[i]
    if (w === undefined) {
      rows.push({
        word: '(missing)',
        role: p!.placeholder ? `{${p!.name}}` : p!.word,
        literal: !p!.placeholder,
        ok: false,
        message: 'Missing word.',
      })
      firstErr ||= `Too few words: expected ${parts.length}, got ${words.length}.`
    } else if (!p) {
      rows.push({ word: w, role: '(nothing)', literal: true, ok: false, message: 'Extra word, not in the template.' })
      firstErr ||= `Too many words: expected ${parts.length}, got ${words.length}.`
    } else if (!p.placeholder) {
      const ok = w === p.word
      rows.push({ word: w, role: p.word, literal: true, ok, message: ok ? 'Fixed word matches.' : `Expected "${p.word}".` })
      if (!ok)
        firstErr ||=
          i === 0
            ? `This line is for a different program than "${p.word}".`
            : `Expected "${p.word}" in word ${i + 1}, got "${w}".`
    } else {
      const err = checkValue(p, w)
      rows.push({
        word: w,
        role: `{${p.name}:${typeLabel(p)}}`,
        literal: false,
        ok: !err,
        message: err || `Valid ${p.type === 'enum' ? 'choice' : p.type}.`,
      })
      if (err) firstErr ||= `${p.name}: ${err}`
    }
  }
  return { ok: !firstErr, reason: firstErr, rows, argv: words }
}

/** Checks filled-in values (the "Fill in values" tester). */
export const matchValues = (parts: readonly TemplatePart[], values: Record<number, string>): MatchResult => {
  for (const [i, p] of parts.entries()) {
    if (!p.placeholder) continue
    const err = checkValue(p, values[i] ?? '')
    if (err) return { ok: false, reason: `${p.name}: ${err}`, rows: [], argv: [] }
  }
  return { ok: true, reason: '', rows: [], argv: parts.map((p, i) => (p.placeholder ? (values[i] ?? '') : p.word)) }
}

const RULES: ReadonlyArray<[code: string, label: string]> = [
  ['V1', 'Starts with a fixed program name'],
  ['V2', 'Program is a plain name or an absolute path'],
  ['V3', 'No shell symbols in the fixed words'],
  ['V4', 'Placeholders are whole words'],
  ['V5', 'Only known placeholder types'],
  ['V6', 'Choices are plain words, at least two'],
  ['V7', 'Not an interactive program'],
  ['V8', "Program can't run arbitrary code"],
  ['V9', 'Not already in the library'],
  ['V10', 'Value names are plain and unique'],
  ['V11', 'Within the size limits'],
]

/** Size limits for a new command. */
export const TEMPLATE_MAX_LENGTH = 512
export const TEMPLATE_MAX_PLACEHOLDERS = 16
export const DESCRIPTION_MAX_LENGTH = 255

/** Programs that run another program given as their arguments. */
const WRAPPERS = [
  'timeout',
  'nice',
  'ionice',
  'nohup',
  'stdbuf',
  'setsid',
  'xargs',
  'chroot',
  'nsenter',
  'unshare',
  'systemd-run',
  'runuser',
  'doas',
  'pkexec',
  'flock',
  'time',
  'strace',
  'ltrace',
  'busybox',
]

/** Container tools; with one of these sub-commands they run a program inside a container. */
const CONTAINER_TOOLS = ['docker', 'podman', 'nerdctl', 'kubectl', 'crictl']
const CONTAINER_RUN = ['exec', 'run', 'debug']

const INTERACTIVE = ['htop', 'vi', 'vim', 'nano', 'less', 'more', 'man', 'screen', 'tmux', 'watch']
const CODE_RUNNERS = [
  'sh',
  'bash',
  'zsh',
  'dash',
  'python',
  'python3',
  'perl',
  'ruby',
  'node',
  'php',
  'awk',
  'gawk',
  'sed',
  'find',
  'xargs',
  'env',
  'sudo',
  'su',
  'mysql',
  'psql',
  'curl',
  'wget',
  'ksh',
  'csh',
  'tcsh',
  'fish',
  'ash',
  'pwsh',
  'powershell',
  'lua',
  'luajit',
  'tclsh',
  'expect',
  'irb',
  'rscript',
  'julia',
  'deno',
  'bun',
  'gdb',
  'ssh',
  'scp',
  'rsync',
  'socat',
  'nc',
  'ncat',
  'tar',
  'zip',
  'make',
  'git',
  'crontab',
  'at',
  'mongo',
  'mongosh',
  'redis-cli',
  'sqlite3',
]

/** Program name without its folder and version suffix: `/usr/bin/python3.11` → `python`. */
const baseProgram = (word: string) => (word.split('/').pop() ?? '').toLowerCase().replace(/[\d.]+$/, '')

const RUNNER_NAMES = new Set(CODE_RUNNERS.map(baseProgram))

/** A template's shape with value names left out, so `{n:int}` and `{lines:int}` compare equal. */
export const templateShape = (template: string) =>
  parseTemplate(template)
    .map((p) => (!p.placeholder ? p.word : p.type === 'enum' ? `{${[...p.choices].sort().join('|')}}` : `{${p.type}}`))
    .join(' ')

/** Normalised template text (single spaces), used for duplicate checks and saving. */
export const normaliseTemplate = (template: string) =>
  parseTemplate(template)
    .map((p) => p.word)
    .join(' ')

/**
 * The checks a new template must pass before it's saved. A "fail" blocks saving; a "warn" needs the
 * admin to confirm. All "idle" while the template is empty.
 */
export const templateRules = (template: string, library: readonly Command[]): TemplateRule[] => {
  if (!template.trim()) return RULES.map(([code, label]) => ({ code, label, state: 'idle', message: '' }))
  const parts = parseTemplate(template)
  const literals = parts.filter((p) => !p.placeholder)
  const phs = parts.filter((p): p is Extract<TemplatePart, { placeholder: true }> => p.placeholder)
  const prog = parts[0]
  const fixedProg = prog && !prog.placeholder ? prog.word : ''
  const progName = fixedProg.split('/').pop() ?? ''
  const pass = ['pass', ''] as const
  const res: Record<string, readonly [TemplateRule['state'], string]> = {}

  res.V1 = fixedProg
    ? pass
    : ['fail', 'The first word must be a fixed program, never a placeholder. Otherwise anyone could run any program.']
  const plainName = /^[A-Za-z0-9._-]+$/.test(fixedProg) && !/^\.+$/.test(fixedProg)
  const absPath = /^\/[A-Za-z0-9._/-]+$/.test(fixedProg) && !fixedProg.split('/').some((seg) => seg === '.' || seg === '..')
  res.V2 =
    plainName || absPath ? pass : ['fail', 'Use a plain program name like journalctl, or an absolute path like /usr/bin/php.']
  const sym = literals.find((p) => /[;|&$`<>()'"\\]/.test(p.word))
  res.V3 = sym
    ? [
        'fail',
        `"${sym.word}" has a shell symbol. Nothing would chain without a shell, but it looks like it would, so it is refused.`,
      ]
    : pass
  const broken = literals.find((p) => p.word.includes('{') || p.word.includes('}'))
  res.V4 = broken
    ? ['fail', `"${broken.word}" puts a placeholder inside a word. Placeholders must stand alone, like --lines {n:int}.`]
    : pass
  const unknown = phs.find((p) => p.type !== 'enum' && !KNOWN_TYPES.includes(p.type))
  res.V5 = unknown ? ['fail', `{${unknown.type}} isn't a type. Use string, int, path, text or a|b choices.`] : pass
  const badEnum = phs.find(
    (p) =>
      p.type === 'enum' &&
      (p.choices.length < 2 ||
        p.choices.some((c) => !/^[A-Za-z0-9._-]+$/.test(c) || c.startsWith('-')) ||
        new Set(p.choices).size !== p.choices.length),
  )
  res.V6 = badEnum ? ['fail', 'Choices must be plain words (letters, numbers, . _ -), at least two, no repeats.'] : pass
  const interactive = INTERACTIVE.includes(progName) || (progName === 'top' && !literals.some((p) => p.word === '-b'))
  res.V7 = interactive ? ['fail', `${progName} is interactive and needs a real terminal. Use SSH or the built-in views.`] : pass
  const isRunner = (w: string) => RUNNER_NAMES.has(baseProgram(w))
  const wrapper = WRAPPERS.includes(baseProgram(fixedProg))
  // a wrapper's later fixed words may name the program it starts (timeout 5 bash -c …)
  const runner = isRunner(fixedProg) ? fixedProg : wrapper ? literals.slice(1).find((p) => isRunner(p.word))?.word : undefined
  const container = CONTAINER_TOOLS.includes(baseProgram(fixedProg)) && literals.some((p) => CONTAINER_RUN.includes(p.word))
  res.V8 = !phs.length
    ? pass
    : runner
      ? ['warn', `${runner.split('/').pop()} with a placeholder can run any code or read any file. Prefer SSH for this.`]
      : wrapper
        ? ['warn', `${progName} runs another program, so a placeholder could choose what runs. Prefer SSH for this.`]
        : container
          ? ['warn', `${progName} exec/run starts a program inside a container, often as root. Prefer SSH for this.`]
          : pass

  const shape = templateShape(template)
  const dup = library.find((c) => templateShape(c.template) === shape)
  res.V9 = !dup
    ? pass
    : [
        'fail',
        dup.archived
          ? `Same as the archived command "${dup.template}". Archived templates can't be added again.`
          : dup.template === normaliseTemplate(template)
            ? 'This exact template is already in the library.'
            : `Same command as "${dup.template}", only the value names differ.`,
      ]

  const named = parts.flatMap((p) => {
    if (!p.placeholder) return []
    const inner = p.word.slice(1, -1)
    const colon = inner.indexOf(':')
    return colon < 0 ? [] : [inner.slice(0, colon)]
  })
  const badName = named.find((n) => !/^[A-Za-z_][A-Za-z0-9_]{0,31}$/.test(n))
  const repeated = named.find((n, i) => named.indexOf(n) !== i)
  res.V10 =
    badName !== undefined
      ? [
          'fail',
          badName
            ? `"${badName}" isn't a valid name. Use letters, numbers and _ (up to 32), starting with a letter.`
            : 'A placeholder has ":" but no name before it. Write it like {lines:int}.',
        ]
      : repeated
        ? ['fail', `The name "${repeated}" is used twice. Give each value its own name.`]
        : pass

  res.V11 =
    template.trim().length > TEMPLATE_MAX_LENGTH
      ? ['fail', `Too long: ${TEMPLATE_MAX_LENGTH} characters at most.`]
      : phs.length > TEMPLATE_MAX_PLACEHOLDERS
        ? ['fail', `Too many placeholders: ${TEMPLATE_MAX_PLACEHOLDERS} at most.`]
        : pass

  return RULES.map(([code, label]) => ({ code, label, state: res[code]![0], message: res[code]![1] }))
}
