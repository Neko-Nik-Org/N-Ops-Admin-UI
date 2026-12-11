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
 * Access › Policies › New policy (/policies/new): a name, a description and every setting.
 */

import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'react-toastify'
import { LoadingButton } from '@/components/LoadingButton'
import { PageHeader } from '@/components/PageHeader'
import { PageToolbar } from '@/components/PageToolbar'
import { noServerPolicy } from '@/constants/permissions'
import { ROUTES, serverPolicyPath } from '@/constants/routes'
import { useCommands } from '@/hooks/useCommands'
import { useHasPlannedPermissions } from '@/hooks/usePermissions'
import { useCreateServerPolicy, useServerPolicies } from '@/hooks/useServerPolicies'
import { useUnsavedChangesWarning } from '@/hooks/useUnsavedChangesWarning'
import type { ServerPolicySettings } from '@/types/serverPolicy'
import { applyPreset, checkPolicyDescription, checkPolicyName, policyIssues } from '@/utils/serverPolicy'
import { PolicyBasicsFields } from '../PolicyBasicsFields'
import { PolicySettingsForm } from '../PolicySettingsForm'

/** A new policy starts as "Standard", with common folders and no commands ticked. */
const START: ServerPolicySettings = applyPreset(
  {
    actions: {},
    commandMode: 'block',
    commands: {},
    ssh: false,
    sshApproval: false,
    metrics: true,
    folders: ['/var/www', '/srv', '/home', '/var/log'],
    logPaths: ['/var/log'],
  },
  'standard',
)

const crumbs = [{ label: 'Policies', to: ROUTES.serverPolicies }, { label: 'New policy' }]

export const ServerPolicyNewPage = () => {
  const navigate = useNavigate()
  const canCreate = useHasPlannedPermissions('policy:sa:view', 'policy:sa:create')
  const { data: policies } = useServerPolicies()
  const { data: library } = useCommands()
  const create = useCreateServerPolicy()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [settings, setSettings] = useState(START)
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({})
  const [created, setCreated] = useState(false)
  const dirty = !created && (!!name.trim() || !!description.trim() || JSON.stringify(settings) !== JSON.stringify(START))
  useUnsavedChangesWarning(dirty)
  const issue = policyIssues(settings)[0]

  const submit = async () => {
    const next = {
      name: checkPolicyName(name, policies ?? []) || undefined,
      description: checkPolicyDescription(description) || undefined,
    }
    setErrors(next)
    if (next.name || next.description || issue) return
    try {
      const id = await create.mutateAsync({ input: { name, description, settings }, others: policies ?? [] })
      setCreated(true)
      toast.success(`Created ${name.trim()}.`)
      navigate(serverPolicyPath(id))
    } catch (err) {
      toast.error((err as Error).message)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageToolbar crumbs={crumbs} back={ROUTES.serverPolicies} />
      <PageHeader title="New policy" />
      {!canCreate && (
        <p role="note" className="rounded-lg border border-border bg-surface-raised px-4 py-3 text-sm text-text-muted">
          {noServerPolicy('create')}
        </p>
      )}
      <section
        aria-label="Name and description"
        className="flex max-w-2xl flex-col gap-4 rounded-xl border border-border bg-surface-raised p-5"
      >
        <PolicyBasicsFields
          idPrefix="new-policy"
          name={name}
          description={description}
          errors={errors}
          autoFocus
          onName={(v) => {
            setName(v)
            setErrors((x) => ({ ...x, name: undefined }))
          }}
          onDescription={(v) => {
            setDescription(v)
            setErrors((x) => ({ ...x, description: undefined }))
          }}
        />
      </section>
      <PolicySettingsForm value={settings} onChange={setSettings} commands={library ?? []} disabled={!canCreate} />
      <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border bg-surface-raised/95 px-4 py-3 shadow-lg backdrop-blur">
        <span role="status" className={issue ? 'mr-auto text-xs text-danger' : 'mr-auto text-xs text-text-muted'}>
          {issue ? `Can't create: ${issue.message}` : 'Every setting can be changed later.'}
        </span>
        <LoadingButton variant="secondary" onClick={() => navigate(ROUTES.serverPolicies)}>
          Cancel
        </LoadingButton>
        <LoadingButton loading={create.isPending} disabled={!canCreate || !policies || !!issue} onClick={submit}>
          Create policy
        </LoadingButton>
      </div>
    </div>
  )
}
