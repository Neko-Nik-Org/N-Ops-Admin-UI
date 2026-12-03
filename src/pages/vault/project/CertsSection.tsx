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
 * TLS certificates of a project, with their private keys, as a table. A certificate close to its
 * expiry is flagged; opening one shows its names, issuer and dates beside the list, and adding the
 * renewed one marks the old one Replaced and keeps its history.
 */

import { Plus } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SkeletonText } from '@/components/loading/Skeleton'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Textarea } from '@/components/form/Textarea'
import { CERT_WARN_DAYS } from '@/constants/vault'
import { useHasPermissions } from '@/hooks/usePermissions'
import { useAddCertificate, useCertificates } from '@/hooks/useVault'
import type { CertificateInput, VaultCertificate, VaultProject } from '@/types/vault'
import { formatDate } from '@/utils/format'
import { daysUntil } from '@/utils/vault'
import { certificateErrors } from '@/validation/vault'
import {
  Cell,
  DataList,
  DataRow,
  DetailPanel,
  Facts,
  ListEmpty,
  Pill,
  ToolbarSelect,
  WarnNote,
  type ListColumn,
  type PillTone,
} from '../parts'
import type { SectionProps } from './ProjectPage'

type Errors = Partial<Record<keyof CertificateInput, string>>

const CertForm = ({
  project,
  renews,
  onClose,
}: {
  project: VaultProject
  renews: VaultCertificate | null
  onClose: () => void
}) => {
  const [input, setInput] = useState<CertificateInput>({
    name: renews?.name ?? '',
    commonName: renews?.commonName ?? '',
    sans: renews ? renews.sans.filter((s) => s !== renews.commonName).join(', ') : '',
    validTo: '',
    pem: '',
    replaces: renews?.certId,
  })
  const [errors, setErrors] = useState<Errors>({})
  const add = useAddCertificate()
  const set = (field: keyof CertificateInput) => (value: string) => {
    setInput((x) => ({ ...x, [field]: value }))
    setErrors((x) => ({ ...x, [field]: undefined }))
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = certificateErrors(input)
    setErrors(next)
    if (Object.values(next).some(Boolean)) return
    try {
      await add.mutateAsync({ projectId: project.projectId, input })
      toast.success(renews ? `Renewed ${input.name.trim()}. The old certificate is now Replaced.` : `Added ${input.name.trim()}.`)
      onClose()
    } catch (err) {
      setErrors({ name: (err as Error).message })
    }
  }

  const field = (key: keyof CertificateInput, label: string, placeholder: string, required = true, extra = {}) => (
    <FormField id={`cert-${key}`} label={label} required={required} error={errors[key]}>
      <Input
        id={`cert-${key}`}
        value={String(input[key] ?? '')}
        onChange={(e) => set(key)(e.target.value)}
        placeholder={placeholder}
        autoComplete="off"
        spellCheck={false}
        hasError={!!errors[key]}
        className="font-mono"
        {...extra}
      />
    </FormField>
  )

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {field('name', 'Name', 'api-acme-io', true, { readOnly: !!renews, maxLength: 64 })}
      {field('commonName', 'Common name', 'api.acme.io')}
      {field('sans', 'Other names it covers', 'www.acme.io, *.api.acme.io', false)}
      {field('validTo', 'Expires on', '', true, { type: 'date' })}
      <FormField id="cert-pem" label="Certificate and private key (PEM)" required error={errors.pem}>
        <Textarea
          id="cert-pem"
          value={input.pem}
          onChange={(e) => set('pem')(e.target.value)}
          rows={6}
          spellCheck={false}
          placeholder={'-----BEGIN CERTIFICATE-----\n…\n-----END CERTIFICATE-----\n-----BEGIN PRIVATE KEY-----\n…'}
          hasError={!!errors.pem}
          className="font-mono text-xs"
        />
      </FormField>
      <p className="text-xs text-text-muted">
        {renews
          ? 'The current certificate becomes Replaced. Its history stays.'
          : `N-Ops warns ${CERT_WARN_DAYS} days before it runs out. The private key is encrypted with ${project.projectName}'s key.`}
      </p>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={add.isPending}>
          {renews ? 'Add renewed certificate' : 'Add certificate'}
        </LoadingButton>
      </div>
    </form>
  )
}

const COLUMNS: readonly ListColumn[] = [
  { label: 'Name', width: 'minmax(0,1fr)' },
  { label: 'Common name', width: 'minmax(0,1fr)' },
  { label: 'Expires', width: '9.5rem' },
  { label: 'Status', width: '5.5rem' },
]

/** How a certificate's expiry reads in the list, and its status pill. */
const expiry = (c: VaultCertificate) => {
  const active = c.status === 'Active'
  const days = daysUntil(c.validTo)
  const expired = active && days < 0
  const soon = active && !expired && days <= CERT_WARN_DAYS
  return {
    active,
    soon,
    expired,
    text: !active
      ? `Ended ${formatDate(c.validTo)}`
      : expired
        ? `Expired ${formatDate(c.validTo)}`
        : soon
          ? `In ${days} day${days === 1 ? '' : 's'}`
          : formatDate(c.validTo),
    pill: (expired ? ['warn', 'Expired'] : soon ? ['warn', 'Expiring'] : active ? ['ok', 'Active'] : ['muted', c.status]) as [
      PillTone,
      string,
    ],
  }
}

