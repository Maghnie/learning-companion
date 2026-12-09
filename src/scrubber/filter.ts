// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { visitJsonRecords } from "./parseUtils";
import type { SchemaFileEntry } from "./types";
import { isPlainObject, pluralize, type Row } from "./values";

/**
 * Parses `jsonText` and keeps only what `schema` allows: its actions (when
 * it lists any), columns and nested keys.
 *
 * @returns The kept records and warnings; `isValidJson`: whether the text
 * parsed as at least one JSON record without errors; and `hasInvalidRecords`:
 * whether a record is not a JSON object or a nested value is malformed. The
 * pipeline rejects the file on either, so the warnings say what was wrong.
 */
export function filterJsonStream(
	jsonText: string,
	schema: SchemaFileEntry,
): {
	data: Record<string, unknown>[];
	warnings: string[];
	isValidJson: boolean;
	hasInvalidRecords: boolean;
} {
	let result: Record<string, unknown>[] = [];
	let recordWarnings: string[] = [];
	let nested: NestedProjection[] = [];
	const actions = schema.allowed_actions?.length
		? new Set(schema.allowed_actions)
		: null;

	const { count, warnings } = visitJsonRecords(jsonText, () => {
		result = [];
		recordWarnings = [];
		nested = Object.entries(schema.allowed_nested ?? {}).map(
			([path, keys]) => new NestedProjection(path, keys),
		);
		let index = 0;
		return (value) => {
			index++;
			if (!isPlainObject(value)) {
				recordWarnings.push(`Record ${index} is not a JSON object.`);
				return;
			}
			if (actions && !actions.has(value.action as string)) return;

			const filtered: Record<string, unknown> = {};
			for (const col of schema.allowed_columns) {
				if (col in value) filtered[col] = value[col];
			}
			for (const projection of nested) projection.apply(value, filtered);

			if (Object.keys(filtered).length > 0) result.push(filtered);
		};
	});
	const isValidJson = count > 0 && warnings.length === 0;
	const invalidRecordWarnings = [
		...recordWarnings,
		...nested.flatMap((projection) => projection.warnings()),
	];
	warnings.push(...invalidRecordWarnings);

	return {
		data: result,
		warnings,
		isValidJson,
		hasInvalidRecords: invalidRecordWarnings.length > 0,
	};
}

function isScalar(value: unknown): boolean {
	return (
		value === null ||
		typeof value === "string" ||
		typeof value === "number" ||
		typeof value === "boolean"
	);
}

/** Some exports store nested columns as JSON text rather than as objects. */
function decodeJsonText(value: unknown): unknown {
	if (typeof value !== "string") return value;
	try {
		return JSON.parse(value);
	} catch {
		return value;
	}
}

/**
 * One `allowed_nested` entry, e.g. `"progress_data.problems": ["asset_id", …]`.
 * The path walks objects; its last segment must be an array of objects. Each
 * entry keeps only the allowlisted keys that hold scalar values, so nothing
 * outside the allowlist (nested objects included) reaches the output.
 * Malformed values are counted and reported once per file, not per row.
 */
class NestedProjection {
	private readonly segments: string[];
	private notAnArray = 0;
	private notAnObject = 0;

	constructor(
		private readonly path: string,
		private readonly keys: string[],
	) {
		this.segments = path.split(".");
	}

	apply(record: Row, out: Row): void {
		let value: unknown = record;
		for (const segment of this.segments) {
			value = decodeJsonText(value);
			if (!isPlainObject(value)) {
				// A missing or null parent is "no data"; anything else is malformed.
				if (value !== undefined && value !== null) this.notAnArray++;
				return;
			}
			value = value[segment];
		}
		value = decodeJsonText(value);
		if (value === undefined || value === null) return;
		if (!Array.isArray(value)) {
			this.notAnArray++;
			return;
		}

		const entries: Row[] = [];
		for (const entry of value) {
			if (!isPlainObject(entry)) {
				this.notAnObject++;
				continue;
			}
			const projected: Row = {};
			for (const key of this.keys) {
				if (key in entry && isScalar(entry[key])) projected[key] = entry[key];
			}
			if (Object.keys(projected).length > 0) entries.push(projected);
		}
		this.set(out, entries);
	}

	warnings(): string[] {
		const warnings: string[] = [];
		if (this.notAnArray > 0) {
			warnings.push(
				`${this.path}: ${pluralize(this.notAnArray, "value")} ${this.notAnArray === 1 ? "is" : "are"} not a list.`,
			);
		}
		if (this.notAnObject > 0) {
			warnings.push(
				`${this.path}: ${pluralize(this.notAnObject, "entry", "entries")} ${this.notAnObject === 1 ? "is" : "are"} not a JSON object.`,
			);
		}
		return warnings;
	}

	private set(out: Row, entries: Row[]): void {
		let target = out;
		for (const segment of this.segments.slice(0, -1)) {
			const next = target[segment];
			if (!isPlainObject(next)) target[segment] = {};
			target = target[segment] as Row;
		}
		target[this.segments[this.segments.length - 1]] = entries;
	}
}
