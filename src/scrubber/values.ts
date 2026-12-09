// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** Readers for the loosely typed values of export rows. */

export type Row = Record<string, unknown>;

export function isPlainObject(value: unknown): value is Row {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

/** The trimmed text, or null when `value` is not a string or is blank. */
export function toNonEmptyString(value: unknown): string | null {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	return trimmed === "" ? null : trimmed;
}

/**
 * Parses an export timestamp to epoch ms. Accepts a space instead of `T`
 * and treats a timestamp without a zone as UTC (events are written that way).
 */
export function parseTimestamp(value: unknown): number | null {
	if (typeof value !== "string" || value.trim() === "") return null;
	let text = value.trim().replace(/^(\d{4}-\d{2}-\d{2}) /, "$1T");
	if (!/(Z|[+-]\d{2}(:?\d{2})?)$/i.test(text.slice(10))) text += "Z";
	const ms = Date.parse(text);
	return Number.isNaN(ms) ? null : ms;
}

/** The objects in a lesson or practice set row's `progress_data.problems`. */
export function getProblems(row: Row): Row[] {
	const progress = row.progress_data;
	if (!isPlainObject(progress) || !Array.isArray(progress.problems)) return [];
	return progress.problems.filter(isPlainObject);
}

/** @example pluralize(2, "entry", "entries") === "2 entries" */
export function pluralize(
	count: number,
	singular: string,
	plural = `${singular}s`,
): string {
	return `${count} ${count === 1 ? singular : plural}`;
}
