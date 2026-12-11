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

/** The policy page's own dialogs: edit its name and description, and delete it. */

import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { useDeleteServerPolicy, useServerPolicies, useUpdateServerPolicyInfo } from '@/hooks/useServerPolicies'
import type { ServerPolicy } from '@/types/serverPolicy'
import { checkPolicyDescription, checkPolicyName } from '@/utils/serverPolicy'
import { PolicyBasicsFields } from '../PolicyBasicsFields'

const InfoForm = ({ policy, onClose }: { policy: ServerPolicy; onClose: () => void }) => {
  const { data: policies } = useServerPolicies()
  const [name, setName] = useState(policy.name)
  const [description, setDescription] = useState(policy.description)
  const [errors, setErrors] = useState<{ name?: string; description?: string }>({})
  const { mutateAsync, isPending } = useUpdateServerPolicyInfo()
  const others = policies ?? []
  const changed = name.trim() !== policy.name || description.trim() !== policy.description

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = {
      name: checkPolicyName(name, others, policy.policyId) || undefined,
      description: checkPolicyDescription(description) || undefined,
    }
    setErrors(next)
    if (next.name || next.description) return
    try {
      await mutateAsync({ policyId: policy.policyId, info: { name, description }, others })
      toast.success(`Saved ${name.trim()}.`)
      onClose()
    } catch (err) {
      setErrors({ name: (err as Error).message })
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <PolicyBasicsFields
        idPrefix="edit-policy"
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
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        {/* the name is checked against every policy, so wait for the list */}
        <LoadingButton type="submit" loading={isPending} disabled={!changed || !policies}>
          Save
        </LoadingButton>
      </div>
    </form>
  )
}

/** Rename the policy or change its description. Its settings aren't touched. */
export const EditPolicyInfoDialog = ({ policy, open, onClose }: { policy: ServerPolicy; open: boolean; onClose: () => void }) => (
  <Dialog open={open} title="Edit name and description" onClose={onClose}>
    {open && <InfoForm policy={policy} onClose={onClose} />}
  </Dialog>
)

/** Delete the policy. The API refuses while servers use it, since every server needs a policy. */
export const DeletePolicyDialog = ({
  policy,
  open,
  onClose,
  onDeleted,
}: {
  policy: ServerPolicy
  open: boolean
  onClose: () => void
  onDeleted: () => void
}) => {
  const { mutateAsync } = useDeleteServerPolicy()
  return (
    <ConfirmDialog
      open={open}
      title="Delete this policy?"
      confirmLabel="Delete policy"
      successMessage={`Deleted ${policy.name}.`}
      onConfirm={() => mutateAsync(policy.policyId).then(onDeleted)}
      onClose={onClose}
    >
      <span className="font-medium text-text">{policy.name}</span> and its settings are removed permanently. This can't be undone.
      A policy that servers still use can't be deleted: move them to another policy first.
    </ConfirmDialog>
  )
}
