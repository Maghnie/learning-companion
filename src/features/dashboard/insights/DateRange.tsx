// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useId, useState } from "react";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { todayIn } from "./timeZone";

const S = DASHBOARD_STRINGS.INSIGHTS;

/** Inclusive local dates (YYYY-MM-DD); null means no bound. */
export interface DateRange {
	from: string | null;
	to: string | null;
}

/** 1 January to 31 December of the year `today` falls in. */
export function yearRange(today: string): DateRange {
	const year = today.slice(0, 4);
	return { from: `${year}-01-01`, to: `${year}-12-31` };
}

/** A date range starting as the current year. */
export function useDateRange(timeZone?: string) {
	const [range, setRange] = useState<DateRange>(() =>
		yearRange(todayIn(timeZone)),
	);
	return { range, setRange };
}

/** From/to date inputs with "This year" and "All time" shortcuts. */
export function DateRangeControl({
	range,
	onChange,
	timeZone,
}: {
	range: DateRange;
	onChange: (range: DateRange) => void;
	timeZone?: string;
}) {
	const fromId = useId();
	const toId = useId();
	const thisYear = yearRange(todayIn(timeZone));
	const isThisYear = range.from === thisYear.from && range.to === thisYear.to;
	const isAllTime = range.from === null && range.to === null;
	// A start after the end is read as the same range the other way round.
	const set = (next: DateRange) =>
		onChange(
			next.from && next.to && next.from > next.to
				? { from: next.to, to: next.from }
				: next,
		);
	const input =
		"px-2 py-1 text-xs bg-surface text-text-primary rounded-button border border-surface-border focus:outline-hidden focus:ring-2 focus:ring-primary";
	const chip = (active: boolean) =>
		`px-2.5 py-1 text-xs font-medium rounded-button border transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary ${
			active
				? "bg-primary-light text-primary border-primary/30"
				: "border-surface-border text-text-secondary hover:text-text-primary hover:bg-surface-muted"
		}`;
	return (
		<fieldset className="flex flex-wrap items-center gap-2">
			<legend className="sr-only">{S.RANGE_LABEL}</legend>
			<label htmlFor={fromId} className="text-xs text-text-muted">
				{S.RANGE_FROM}
			</label>
			<input
				id={fromId}
				type="date"
				value={range.from ?? ""}
				onChange={(e) => set({ ...range, from: e.target.value || null })}
				className={input}
			/>
			<label htmlFor={toId} className="text-xs text-text-muted">
				{S.RANGE_TO}
			</label>
			<input
				id={toId}
				type="date"
				value={range.to ?? ""}
				onChange={(e) => set({ ...range, to: e.target.value || null })}
				className={input}
			/>
			<button
				type="button"
				aria-pressed={isThisYear}
				onClick={() => set(thisYear)}
				className={chip(isThisYear)}
			>
				{S.RANGE_THIS_YEAR}
			</button>
			<button
				type="button"
				aria-pressed={isAllTime}
				onClick={() => set({ from: null, to: null })}
				className={chip(isAllTime)}
			>
				{S.RANGE_ALL_TIME}
			</button>
		</fieldset>
	);
}
