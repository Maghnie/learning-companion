// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Visits the JSON records of `text` in order: a single JSON document (an
 * object, or an array of records), NDJSON, or multi-line concatenated JSON
 * objects. NDJSON lines are parsed and visited one at a time, so the records
 * are never all held.
 *
 * @param begin - Called before the first record, and again if a line turns
 * out not to be JSON and the text is read again as multi-line JSON; returns
 * the visitor for that pass, so state from an abandoned pass is dropped.
 * @returns The number of records visited in the final pass, and the parse
 * warnings.
 */
export function visitJsonRecords(
	text: string,
	begin: () => (record: unknown) => void,
): { count: number; warnings: string[] } {
	const trimmed = text.trim();
	if (!trimmed) return { count: 0, warnings: [] };

	try {
		const parsed = JSON.parse(trimmed);
		if (typeof parsed === "object" && parsed !== null) {
			const items = Array.isArray(parsed) ? parsed : [parsed];
			const visit = begin();
			for (const item of items) visit(item);
			return { count: items.length, warnings: [] };
		}
	} catch {
		// Not one document: NDJSON or concatenated objects.
	}

	let visit = begin();
	let count = 0;
	let isNdjson = true;
	for (let start = 0; start <= trimmed.length; ) {
		const newline = trimmed.indexOf("\n", start);
		const end = newline === -1 ? trimmed.length : newline;
		const line = trimmed.slice(start, end).trim();
		start = end + 1;
		if (line.length === 0) continue;
		let record: unknown;
		try {
			record = JSON.parse(line);
		} catch {
			isNdjson = false;
			break;
		}
		visit(record);
		count++;
	}
	if (isNdjson && count > 0) return { count, warnings: [] };

	const { records, warnings } = chunkJsonRecords(text);
	visit = begin();
	for (const record of records) visit(record);
	return { count: records.length, warnings };
}

/** Multi-line NDJSON / concatenated multi-line JSON objects, by bracket depth. */
function chunkJsonRecords(text: string): {
	records: unknown[];
	warnings: string[];
} {
	const records: unknown[] = [];
	const warnings: string[] = [];
	let depth = 0;
	let inString = false;
	let isEscaped = false;
	let startIdx = -1;
	let lastMatchEnd = -1;

	for (let i = 0; i < text.length; i++) {
		const char = text[i];

		if (inString) {
			if (isEscaped) {
				isEscaped = false;
			} else if (char === "\\") {
				isEscaped = true;
			} else if (char === '"') {
				inString = false;
			}
			continue;
		}

		if (char === '"') {
			inString = true;
			continue;
		}

		if (char === "{" || char === "[") {
			if (depth === 0) {
				startIdx = i;
			}
			depth++;
		} else if (char === "}" || char === "]") {
			if (depth > 0) {
				depth--;
				if (depth === 0 && startIdx !== -1) {
					const chunk = text.slice(startIdx, i + 1);
					try {
						const parsed = JSON.parse(chunk);
						records.push(parsed);
						lastMatchEnd = i;
					} catch (e) {
						warnings.push(
							`Failed to parse JSON chunk starting at position ${startIdx}: ${e instanceof Error ? e.message : String(e)}`,
						);
					}
					startIdx = -1;
				}
			}
		}
	}

	if (depth !== 0) {
		warnings.push("Unmatched brackets or braces in JSON content");
	} else if (lastMatchEnd !== -1) {
		const trailing = text.slice(lastMatchEnd + 1).trim();
		if (trailing.length > 0) {
			warnings.push(
				`Unexpected non-whitespace content after JSON records: "${trailing.slice(0, 30)}..."`,
			);
		}
	}

	if (records.length === 0 && warnings.length === 0) {
		warnings.push("Could not parse valid JSON records from content");
	}

	return { records, warnings };
}
