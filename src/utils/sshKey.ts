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
 * Working out an SSH public key (the `ssh-ed25519 AAAA…` line) from a pasted private key, in the
 * browser, so the private key never leaves the page for this. Reads:
 *
 * - OpenSSH keys (`BEGIN OPENSSH PRIVATE KEY`), even passphrase-protected ones: the format keeps the
 *   public key unencrypted. The comment is added when the key isn't encrypted.
 * - PEM RSA (`BEGIN RSA PRIVATE KEY`) and EC (`BEGIN EC PRIVATE KEY`) keys.
 * - PKCS #8 (`BEGIN PRIVATE KEY`) RSA, EC and Ed25519 keys (Ed25519 through WebCrypto).
 *
 * A passphrase-protected PEM key can't be read without its passphrase; the caller asks for the
 * public key instead.
 */

export type DeriveResult = { ok: true; publicKey: string } | { ok: false; reason: string }

const fail = (reason: string): DeriveResult => ({ ok: false, reason })

// ── bytes ────────────────────────────────────────────────────────

const fromBase64 = (b64: string): Uint8Array => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
const toBase64 = (bytes: Uint8Array): string => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
const fromBase64Url = (b64url: string): Uint8Array => {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/')
  return fromBase64(b64 + '='.repeat((4 - (b64.length % 4)) % 4))
}
const hex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
const text = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)

/** SSH wire format: each part as a uint32 length and its bytes. */
const sshBlob = (...parts: Array<string | Uint8Array>): Uint8Array => {
  const encoded = parts.map((p) => (typeof p === 'string' ? new TextEncoder().encode(p) : p))
  const out = new Uint8Array(encoded.reduce((n, p) => n + 4 + p.length, 0))
  const view = new DataView(out.buffer)
  let at = 0
  for (const p of encoded) {
    view.setUint32(at, p.length)
    out.set(p, at + 4)
    at += 4 + p.length
  }
  return out
}

/** An SSH mpint from a big-endian unsigned number: no extra leading zeros, one 0 byte if the top bit is set. */
const mpint = (n: Uint8Array): Uint8Array => {
  let i = 0
  while (i < n.length - 1 && n[i] === 0) i++
  const trimmed = n.subarray(i)
  return trimmed[0] & 0x80 ? Uint8Array.of(0, ...trimmed) : trimmed
}

/** Reads SSH wire-format fields one after another. */
class SshReader {
  private at = 0
  private readonly bytes: Uint8Array
  private readonly view: DataView
  constructor(bytes: Uint8Array) {
    this.bytes = bytes
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  }
  uint32(): number {
    if (this.at + 4 > this.bytes.length) throw new Error('truncated')
    const v = this.view.getUint32(this.at)
    this.at += 4
    return v
  }
  bytesField(): Uint8Array {
    const len = this.uint32()
    if (this.at + len > this.bytes.length) throw new Error('truncated')
    const v = this.bytes.subarray(this.at, this.at + len)
    this.at += len
    return v
  }
  string(): string {
    return text(this.bytesField())
  }
}

// ── DER (just enough of it) ──────────────────────────────────────

interface Der {
  tag: number
  value: Uint8Array
}

const readDer = (bytes: Uint8Array, at = 0): Der & { end: number } => {
  const tag = bytes[at]
  let len = bytes[at + 1]
  let start = at + 2
  if (len & 0x80) {
    const n = len & 0x7f
    len = 0
    for (let i = 0; i < n; i++) len = len * 256 + bytes[start + i]
    start += n
  }
  if (tag === undefined || start + len > bytes.length) throw new Error('bad DER')
  return { tag, value: bytes.subarray(start, start + len), end: start + len }
}

/** The elements inside a SEQUENCE (or any constructed value). */
const derChildren = (value: Uint8Array): Der[] => {
  const out: Der[] = []
  for (let at = 0; at < value.length;) {
    const d = readDer(value, at)
    out.push({ tag: d.tag, value: d.value })
    at = d.end
  }
  return out
}

const SEQUENCE = 0x30
const INTEGER = 0x02
const OCTET_STRING = 0x04
const BIT_STRING = 0x03
const OID = 0x06

/** Named-curve OIDs (DER value, hex) → the SSH curve name. */
const CURVES: Record<string, string> = {
  '2a8648ce3d030107': 'nistp256',
  '2b81040022': 'nistp384',
  '2b81040023': 'nistp521',
}
const OID_RSA = '2a864886f70d010101'
const OID_EC = '2a8648ce3d0201'
const OID_ED25519 = '2b6570'

const sshLine = (blob: Uint8Array, comment = '') => {
  const type = new SshReader(blob).string()
  return `${type} ${toBase64(blob)}${comment ? ` ${comment}` : ''}`
}

/** PKCS #1 RSAPrivateKey: SEQUENCE { version, n, e, … }. */
const fromPkcs1 = (der: Uint8Array): DeriveResult => {
  const outer = readDer(der)
  const [, n, e] = derChildren(outer.value)
  if (outer.tag !== SEQUENCE || n?.tag !== INTEGER || e?.tag !== INTEGER) return fail("This isn't a valid RSA private key.")
  return { ok: true, publicKey: sshLine(sshBlob('ssh-rsa', mpint(e.value), mpint(n.value))) }
}

