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
/** Account › Organization (/account/organization): the organization's details, usage and limits. */

import { PageHeader } from '@/components/PageHeader'
import { OrgInfoCard } from '@/pages/account/organization/OrgInfoCard'

export const AccountOrganizationPage = () => (
  <div className="flex flex-col gap-4">
    <PageHeader title="Organization" />
    <OrgInfoCard />
  </div>
)
