// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import schema from "../../schemas/export-schema.json" with { type: "json" };
import { filterJsonStream } from "./filter";
import type { SchemaFileEntry } from "./types";

const NESTED_KEYS = ["asset_id", "problem_name", "state", "viewed_solution"];

const lessonSchema: SchemaFileEntry = {
	allowed_columns: ["lesson_info_id"],
	allowed_nested: { "progress_data.problems": NESTED_KEYS },
};

function filterRows(rows: unknown[], fileSchema = lessonSchema) {
	return filterJsonStream(
		rows.map((r) => JSON.stringify(r)).join("\n"),
		fileSchema,
	);
}

describe("filterJsonStream nested projection (allowed_nested)", () => {
	it("keeps only the allowlisted keys of each nested entry", () => {
		const { data, warnings } = filterRows([
			{
				lesson_info_id: 37249,
				user_id: 10000001,
				progress_data: {
					attempts: 4,
					problems: [
						{
							asset_id: "LessonPeriodicPhenomenaV5_Problem1_Solvable",
							block_num: 1,
							difficulty: "basic",
							state: "correct",
							viewed_solution: true,
							user_answer: "free text the learner typed",
						},
						{
							problem_name: "period-of-sine",
							problem_num: 2,
							state: "incorrect",
							viewed_solution: false,
						},
					],
				},
			},
		]);

		expect(warnings).toEqual([]);
		expect(data).toEqual([
			{
				lesson_info_id: 37249,
				progress_data: {
					problems: [
						{
							asset_id: "LessonPeriodicPhenomenaV5_Problem1_Solvable",
							state: "correct",
							viewed_solution: true,
						},
						{
							problem_name: "period-of-sine",
							state: "incorrect",
							viewed_solution: false,
						},
					],
				},
			},
		]);
	});

	it("drops non-scalar values even under an allowlisted key", () => {
		const { data } = filterRows([
			{
				lesson_info_id: 1,
				progress_data: {
					problems: [
						{ asset_id: { nested: "object" }, state: ["a"], problem_name: "p" },
					],
				},
			},
		]);
		expect(data[0].progress_data).toEqual({
			problems: [{ problem_name: "p" }],
		});
	});

	it("drops entries left with no allowlisted key", () => {
		const { data, warnings } = filterRows([
			{
				lesson_info_id: 1,
				progress_data: { problems: [{ problem_num: 3 }, { state: "correct" }] },
			},
		]);
		expect(warnings).toEqual([]);
		expect(data[0].progress_data).toEqual({ problems: [{ state: "correct" }] });
	});

	it("keeps an empty list as an empty list", () => {
		const { data } = filterRows([
			{ lesson_info_id: 1, progress_data: { problems: [] } },
		]);
		expect(data[0]).toEqual({
			lesson_info_id: 1,
			progress_data: { problems: [] },
		});
	});

	it("omits the path silently when it is missing or null", () => {
		const { data, warnings } = filterRows([
			{ lesson_info_id: 1 },
			{ lesson_info_id: 2, progress_data: null },
			{ lesson_info_id: 3, progress_data: {} },
			{ lesson_info_id: 4, progress_data: { problems: null } },
		]);
		expect(warnings).toEqual([]);
		expect(data).toEqual([
			{ lesson_info_id: 1 },
			{ lesson_info_id: 2 },
			{ lesson_info_id: 3 },
			{ lesson_info_id: 4 },
		]);
	});

	it("decodes nested columns that the export stores as JSON text", () => {
		const { data, warnings } = filterRows([
			{
				lesson_info_id: 1,
				progress_data: JSON.stringify({
					problems: [{ asset_id: "A_Solvable", hint: "dropped" }],
				}),
			},
		]);
		expect(warnings).toEqual([]);
		expect(data[0].progress_data).toEqual({
			problems: [{ asset_id: "A_Solvable" }],
		});
	});

	it("flags malformed values as invalid, with one aggregate warning per kind", () => {
		const { data, warnings, hasInvalidRecords } = filterRows([
			{ lesson_info_id: 1, progress_data: { problems: "not a list" } },
			{ lesson_info_id: 2, progress_data: { problems: { asset_id: "x" } } },
			{ lesson_info_id: 3, progress_data: "not json" },
			{
				lesson_info_id: 4,
				progress_data: { problems: [42, null, "x", { asset_id: "ok" }] },
			},
		]);

		expect(data).toEqual([
			{ lesson_info_id: 1 },
			{ lesson_info_id: 2 },
			{ lesson_info_id: 3 },
			{ lesson_info_id: 4, progress_data: { problems: [{ asset_id: "ok" }] } },
		]);
		expect(warnings).toEqual([
			"progress_data.problems: 3 values are not a list.",
			"progress_data.problems: 3 entries are not a JSON object.",
		]);
		expect(hasInvalidRecords).toBe(true);
	});

	it("uses the singular in warnings for a single malformed value", () => {
		const { warnings } = filterRows([
			{ lesson_info_id: 1, progress_data: { problems: 7 } },
			{ lesson_info_id: 2, progress_data: { problems: [1] } },
		]);
		expect(warnings).toEqual([
			"progress_data.problems: 1 value is not a list.",
			"progress_data.problems: 1 entry is not a JSON object.",
		]);
	});

	it("ignores nested data entirely when the file declares no allowed_nested", () => {
		const { data } = filterRows(
			[{ lesson_info_id: 1, progress_data: { problems: [{ asset_id: "x" }] } }],
			{ allowed_columns: ["lesson_info_id"] },
		);
		expect(data).toEqual([{ lesson_info_id: 1 }]);
	});

	it("is declared for lesson and practice progress in the real manifest", () => {
		for (const filename of [
			"courses_lessonuserstate.json",
			"practice_practiceuserstate.json",
		] as const) {
			const fileSchema: SchemaFileEntry = schema.files[filename];
			expect(fileSchema.allowed_nested).toEqual({
				"progress_data.problems": NESTED_KEYS,
			});
			const { data } = filterJsonStream(
				JSON.stringify({
					progress_data: {
						problems: [{ problem_name: "p", problem_num: 1, answer: "x" }],
					},
				}),
				fileSchema,
			);
			expect(data).toEqual([
				{ progress_data: { problems: [{ problem_name: "p" }] } },
			]);
		}
	});
});

