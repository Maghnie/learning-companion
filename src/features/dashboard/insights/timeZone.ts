// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { createLocalTimeReader } from "../../../data/analytics/rhythm";

/** The browser's IANA time zone. */
export function getBrowserTimeZone(): string {
	return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** The local date (YYYY-MM-DD) of `ms` in `timeZone`, or in the browser's zone. */
export function toLocalDate(ms: number, timeZone?: string): string {
	return createLocalTimeReader(timeZone).read(ms).date;
}

/** Today's date (YYYY-MM-DD) in `timeZone`, or in the browser's zone. */
export function todayIn(timeZone?: string): string {
	return toLocalDate(Date.now(), timeZone);
}
