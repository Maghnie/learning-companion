// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Pure helpers for the insight charts: calendar layout, the 24-hour dial's
 * geometry, smooth paths and formatting.
 */
import { daysBetween } from "../../../data/analytics/rhythm";

const DAY_MS = 86_400_000;

/** Epoch ms of a YYYY-MM-DD date at 00:00 UTC. */
export function parseDate(date: string): number {
	return Date.parse(`${date}T00:00:00Z`);
}

export function toDateString(ms: number): string {
	return new Date(ms).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
	return toDateString(parseDate(date) + days * DAY_MS);
}

/** The later of two YYYY-MM-DD dates. */
export function laterDate(a: string, b: string): string {
	return a > b ? a : b;
}

/** The earlier of two YYYY-MM-DD dates. */
export function earlierDate(a: string, b: string): string {
	return a < b ? a : b;
}

/** ISO weekday of a date: 1 is Monday. */
export function getIsoWeekday(date: string): number {
	return ((new Date(parseDate(date)).getUTCDay() + 6) % 7) + 1;
}

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	year: "numeric",
	timeZone: "UTC",
});
const MONTH_FORMAT = new Intl.DateTimeFormat("en-GB", {
	month: "short",
	timeZone: "UTC",
});
const MONTH_YEAR_FORMAT = new Intl.DateTimeFormat("en-GB", {
	month: "long",
	year: "numeric",
	timeZone: "UTC",
});
const DAY_MONTH_FORMAT = new Intl.DateTimeFormat("en-GB", {
	day: "numeric",
	month: "short",
	timeZone: "UTC",
});
const WEEKDAY_FORMAT = new Intl.DateTimeFormat("en-GB", {
	weekday: "long",
	timeZone: "UTC",
});

/** @example formatDate("2026-07-03") === "3 Jul 2026" */
export function formatDate(date: string): string {
	return DATE_FORMAT.format(parseDate(date));
}

/** @example formatMonth("2026-07-03") === "Jul" */
export function formatMonth(date: string): string {
	return MONTH_FORMAT.format(parseDate(date));
}

/** @example formatMonthYear("2026-07-03") === "July 2026" */
export function formatMonthYear(date: string): string {
	return MONTH_YEAR_FORMAT.format(parseDate(date));
}

/** @example formatDayMonth("2026-07-03") === "3 Jul" */
export function formatDayMonth(date: string): string {
	return DAY_MONTH_FORMAT.format(parseDate(date));
}

/** @example formatWeekday(1) === "Monday" */
export function formatWeekday(isoWeekday: number): string {
	// 2026-01-05 is a Monday.
	return WEEKDAY_FORMAT.format(
		parseDate(addDays("2026-01-05", isoWeekday - 1)),
	);
}

/** @example formatHour(9) === "09:00" */
export function formatHour(hour: number): string {
	return `${String(hour % 24).padStart(2, "0")}:00`;
}

/** @example formatPercent(0.934) === "93%" */
export function formatPercent(share: number | null): string {
	return share === null ? "–" : `${Math.round(share * 100)}%`;
}

/** Signed difference in percentage points, e.g. "+4 pts". */
export function formatPoints(diff: number): string {
	const pts = Math.round(diff * 100);
	if (pts === 0) return "±0 pts";
	return `${pts > 0 ? "+" : "−"}${Math.abs(pts)} pts`;
}

/** "a", "a and b", "a, b and c" */
export function joinList(items: string[]): string {
	if (items.length <= 1) return items.join("");
	return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}

export interface CalendarCell {
	date: string;
	/** Week column, 0 at the left. */
	column: number;
	/** 0 is Monday. */
	row: number;
}

export interface CalendarLayout {
	cells: CalendarCell[];
	columns: number;
	/** The column each month label starts at. */
	months: { column: number; label: string }[];
}

/**
 * Every date from `start` to `end`, laid out in Monday-first week columns.
 */
