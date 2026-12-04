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
/** Tests for src/utils/sshKey.ts: public keys worked out from private keys, checked against `ssh-keygen -y`. Throwaway test keys. */

import { describe, expect, it } from 'vitest'
import { publicKeyCore, publicKeyFromPrivate } from '@/utils/sshKey'

const KEYS = {
  ed: {
    privateKey: `-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW
QyNTUxOQAAACD9KM8/WkS59mzShHnMe2sSP2MkqCwROpMCo6HE0u7t9wAAAJCBzuUXgc7l
FwAAAAtzc2gtZWQyNTUxOQAAACD9KM8/WkS59mzShHnMe2sSP2MkqCwROpMCo6HE0u7t9w
AAAECNIx9sYXn+7RmoB9URAVvxW2Wk8Y+G7GNhH0RM5QN6pP0ozz9aRLn2bNKEecx7axI/
YySoLBE6kwKjocTS7u33AAAAB21lQGhvc3QBAgMEBQY=
-----END OPENSSH PRIVATE KEY-----`,
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIP0ozz9aRLn2bNKEecx7axI/YySoLBE6kwKjocTS7u33',
  },
  edenc: {
    privateKey: `-----BEGIN OPENSSH PRIVATE KEY-----
b3BlbnNzaC1rZXktdjEAAAAACmFlczI1Ni1jdHIAAAAGYmNyeXB0AAAAGAAAABDUXXMNlO
lfEQxJ52/Vi2w7AAAAGAAAAAEAAAAzAAAAC3NzaC1lZDI1NTE5AAAAIM2nGnp646V6TToq
/d52k7+0TZr6NJgDvfj0Hm9940+mAAAAkH+N8WOIxf4sF6q8Ffk+A2upNZ5C/bqAUutDYR
no7kXST0GANw2Qfenn/Jbk3WckdQeOSBPEaNx6xlzp4QA9i2QBWxV4wBCeNYycK6CEguOE
B5tw4GwToBLUDGK1Vqw9PIY3i/tHUSKqKJjvnZa23+LPrsCSbgFuh0CtmTCEG8s7qbgo0f
IkoxygBGe7xL4vww==
-----END OPENSSH PRIVATE KEY-----`,
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIM2nGnp646V6TToq/d52k7+0TZr6NJgDvfj0Hm9940+m',
  },
  rsasmall: {
    privateKey: `-----BEGIN RSA PRIVATE KEY-----
MIICXgIBAAKBgQDDnSLXP1/z+SJGsRf0krIvfhHbcg+0+mm+DZL3CXXwIP5ziJMC
kYN8LNURIVE3s14pFRvrzgvV8NJ554KtFIv34vrHBklhl1L9XkdRKouL4Qe+hNqU
YMngItWTRkhiGies1IAd5gpjK5J1uk0/Cj3XA0xWA4/OaS1aGyEGCy98FQIDAQAB
AoGBAKSsbP8tX9agPaWrQhJnSE/I3rmRXP2q7UfMX5NNyJY9AFg8eh3oZ/sqNrg0
Bw5QFo2ZMqchDz+se1OafJy+NlEdgZohG1xEd/Ton9Ta6oEdyPLcxs4apyM1Q6yc
ndf6e/vtcHdUBOtOj/y2hpYxhQs/2J5pOMjyyv8jufPGkuClAkEA/TRiNvrGkinN
0cfKLbptH8nIS8vZsQNOZ3Xqrw6eL8JAZ3pDy2ay9QhMe2ltA7OYgbuRxDx2ANYI
ljuBqYQb5wJBAMXF/LXHjGsiv4Y9ZhONQhx4mvLI049nsrK3O2qqGr1wMPvmSnxI
8KS8jADqRE+pnMjY/SUupoakLXw5RzjpiKMCQQCigw+SeAwg3cHjJdcG2IOXhnwO
4ex7p0KYNt+Esd4niwapI5kFoIm1qTjlcLnuSUPV6FxbVe7rBHSIb/L9qPP7AkAW
NSAmTUzwLsuwyC4xHdiBl+1WO8S9wpgnRzntxUIRaYqmjnposEwNQ3q5E5UuGM6Z
Ivxx82YRklflLg1YT6jfAkEAr41HxHFxAu7NU+FSpJQzVc3os1cbORNS5NlrozLs
jfcsgEvl+kCnpunJUgKV2FgHxKPCFHvr/GbPaG6OaeDdCA==
-----END RSA PRIVATE KEY-----`,
    publicKey:
      'ssh-rsa AAAAB3NzaC1yc2EAAAADAQABAAAAgQDDnSLXP1/z+SJGsRf0krIvfhHbcg+0+mm+DZL3CXXwIP5ziJMCkYN8LNURIVE3s14pFRvrzgvV8NJ554KtFIv34vrHBklhl1L9XkdRKouL4Qe+hNqUYMngItWTRkhiGies1IAd5gpjK5J1uk0/Cj3XA0xWA4/OaS1aGyEGCy98FQ==',
  },
  ecpem: {
    privateKey: `-----BEGIN EC PRIVATE KEY-----
MIGkAgEBBDB86wAB6R2ojgsawVM7CLCJgI9iEyVVHMCdlQpBcs5o3Bxw+urOdxda
rAlgvfulbMWgBwYFK4EEACKhZANiAASXeSB+FPHlvmJy283tbyFxhk8VrZD9ls2J
qST3OzW43UXdfzvlNMHtdPnWqCrGwE31r4LrY6BHVAB6aq5XN/r4WQbaM6aa8lv1
aWPgYYUdzmh1BntZ78NbAE9MoI+/xKE=
-----END EC PRIVATE KEY-----`,
    publicKey:
      'ecdsa-sha2-nistp384 AAAAE2VjZHNhLXNoYTItbmlzdHAzODQAAAAIbmlzdHAzODQAAABhBJd5IH4U8eW+YnLbze1vIXGGTxWtkP2WzYmpJPc7NbjdRd1/O+U0we10+daoKsbATfWvgutjoEdUAHpqrlc3+vhZBtozppryW/VpY+BhhR3OaHUGe1nvw1sAT0ygj7/EoQ==',
  },
  'ec8.pem': {
    privateKey: `-----BEGIN PRIVATE KEY-----
MIGHAgEAMBMGByqGSM49AgEGCCqGSM49AwEHBG0wawIBAQQg8HHGJ8NRIN+mCyiV
M9HU9xP98JhaYVkT0oIcI8q+AfGhRANCAAQBgFYi4le+ugHRbSMwkRzwjZ+Q+nOt
hUUFrfM1XxX5lBakraF3okQC3vHlmouVVQ+mJR4+y9SF2/YF0UQLwsay
-----END PRIVATE KEY-----`,
    publicKey:
      'ecdsa-sha2-nistp256 AAAAE2VjZHNhLXNoYTItbmlzdHAyNTYAAAAIbmlzdHAyNTYAAABBBAGAViLiV766AdFtIzCRHPCNn5D6c62FRQWt8zVfFfmUFqStoXeiRALe8eWai5VVD6YlHj7L1IXb9gXRRAvCxrI=',
  },
}