describe("filterJsonStream records and columns", () => {
	const columnSchema: SchemaFileEntry = {
		allowed_columns: ["action", "course_slug"],
	};

	it("returns nothing, and is not valid JSON, for empty or blank text", () => {
		for (const text of ["", "  \n\t "]) {
			expect(filterJsonStream(text, lessonSchema)).toStrictEqual({
				data: [],
				warnings: [],
				isValidJson: false,
				hasInvalidRecords: false,
			});
		}
	});

	it("flags records that are not JSON objects as invalid, with a numbered warning each", () => {
		const { data, warnings, isValidJson, hasInvalidRecords } = filterJsonStream(
			JSON.stringify([1, "text", null, [1], { action: "a" }]),
			columnSchema,
		);

		expect(data).toStrictEqual([{ action: "a" }]);
		expect(warnings).toEqual([
			"Record 1 is not a JSON object.",
			"Record 2 is not a JSON object.",
			"Record 3 is not a JSON object.",
			"Record 4 is not a JSON object.",
		]);
		// The text parsed, but its records are faulty: the pipeline rejects it.
		expect(isValidJson).toBe(true);
		expect(hasInvalidRecords).toBe(true);
	});

	it("leaves out allowed columns the record does not have", () => {
		const { data } = filterRows([{ action: "a", user_id: 7 }], columnSchema);

		expect(data).toStrictEqual([{ action: "a" }]);
	});

	it("drops records left with no allowed column", () => {
		const { data, warnings } = filterRows(
			[{ user_id: 7, email: "x@example.com" }, { course_slug: "c" }],
			columnSchema,
		);

		expect(data).toStrictEqual([{ course_slug: "c" }]);
		expect(warnings).toEqual([]);
	});

	it("is not valid JSON when the text parsed only in part", () => {
		const { data, warnings, isValidJson } = filterJsonStream(
			'{"action":"a"}\n{"action":"b"}\nnot json',
			columnSchema,
		);

		expect(data).toStrictEqual([{ action: "a" }, { action: "b" }]);
		expect(warnings).toHaveLength(1);
		expect(isValidJson).toBe(false);
	});
});

describe("filterJsonStream actionFilter (keeps StudentActionEvent records by their action)", () => {
	const eventSchema: SchemaFileEntry = {
		allowed_columns: ["action", "course_slug"],
	};
	const rows = [
		{ action: "started_course", course_slug: "a" },
		{ action: "viewed_page", course_slug: "b" },
		{ action: 42, course_slug: "c" },
		{ course_slug: "d" },
	];
	const text = rows.map((r) => JSON.stringify(r)).join("\n");

	it("keeps only records whose action is listed", () => {
		const { data } = filterJsonStream(text, {
			...eventSchema,
			allowed_actions: ["started_course", "answered_solvable"],
		});

		expect(data).toStrictEqual([
			{ action: "started_course", course_slug: "a" },
		]);
	});

	it("keeps every record when the filter is empty or absent", () => {
		const all = [
			{ action: "started_course", course_slug: "a" },
			{ action: "viewed_page", course_slug: "b" },
			{ action: 42, course_slug: "c" },
			{ course_slug: "d" },
		];

		expect(
			filterJsonStream(text, { ...eventSchema, allowed_actions: [] }).data,
		).toStrictEqual(all);
		expect(filterJsonStream(text, eventSchema).data).toStrictEqual(all);
	});
});

describe("filterJsonStream nested projection: scalars and paths", () => {
	it("keeps null, string, number and boolean values", () => {
		const { data } = filterRows([
			{
				progress_data: {
					problems: [
						{
							asset_id: 42,
							problem_name: "",
							state: null,
							viewed_solution: false,
						},
					],
				},
			},
		]);

		expect(data).toStrictEqual([
			{
				progress_data: {
					problems: [
						{
							asset_id: 42,
							problem_name: "",
							state: null,
							viewed_solution: false,
						},
					],
				},
			},
		]);
	});

	it("rebuilds every parent of a path deeper than two segments", () => {
		const deepSchema: SchemaFileEntry = {
			allowed_columns: [],
			allowed_nested: { "a.b.items": ["id"] },
		};

		const { data } = filterRows(
			[{ a: { b: { items: [{ id: 1, secret: "s" }] }, other: 1 } }],
			deepSchema,
		);

		expect(data).toStrictEqual([{ a: { b: { items: [{ id: 1 }] } } }]);
	});

	it("keeps both lists when two paths share a parent", () => {
		const sharedSchema: SchemaFileEntry = {
			allowed_columns: [],
			allowed_nested: {
				"progress_data.problems": ["state"],
				"progress_data.hints": ["used"],
			},
		};

		const { data } = filterRows(
			[
				{
					progress_data: {
						problems: [{ state: "correct" }],
						hints: [{ used: true }],
					},
				},
			],
			sharedSchema,
		);

		expect(data).toStrictEqual([
			{
				progress_data: {
					problems: [{ state: "correct" }],
					hints: [{ used: true }],
				},
			},
		]);
	});
});
