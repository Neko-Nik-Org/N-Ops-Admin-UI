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

/** The policy page's own dialogs: edit its name and tag, and delete it. */

import { useState, type FormEvent } from 'react'
import { toast } from 'react-toastify'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { Dialog } from '@/components/Dialog'
import { LoadingButton } from '@/components/LoadingButton'
import { useDeleteServerPolicy, useServerPolicies, useUpdateServerPolicyBasics } from '@/hooks/useServerPolicies'
import type { ServerPolicy } from '@/types/serverPolicy'
import { checkPolicyName } from '@/utils/serverPolicy'
import { PolicyBasicsFields } from '../PolicyBasicsFields'

const BasicsForm = ({ policy, onClose }: { policy: ServerPolicy; onClose: () => void }) => {
  const { data: policies } = useServerPolicies()
  const [name, setName] = useState(policy.name)
  const [tagId, setTagId] = useState(String(policy.tagId))
  const [errors, setErrors] = useState<{ name?: string; tag?: string }>({})
  const { mutateAsync, isPending } = useUpdateServerPolicyBasics()
  const changed = name.trim() !== policy.name || Number(tagId) !== policy.tagId

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const next = {
      name: checkPolicyName(name, policies ?? [policy], policy.policyId) || undefined,
      tag: tagId ? undefined : 'Pick a tag.',
    }
    setErrors(next)
    if (next.name || next.tag) return
    try {
      const saved = await mutateAsync({ policyId: policy.policyId, basics: { name, tagId: Number(tagId) } })
      toast.success(`Saved ${saved.name}.`)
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
        tagId={tagId}
        errors={errors}
        onName={(v) => {
          setName(v)
          setErrors((x) => ({ ...x, name: undefined }))
        }}
        onTag={(v) => {
          setTagId(v)
          setErrors((x) => ({ ...x, tag: undefined }))
        }}
      />
      {Number(tagId) !== policy.tagId && policy.servers.length > 0 && (
        <p role="alert" className="text-xs text-warning">
          Its {policy.servers.length} server{policy.servers.length === 1 ? '' : 's'} ({policy.servers.join(', ')}) keep this
          policy. Check they belong under the new tag.
        </p>
      )}
      <div className="flex justify-end gap-2">
        <LoadingButton variant="ghost" onClick={onClose}>
          Cancel
        </LoadingButton>
        <LoadingButton type="submit" loading={isPending} disabled={!changed}>
          Save
        </LoadingButton>
      </div>
    </form>
  )
}

/** Rename the policy or move it to another tag. Its settings aren't touched. */
export const EditPolicyBasicsDialog = ({
  policy,
  open,
  onClose,
}: {
  policy: ServerPolicy
  open: boolean
  onClose: () => void
}) => (
  <Dialog open={open} title="Edit name and tag" onClose={onClose}>
    {open && <BasicsForm policy={policy} onClose={onClose} />}
  </Dialog>
)

/** Delete the policy; refused while servers use it, since they'd be deleted with it. */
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
  const count = policy.servers.length
  if (count)
    return (
      <Dialog open={open} title="Can't delete this policy yet" onClose={onClose}>
        <p className="text-sm text-text-muted">
          <span className="font-medium text-text">{policy.name}</span> is used by {count} server{count === 1 ? '' : 's'} (
          {policy.servers.join(', ')}). Every server needs a policy, so move them to another one first.
        </p>
        <div className="flex justify-end">
          <LoadingButton variant="secondary" onClick={onClose}>
            OK
          </LoadingButton>
        </div>
      </Dialog>
    )
  return (
    <ConfirmDialog
      open={open}
      title="Delete this policy?"
      confirmLabel="Delete policy"
      successMessage={`Deleted ${policy.name}.`}
      onConfirm={() => mutateAsync(policy.policyId).then(onDeleted)}
      onClose={onClose}
    >
      <span className="font-medium text-text">{policy.name}</span> and its settings are removed permanently. No server uses it.
      This can't be undone.
    </ConfirmDialog>
  )
}