export const CertsSection = ({ project, header }: SectionProps) => {
  const { data: certs, error } = useCertificates(project.projectId)
  const canEdit = useHasPermissions('vault:project:view', 'vault:project:edit')
  const [openId, setOpenId] = useState<number | null>(null)
  const [dialog, setDialog] = useState<{ renews: VaultCertificate | null } | null>(null)
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<'az' | 'expiry'>('expiry')
  const all = certs ?? []
  const q = search.trim().toLowerCase()
  const rows = all
    .filter((c) => !q || `${c.name} ${c.commonName}`.toLowerCase().includes(q))
    .sort((a, b) =>
      sort === 'az'
        ? a.name.localeCompare(b.name)
        : // active ones first, soonest to expire on top
          Number(b.status === 'Active') - Number(a.status === 'Active') || a.validTo.localeCompare(b.validTo),
    )
  const open = all.find((c) => c.certId === openId) ?? null
  const o = open && expiry(open)

  return (
    <>
      {header(
        canEdit && (
          <LoadingButton size="sm" icon={<Plus size={14} />} onClick={() => setDialog({ renews: null })}>
            Add certificate
          </LoadingButton>
        ),
      )}
      {error ? (
        <p className="text-sm text-danger">Couldn't load the certificates: {error.message}</p>
      ) : !certs ? (
        <SkeletonText lines={4} />
      ) : (
        <div className="flex flex-wrap items-start gap-4">
          <DataList
            label="Certificates"
            className="flex-[999_1_30rem]"
            search={search}
            onSearch={setSearch}
            searchLabel="Filter certificates"
            select={
              <ToolbarSelect
                label="Sort"
                value={sort}
                onChange={(v) => setSort(v as 'az' | 'expiry')}
                options={[
                  { value: 'expiry', label: 'Expiring first' },
                  { value: 'az', label: 'A to Z' },
                ]}
              />
            }
            count={`${all.filter((c) => c.status === 'Active').length} active`}
            columns={COLUMNS}
            minWidth="40rem"
            empty={
              !rows.length && (
                <ListEmpty>
                  {all.length
                    ? 'No certificate matches this filter.'
                    : 'No certificates yet. Add a TLS certificate and its key, and N-Ops warns before it expires.'}
                </ListEmpty>
              )
            }
          >
            {rows.map((c) => {
              const e = expiry(c)
              return (
                <DataRow
                  key={c.certId}
                  label={`${c.name} (${e.pill[1]})`}
                  columns={COLUMNS}
                  selected={c.certId === open?.certId}
                  dimmed={!e.active}
                  onSelect={() => setOpenId(c.certId === open?.certId ? null : c.certId)}
                >
                  <Cell mono strong>
                    {c.name}
                  </Cell>
                  <Cell mono>{c.commonName}</Cell>
                  <Cell className={e.soon || e.expired ? 'font-semibold text-warning' : undefined}>{e.text}</Cell>
                  <Pill tone={e.pill[0]}>{e.pill[1]}</Pill>
                </DataRow>
              )
            })}
          </DataList>
          {open && o && (
            <DetailPanel
              key={open.certId}
              kind="Certificate"
              title={open.name}
              meta={`${open.status} · ${open.commonName}`}
              onClose={() => setOpenId(null)}
            >
              {(o.soon || o.expired) && (
                <WarnNote>
                  {o.expired ? 'Expired on' : 'Expires on'} {formatDate(open.validTo)}. Add the renewed certificate and this one
                  becomes Replaced.
                </WarnNote>
              )}
              <Facts
                items={[
                  { label: 'Covers', value: open.sans.join(', '), mono: true },
                  { label: 'Issuer', value: open.issuer },
                  { label: 'Valid', value: `${formatDate(open.validFrom)} → ${formatDate(open.validTo)}` },
                  { label: 'SHA-256', value: open.fingerprint, mono: true },
                ]}
              />
              <div className="flex flex-wrap gap-2">
                {o.active && canEdit && (
                  <LoadingButton size="sm" onClick={() => setDialog({ renews: open })}>
                    Add renewed certificate
                  </LoadingButton>
                )}
                <LoadingButton
                  size="sm"
                  variant="secondary"
                  onClick={() => toast.success(`Downloading ${open.name}.pem (certificate chain only, no private key).`)}
                >
                  Download chain (PEM)
                </LoadingButton>
              </div>
            </DetailPanel>
          )}
        </div>
      )}

      <Dialog
        open={!!dialog}
        size="lg"
        title={dialog?.renews ? `Renew ${dialog.renews.name}` : 'Add certificate'}
        onClose={() => setDialog(null)}
      >
        {dialog && (
          <CertForm
            key={dialog.renews?.certId ?? 'new'}
            project={project}
            renews={dialog.renews}
            onClose={() => {
              setDialog(null)
            }}
          />
        )}
      </Dialog>
    </>
  )
}
