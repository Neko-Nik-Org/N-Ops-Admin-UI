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

/** Auth constants. */

/** How long the emailed code stays valid (the API keeps it in Redis for 5 minutes). */
export const PASSWORD_RESET_CODE_MINUTES = 5

/**
 * Characters in the emailed reset code (the API calls `generate_otp(7)`). Like the email
 * verification code, it comes from the API's OTP_CHARSET, so it may include letters.
 */
export const PASSWORD_RESET_CODE_LENGTH = 7
