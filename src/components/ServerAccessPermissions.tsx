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
 * What a role may do on servers (Command & SSH Access Rules, G2): run commands, SSH and metrics as
 * switches, then None / View / Manage per module, saved as `<module>:read` / `<module>:write`.
 * A server's policy must allow the action too; this is only the role's half.
 */

import { Switch } from '@/components/form/Switch'
import { SegmentedControl } from '@/components/SegmentedControl'
import { SERVER_ACCESS_SWITCHES, SERVER_MODULES } from '@/constants/permissions'
import type { RoleModuleLevel } from '@/types/serverPolicy'
import { moduleLevel, setModuleLevel } from '@/utils/serverAccess'

const LEVELS: ReadonlyArray<{ value: RoleModuleLevel; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'view', label: 'View' },
  { value: 'manage', label: 'Manage' },
]

const NOT_YOURS = "Your role doesn't have this permission"

export const ServerAccessPermissions = ({
  selected,
  onChange,
  canGrant = () => true,
  readOnly = false,
}: {
  selected: readonly string[]
  onChange?: (next: string[]) => void
  /** Whether the signed-in user may hand this permission out (their own role has it). */
  canGrant?: (key: string) => boolean
  readOnly?: boolean
}) => {
  const toggle = (key: string, on: boolean) =>
    onChange?.(on ? [...selected.filter((k) => k !== key), key] : selected.filter((k) => k !== key))

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        {SERVER_ACCESS_SWITCHES.map((s) => {
          const allowed = !readOnly && canGrant(s.key)
          return (
            <Switch
              key={s.key}
              label={s.label}
              description={!readOnly && !allowed ? `${s.hint} ${NOT_YOURS}.` : s.hint}
              checked={selected.includes(s.key)}
              disabled={!allowed}
              title={s.key}
              onChange={(e) => toggle(s.key, e.target.checked)}
            />
          )
        })}
      </div>

      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full min-w-[28rem] border-collapse text-left" aria-label="Server module access">
          <thead className="bg-surface-raised">
            <tr>
              <th scope="col" className="px-3 py-2.5 text-sm font-semibold text-text">
                Module
              </th>
              <th scope="col" className="w-48 px-3 py-2.5 text-xs font-medium text-text-muted">
                None · View · Manage
              </th>
            </tr>
          </thead>
          <tbody>
            {SERVER_MODULES.map((m) => {
              const level = moduleLevel(selected, m.id)
              const canRead = !readOnly && canGrant(`${m.id}:read`)
              const canWrite = canRead && canGrant(`${m.id}:write`)
              return (
                <tr key={m.id} className="border-t border-border">
                  <th scope="row" className="px-3 py-2 font-normal">
                    <span className="block text-sm text-text">{m.label}</span>
                    <span className="block text-xs text-text-muted">{m.hint}</span>
                  </th>
                  <td className="px-3 py-2">
                    {readOnly ? (
                      <span className="text-sm text-text">{LEVELS.find((l) => l.value === level)!.label}</span>
                    ) : (
                      <SegmentedControl
                        label={`${m.label} access`}
                        value={level}
                        options={LEVELS.map((l) => {
                          const ok = l.value === 'none' ? canRead || level === 'none' : l.value === 'view' ? canRead : canWrite
                          return { ...l, disabled: !ok, title: ok ? undefined : NOT_YOURS }
                        })}
                        onChange={(next) => onChange?.(setModuleLevel(selected, m.id, next))}
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