describe('publicKeyFromPrivate', () => {
  it('reads an OpenSSH Ed25519 key, with its comment', async () => {
    const r = await publicKeyFromPrivate(KEYS['ed'].privateKey)
    expect(r.ok && publicKeyCore(r.publicKey)).toBe(KEYS['ed'].publicKey)
  })
  it('reads a passphrase-protected OpenSSH key', async () => {
    const r = await publicKeyFromPrivate(KEYS['edenc'].privateKey)
    expect(r.ok && publicKeyCore(r.publicKey)).toBe(KEYS['edenc'].publicKey)
  })
  it('reads a PEM RSA key', async () => {
    const r = await publicKeyFromPrivate(KEYS['rsasmall'].privateKey)
    expect(r.ok && publicKeyCore(r.publicKey)).toBe(KEYS['rsasmall'].publicKey)
  })
  it('reads a PEM EC key (P-384)', async () => {
    const r = await publicKeyFromPrivate(KEYS['ecpem'].privateKey)
    expect(r.ok && publicKeyCore(r.publicKey)).toBe(KEYS['ecpem'].publicKey)
  })
  it('reads a PKCS #8 EC key (P-256)', async () => {
    const r = await publicKeyFromPrivate(KEYS['ec8.pem'].privateKey)
    expect(r.ok && publicKeyCore(r.publicKey)).toBe(KEYS['ec8.pem'].publicKey)
  })

  it('adds the comment of an unencrypted OpenSSH key', async () => {
    const r = await publicKeyFromPrivate(KEYS.ed.privateKey)
    expect(r.ok && r.publicKey.endsWith(' me@host')).toBe(true)
  })

  it('reads a key pasted with extra text and blank lines around it', async () => {
    const r = await publicKeyFromPrivate(`\n  key:\n${KEYS.ed.privateKey}\n\n`)
    expect(r.ok).toBe(true)
  })

  it('explains what it cannot read', async () => {
    expect(await publicKeyFromPrivate('ssh-ed25519 AAAA')).toEqual({
      ok: false,
      reason: 'Paste the whole private key, from -----BEGIN to -----END.',
    })
    const encrypted =
      '-----BEGIN RSA PRIVATE KEY-----\nProc-Type: 4,ENCRYPTED\nDEK-Info: AES-128-CBC,00\n\nAAAA\n-----END RSA PRIVATE KEY-----'
    expect(await publicKeyFromPrivate(encrypted)).toMatchObject({ ok: false, reason: expect.stringContaining('passphrase') })
    // only the first line of the body: the key stops inside its public part
    const lines = KEYS.ed.privateKey.split('\n')
    const cut = [lines[0], lines[1], lines[lines.length - 1]].join('\n')
    expect((await publicKeyFromPrivate(cut)).ok).toBe(false)
    const cert = '-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----'
    expect((await publicKeyFromPrivate(cert)).ok).toBe(false)
  })
})

describe('publicKeyCore', () => {
  it('drops the comment and extra spaces', () => {
    expect(publicKeyCore('  ssh-ed25519   AAAAC3 me@host \n')).toBe('ssh-ed25519 AAAAC3')
  })
})