export function layoutCalendar(start: string, end: string): CalendarLayout {
	const gridStart = addDays(start, 1 - getIsoWeekday(start));
	const cells: CalendarCell[] = [];
	const months: CalendarLayout["months"] = [];
	const total = daysBetween(start, end);
	for (let i = 0; i <= total; i++) {
		const date = addDays(start, i);
		const offset = daysBetween(gridStart, date);
		const column = Math.floor(offset / 7);
		cells.push({ date, column, row: offset % 7 });
		if (i === 0 || date.endsWith("-01")) {
			const label = MONTH_FORMAT.format(parseDate(date));
			const last = months.at(-1);
			// A month starting in the first column's week replaces the
			// partial month before it, so labels never overlap.
			if (last && last.column >= column - 1) months.pop();
			months.push({ column, label });
		}
	}
	return { cells, columns: (cells.at(-1)?.column ?? 0) + 1, months };
}

export interface Point {
	x: number;
	y: number;
}

/**
 * A point on a 24-hour dial: midnight at the top, clockwise, like a clock.
 *
 * @param hour - May be fractional; 6 is at the right, 12 at the bottom.
 */
export function dialPoint(center: number, radius: number, hour: number): Point {
	const angle = (hour / 24) * 2 * Math.PI;
	return {
		x: center + radius * Math.sin(angle),
		y: center - radius * Math.cos(angle),
	};
}

const fmt = (n: number) => Number(n.toFixed(2));

/**
 * A smooth path through `points` (Catmull-Rom as cubic Béziers).
 *
 * @param closed - Joins the last point back to the first.
 */
export function smoothPath(points: Point[], closed: boolean): string {
	if (points.length === 0) return "";
	if (points.length === 1) return `M${fmt(points[0].x)},${fmt(points[0].y)}`;
	const at = (i: number) =>
		closed
			? points[(i + points.length) % points.length]
			: points[Math.max(0, Math.min(points.length - 1, i))];
	const segments = closed ? points.length : points.length - 1;
	let d = `M${fmt(points[0].x)},${fmt(points[0].y)}`;
	for (let i = 0; i < segments; i++) {
		const p0 = at(i - 1);
		const p1 = at(i);
		const p2 = at(i + 1);
		const p3 = at(i + 2);
		const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
		const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
		d += ` C${fmt(c1.x)},${fmt(c1.y)} ${fmt(c2.x)},${fmt(c2.y)} ${fmt(p2.x)},${fmt(p2.y)}`;
	}
	return closed ? `${d} Z` : d;
}

/**
 * Runs of consecutive hours (0-23, wrapping past midnight) for which
 * `has(hour)` holds. A full circle is one run of 24 hours starting at 0.
 */
export function hourRuns(has: (hour: number) => boolean): number[][] {
	const hours = Array.from({ length: 24 }, (_, h) => h);
	if (hours.every(has)) return [hours];
	// Start right after a gap, so a run across midnight stays whole.
	const start = hours.findIndex((h) => !has(h));
	const runs: number[][] = [];
	let run: number[] = [];
	for (let i = 1; i <= 24; i++) {
		const hour = (start + i) % 24;
		if (has(hour)) run.push(hour);
		else if (run.length > 0) {
			runs.push(run);
			run = [];
		}
	}
	if (run.length > 0) runs.push(run);
	return runs;
}

/**
 * A wedge around one hour of the dial, between two radii: the hover target.
 */
export function hourWedge(
	center: number,
	inner: number,
	outer: number,
	hour: number,
): string {
	const a = dialPoint(center, outer, hour - 0.5);
	const b = dialPoint(center, outer, hour + 0.5);
	const c = dialPoint(center, inner, hour + 0.5);
	const d = dialPoint(center, inner, hour - 0.5);
	return `M${fmt(a.x)},${fmt(a.y)} A${outer},${outer} 0 0 1 ${fmt(b.x)},${fmt(b.y)} L${fmt(c.x)},${fmt(c.y)} A${inner},${inner} 0 0 0 ${fmt(d.x)},${fmt(d.y)} Z`;
}

/** The busiest window of `width` consecutive hours (wrapping), by total. */
export function busiestWindow(
	counts: number[],
	width = 3,
): { start: number; total: number } {
	let best = { start: 0, total: -1 };
	for (let start = 0; start < 24; start++) {
		let total = 0;
		for (let i = 0; i < width; i++) total += counts[(start + i) % 24] ?? 0;
		if (total > best.total) best = { start, total };
	}
	return best;
}