/** SEC 1 ECPrivateKey: SEQUENCE { 1, d, [0] curve, [1] public point }; `curveOid` when the curve is given outside (PKCS #8). */
const fromSec1 = (der: Uint8Array, curveOid?: string): DeriveResult => {
  const outer = readDer(der)
  if (outer.tag !== SEQUENCE) return fail("This isn't a valid EC private key.")
  const parts = derChildren(outer.value)
  const params = parts.find((p) => p.tag === 0xa0)
  const pub = parts.find((p) => p.tag === 0xa1)
  const oid = params ? readDer(params.value) : undefined
  const curve = CURVES[oid?.tag === OID ? hex(oid.value) : (curveOid ?? '')]
  if (!curve) return fail('Only NIST P-256, P-384 and P-521 EC keys are supported.')
  const bits = pub ? readDer(pub.value) : undefined
  // a BIT STRING: one byte of unused bits (0), then the uncompressed point
  if (bits?.tag !== BIT_STRING || bits.value[1] !== 0x04)
    return fail("This EC key doesn't carry its public key. Paste the public key instead.")
  return { ok: true, publicKey: sshLine(sshBlob(`ecdsa-sha2-${curve}`, curve, bits.value.subarray(1))) }
}

/** PKCS #8 PrivateKeyInfo: SEQUENCE { 0, SEQUENCE { algorithm, params }, OCTET STRING key }. */
const fromPkcs8 = async (der: Uint8Array): Promise<DeriveResult> => {
  const outer = readDer(der)
  const [, alg, key] = outer.tag === SEQUENCE ? derChildren(outer.value) : []
  if (alg?.tag !== SEQUENCE || key?.tag !== OCTET_STRING) return fail("This isn't a valid private key.")
  const [algOid, params] = derChildren(alg.value)
  switch (hex(algOid.value)) {
    case OID_RSA:
      return fromPkcs1(key.value)
    case OID_EC:
      return fromSec1(key.value, params?.tag === OID ? hex(params.value) : undefined)
    case OID_ED25519:
      try {
        const k = await crypto.subtle.importKey('pkcs8', new Uint8Array(der), { name: 'Ed25519' }, true, ['sign'])
        const { x } = await crypto.subtle.exportKey('jwk', k)
        if (!x) throw new Error('no public key')
        return { ok: true, publicKey: sshLine(sshBlob('ssh-ed25519', fromBase64Url(x))) }
      } catch {
        return fail("This browser can't read Ed25519 keys in this format. Paste the public key instead.")
      }
    default:
      return fail('This key type isn’t supported. Use an Ed25519, ECDSA or RSA key.')
  }
}

/** Number of fields after the key type in an OpenSSH private key, before its comment. */
const PRIVATE_FIELDS: Record<string, number> = {
  'ssh-ed25519': 2,
  'ssh-rsa': 6,
  'ecdsa-sha2-nistp256': 3,
  'ecdsa-sha2-nistp384': 3,
  'ecdsa-sha2-nistp521': 3,
}

const OPENSSH_MAGIC = 'openssh-key-v1\0'

/** OpenSSH's own format: the public key sits in the clear before the (maybe encrypted) private part. */
const fromOpenSsh = (bytes: Uint8Array): DeriveResult => {
  if (text(bytes.subarray(0, OPENSSH_MAGIC.length)) !== OPENSSH_MAGIC) return fail("This isn't a valid OpenSSH private key.")
  const r = new SshReader(bytes.subarray(OPENSSH_MAGIC.length))
  const cipher = r.string()
  r.string() // kdf name
  r.bytesField() // kdf options
  if (r.uint32() < 1) return fail('This key file has no keys in it.')
  const blob = r.bytesField()
  let comment = ''
  if (cipher === 'none') {
    try {
      const p = new SshReader(r.bytesField())
      p.uint32() // check ints
      p.uint32()
      const fields = PRIVATE_FIELDS[p.string()]
      if (fields !== undefined) {
        for (let i = 0; i < fields; i++) p.bytesField()
        comment = p.string().trim()
      }
    } catch {
      // the comment is only a nicety
    }
  }
  return { ok: true, publicKey: sshLine(blob, comment) }
}

const PEM = /-----BEGIN ([A-Z0-9 ]+)-----([\s\S]*?)-----END \1-----/

/** The SSH public key for a pasted private key, or why it can't be worked out. */
export const publicKeyFromPrivate = async (privateKey: string): Promise<DeriveResult> => {
  const m = PEM.exec(privateKey)
  if (!m) return fail('Paste the whole private key, from -----BEGIN to -----END.')
  const [, label, body] = m
  // a legacy encrypted PEM key has headers like "Proc-Type: 4,ENCRYPTED" before the data
  if (/Proc-Type:\s*4,ENCRYPTED/i.test(body) || label === 'ENCRYPTED PRIVATE KEY')
    return fail("This key is protected by a passphrase, so its public key can't be read. Paste the public key.")
  let bytes: Uint8Array
  try {
    bytes = fromBase64(body.replace(/^[A-Za-z-]+:.*$/gm, '').replace(/\s+/g, ''))
  } catch {
    return fail('The private key is damaged: its text isn’t valid base64.')
  }
  try {
    switch (label) {
      case 'OPENSSH PRIVATE KEY':
        return fromOpenSsh(bytes)
      case 'RSA PRIVATE KEY':
        return fromPkcs1(bytes)
      case 'EC PRIVATE KEY':
        return fromSec1(bytes)
      case 'PRIVATE KEY':
        return await fromPkcs8(bytes)
      default:
        return fail(`A "${label}" isn't a private key this form can read.`)
    }
  } catch {
    return fail('The private key is damaged or cut short.')
  }
}

/** The key type and base64 body of a public key line, ignoring its comment, for comparing two keys. */
export const publicKeyCore = (publicKey: string): string => publicKey.trim().split(/\s+/).slice(0, 2).join(' ')
