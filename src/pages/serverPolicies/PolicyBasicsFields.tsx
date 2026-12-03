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

/** Name and tag fields of a server policy, shared by the New policy and Edit name and tag dialogs. */

import { Link } from 'react-router-dom'
import { FormField } from '@/components/form/FormField'
import { Input } from '@/components/form/Input'
import { Select } from '@/components/form/Select'
import { ROUTES } from '@/constants/routes'
import { useTagOptions } from '@/hooks/useTagOptions'
import { POLICY_NAME_MAX_LENGTH } from '@/utils/serverPolicy'

export const PolicyBasicsFields = ({
  idPrefix,
  name,
  tagId,
  errors,
  onName,
  onTag,
}: {
  idPrefix: string
  name: string
  /** The chosen tag id as a string; '' for none. */
  tagId: string
  errors: { name?: string; tag?: string }
  onName: (name: string) => void
  onTag: (tagId: string) => void
}) => {
  const { options: tags, noTags } = useTagOptions()
  return (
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
          autoFocus
          hasError={!!errors.name}
        />
      </FormField>
      <FormField id={`${idPrefix}-tag`} label="Tag" required error={errors.tag}>
        <Select
          id={`${idPrefix}-tag`}
          value={tagId}
          onChange={(e) => onTag(e.target.value)}
          hasError={!!errors.tag}
          disabled={noTags}
        >
          <option value="">{noTags ? 'No tags yet' : 'Pick the tag whose servers it covers'}</option>
          {tags.map((t) => (
            <option key={t.tagId} value={t.tagId}>
              {t.tagName}
            </option>
          ))}
        </Select>
        {noTags && (
          <span className="text-xs text-text-muted">
            A policy is attached to a tag, and there are none yet.{' '}
            <Link to={ROUTES.tags} className="font-medium text-signal hover:underline">
              Create a tag first
            </Link>
            .
          </span>
        )}
      </FormField>
    </>
  )
}
