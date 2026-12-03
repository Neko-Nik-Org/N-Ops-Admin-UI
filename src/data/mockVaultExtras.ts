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
 * In-memory store for the Vault parts the API doesn't have yet: the organization's files and SSH
 * keys (org-wide, outside any project), each project's certificates, the "needs approval" flag on
 * variables, and reveal requests.
 * Like the other vault mocks, the app starts it empty and `resetVaultMock()` fills the samples for
 * tests. Certificates are keyed by project id; ids follow the vault mock (1 payments-api, 2 web,
 * 3 billing, 4 internal-tools).
 */

import moment from 'moment'
import type { RevealRequest, VaultCertificate, VaultFile, VaultSshKey } from '@/types/vault'

const ago = (days: number) => moment().subtract(days, 'days').toISOString()
const ahead = (days: number) => moment().add(days, 'days').toISOString()

/** Everything the mock keeps for one project. */
export interface ProjectExtras {
  certs: VaultCertificate[]
}

export interface VaultExtrasState {
  /** Org-wide files, not tied to any project or environment. */
  files: VaultFile[]
  /** Org-wide SSH keys, not tied to any project. */
  ssh: VaultSshKey[]
  projects: Record<number, ProjectExtras>
  /** Secret ids whose value needs approval to reveal or copy. */
  approvalSecrets: number[]
  requests: RevealRequest[]
  nextId: number
}

const seedFiles = (): VaultFile[] => [
  {
    fileId: 1,
    name: 'apple-pay-merchant.p12',
    type: 'PKCS#12',
    sizeBytes: 3174,
    needsApproval: true,
    createdAt: ago(90),
    createdBy: 'Neko Nik',
  },
  {
    fileId: 2,
    name: 'gcp-service-account.json',
    type: 'JSON',
    sizeBytes: 2355,
    needsApproval: true,
    createdAt: ago(120),
    createdBy: 'Neko Nik',
  },
  {
    fileId: 3,
    name: 'GeoLite2-City.mmdb',
    type: 'Binary',
    sizeBytes: 71_722_598,
    needsApproval: false,
    createdAt: ago(7),
    createdBy: 'Priya Rao',
  },
]

const seedSsh = (): VaultSshKey[] => [
  {
    keyId: 4,
    name: 'deploy-bot',
    algorithm: 'ed25519',
    kind: 'private',
    fingerprint: 'SHA256:q3Yp4Lw8fK2',
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIK8Qe7mQ4f2p deploy-bot@n-ops',
    createdAt: ago(30),
    createdBy: 'Neko Nik',
  },
  {
    keyId: 5,
    name: 'vendor-support',
    algorithm: 'ed25519',
    kind: 'public',
    fingerprint: 'SHA256:Vd8wPk41aQe',
    publicKey: 'ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIVd8wPk41 vendor-support',
    createdAt: ago(45),
    createdBy: 'Priya Rao',
  },
]

const seedProjects = (): Record<number, ProjectExtras> => ({
  1: {
    certs: [
      {
        certId: 6,
        name: 'api-acme-io',
        commonName: 'api.acme.io',
        sans: ['api.acme.io', 'pay.acme.io'],
        issuer: "Let's Encrypt R11",
        validFrom: ago(79),
        validTo: ahead(11),
        fingerprint: '7A:1C:4F:08:9E:E4',
        status: 'Active',
      },
      {
        certId: 7,
        name: 'payments-mtls-ca',
        commonName: 'Payments mTLS CA',
        sans: ['payments-mtls-ca'],
        issuer: 'Acme internal CA',
        validFrom: ago(480),
        validTo: ahead(615),
        fingerprint: 'C2:08:91:5D:31:7B',
        status: 'Active',
      },
    ],
  },
  2: {
    certs: [
      {
        certId: 10,
        name: 'wildcard-acme-io',
        commonName: '*.acme.io',
        sans: ['*.acme.io', 'acme.io'],
        issuer: "Let's Encrypt R10",
        validFrom: ago(64),
        validTo: ahead(26),
        fingerprint: '1F:9A:20:6B:C4:08',
        status: 'Active',
      },
    ],
  },
})

const createState = (withSamples: boolean): VaultExtrasState => ({
  files: withSamples ? seedFiles() : [],
  ssh: withSamples ? seedSsh() : [],
  projects: withSamples ? seedProjects() : {},
  approvalSecrets: [],
  requests: [],
  nextId: 100,
})

/** The live store, mutated by ../api/vaultExtras.ts. */
export let vaultExtrasDb: VaultExtrasState = createState(false)

/** Fresh samples (tests); called by `resetVaultMock()`. */
export const resetVaultExtrasMock = () => {
  vaultExtrasDb = createState(true)
}

/** A project's extras, created empty the first time. */
export const extrasOf = (projectId: number): ProjectExtras => (vaultExtrasDb.projects[projectId] ??= { certs: [] })

/** Drops everything kept for a deleted project. */
export const forgetProjectExtras = (projectId: number) => {
  delete vaultExtrasDb.projects[projectId]
}
