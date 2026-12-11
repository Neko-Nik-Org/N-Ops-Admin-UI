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

/** Name and description fields of a server policy, shared by the New policy page and the Edit details dialog. */

import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Textarea } from '@/components/form/Textarea'
import { POLICY_DESCRIPTION_MAX_LENGTH, POLICY_NAME_MAX_LENGTH } from '@/utils/serverPolicy'

export const PolicyBasicsFields = ({
  idPrefix,
  name,
  description,
  errors,
  onName,
  onDescription,
  autoFocus,
}: {
  idPrefix: string
  name: string
  description: string
  errors: { name?: string; description?: string }
  onName: (name: string) => void
  onDescription: (description: string) => void
  autoFocus?: boolean
}) => (
  <>
    <FormField id={`${idPrefix}-name`} label="Name" required error={errors.name}>
      <Input
        id={`${idPrefix}-name`}
        value={name}
        onChange={(e) => onName(e.target.value)}
        placeholder="prod-strict"
        maxLength={POLICY_NAME_MAX_LENGTH}
        autoComplete="off"
        spellCheck={false}
        autoFocus={autoFocus}
        hasError={!!errors.name}
      />
    </FormField>
    <FormField id={`${idPrefix}-description`} label="Description" error={errors.description}>
      <Textarea
        id={`${idPrefix}-description`}
        value={description}
        onChange={(e) => onDescription(e.target.value)}
        placeholder="Which servers it's for and why"
        maxLength={POLICY_DESCRIPTION_MAX_LENGTH}
        rows={2}
        hasError={!!errors.description}
      />
    </FormField>
  </>
)
