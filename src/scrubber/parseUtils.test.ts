// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { visitJsonRecords } from "./parseUtils";

function parseJsonRecords(text: string) {
	let records: unknown[] = [];
	const { warnings } = visitJsonRecords(text, () => {
		records = [];
		return (record) => records.push(record);
	});
	return { records, warnings };
}

describe("visitJsonRecords formats", () => {
	it("parses single JSON object", () => {
		const result = parseJsonRecords('{"key": "value", "count": 123}');
		expect(result.warnings).toHaveLength(0);
		expect(result.records).toEqual([{ key: "value", count: 123 }]);
	});

	it("parses single JSON array", () => {
		const result = parseJsonRecords('[{"id": 1}, {"id": 2}]');
		expect(result.warnings).toHaveLength(0);
		expect(result.records).toEqual([{ id: 1 }, { id: 2 }]);
	});

	it("parses single-line NDJSON", () => {
		const text = `{"action": "start"}\n{"action": "finish"}`;
		const result = parseJsonRecords(text);
		expect(result.warnings).toHaveLength(0);
		expect(result.records).toEqual([{ action: "start" }, { action: "finish" }]);
	});

	it("parses multi-line NDJSON / pretty-printed JSON records", () => {
		const text = `{
  "account_type": "student",
  "action": "started_course",
  "details": {
    "escaped_str": "hello \\"world\\" brace test"
  }
}
{
  "account_type": "student",
  "action": "finished_lesson"
}`;
		const result = parseJsonRecords(text);
		expect(result.warnings).toHaveLength(0);
		expect(result.records).toHaveLength(2);
		expect(result.records[0]).toEqual({
			account_type: "student",
			action: "started_course",
			details: {
				escaped_str: 'hello "world" brace test',
			},
		});
		expect(result.records[1]).toEqual({
			account_type: "student",
			action: "finished_lesson",
		});
	});

	it("handles empty or whitespace-only text", () => {
		expect(parseJsonRecords("").records).toEqual([]);
		expect(parseJsonRecords("   \n\t ").records).toEqual([]);
	});

	it("captures warnings for malformed or trailing content", () => {
		const text = `{"valid": 1} trailing invalid data`;
		const result = parseJsonRecords(text);
		expect(result.records).toEqual([{ valid: 1 }]);
		expect(result.warnings.length).toBeGreaterThan(0);
		expect(result.warnings[0]).toContain("Unexpected non-whitespace content");
	});

	it("returns warning for completely unparseable input", () => {
		const text = `{ unquoted_key: 123 }`;
		const result = parseJsonRecords(text);
		expect(result.records).toHaveLength(0);
		expect(result.warnings.length).toBeGreaterThan(0);
	});
});

describe("visitJsonRecords", () => {
	it("visits NDJSON lines one at a time, in one pass", () => {
		const visited: unknown[] = [];
		let passes = 0;
		const result = visitJsonRecords('{"a": 1}\n\n  {"a": 2}  \n', () => {
			passes++;
			return (record) => visited.push(record);
		});
		expect(result).toEqual({ count: 2, warnings: [] });
		expect(passes).toBe(1);
		expect(visited).toEqual([{ a: 1 }, { a: 2 }]);
	});

	it("starts a new pass when a line is not JSON, so only the final pass counts", () => {
		const text = '{"a": 1}\n{\n  "a": 2\n}\n';
		let visited: unknown[] = [];
		let passes = 0;
		const result = visitJsonRecords(text, () => {
			passes++;
			visited = [];
			return (record) => visited.push(record);
		});
		expect(passes).toBe(2);
		expect(result).toEqual({ count: 2, warnings: [] });
		expect(visited).toEqual(parseJsonRecords(text).records);
		expect(visited).toEqual([{ a: 1 }, { a: 2 }]);
	});
});
