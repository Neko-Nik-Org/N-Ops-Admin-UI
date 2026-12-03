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
 * New server policy: a name, the tag it's attached to, the preset it starts from and the OS user
 * file actions run as. Everything else is set on the policy's own page, which opens after creating.
 */

import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { SegmentedControl } from '@/components/SegmentedControl'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { POLICY_PRESETS, type PresetKey } from '@/constants/serverPolicy'
import { useCreateServerPolicy } from '@/hooks/useServerPolicies'
import type { ServerPolicy } from '@/types/serverPolicy'
import { checkFileUser, checkPolicyName, fileUserWarning } from '@/utils/serverPolicy'
import { useTagOptions } from '@/hooks/useTagOptions'
import { PolicyBasicsFields } from '../PolicyBasicsFields'

type Errors = Partial<Record<'name' | 'tag' | 'fileUser', string>>

const PolicyForm = ({
  policies,
  onClose,
  onCreated,
}: {
  policies: readonly ServerPolicy[]
  onClose: () => void
  onCreated: (policy: ServerPolicy) => void
}) => {
  const { noTags } = useTagOptions()
  const [name, setName] = useState('')
  const [tagId, setTagId] = useState('')
  const [preset, setPreset] = useState<PresetKey>('standard')
  const [fileUser, setFileUser] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const { mutateAsync, isPending } = useCreateServerPolicy()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next: Errors = {
      name: checkPolicyName(name, policies) || undefined,
      tag: tagId ? undefined : 'Pick a tag.',
      fileUser: checkFileUser(fileUser) || undefined,
    }
    setErrors(next)
    if (next.name || next.tag || next.fileUser) return
    try {
      const created = await mutateAsync({ name, tagId: Number(tagId), preset, fileUser })
      toast.success(`Created ${created.name}.`)
      onCreated(created)
    } catch (err) {
      setErrors({ name: (err as Error).message })
    }
  }

  const clear = (field: keyof Errors) => setErrors((x) => ({ ...x, [field]: undefined }))
  const presetInfo = POLICY_PRESETS.find((p) => p.key === preset)!

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PolicyBasicsFields
        idPrefix="new-policy"
        name={name}
        tagId={tagId}
        errors={errors}
        onName={(v) => {
          setName(v)
          clear('name')
        }}
        onTag={(v) => {
          setTagId(v)
          clear('tag')
        }}
      />
      <div className="flex flex-col gap-1.5">
        <span className="text-sm text-text-muted">Start from</span>
        <SegmentedControl
          label="Start from"
          value={preset}
          onChange={setPreset}
          options={POLICY_PRESETS.map((p) => ({ value: p.key, label: p.name }))}
        />
        <span className="text-xs text-text-muted">{presetInfo.description}</span>
      </div>
      <FormField id="new-policy-file-user" label="Run file actions as" required error={errors.fileUser}>
        <Input
          id="new-policy-file-user"
          value={fileUser}
          onChange={(e) => {
            setFileUser(e.target.value)
            clear('fileUser')
          }}
          placeholder="deploy"
          autoComplete="off"
          spellCheck={false}
          hasError={!!errors.fileUser}
          className="font-mono"
        />
      </FormField>
      {!errors.fileUser && fileUserWarning(fileUser) && (
        <p role="alert" className="-mt-2 text-xs text-warning">
          {fileUserWarning(fileUser)}
        </p>
      )}
      <p className="text-xs text-text-muted">
        No library commands are ticked yet. Pick them, and fine-tune each module, on the policy's page.
      </p>
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={isPending} disabled={noTags}>
          Create policy
        </LoadingButton>
      </div>
    </form>
  )
}

export const NewPolicyDialog = ({
  open,
  policies,
  onClose,
  onCreated,
}: {
  open: boolean
  policies: readonly ServerPolicy[]
  onClose: () => void
  onCreated: (policy: ServerPolicy) => void
}) => (
  <Dialog
    open={open}
    title="New policy"
    description="Choose the basics. You can change every setting afterwards."
    onClose={onClose}
  >
    {open && <PolicyForm policies={policies} onClose={onClose} onCreated={onCreated} />}
  </Dialog>
)
