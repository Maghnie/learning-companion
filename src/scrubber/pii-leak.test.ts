// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import schema from "../../schemas/export-schema.json" with { type: "json" };
import { parseExportFile } from "./parse";
import { generatePseudonymToken } from "./pseudonymize";
import { buildGraph } from "./toGraph";
import type { ExportSchema } from "./types";

const parse = (filename: string, text: string) =>
	parseExportFile(filename, text, schema as ExportSchema).output;

// Fields that must never reach the output, listed here rather than read
// from the manifest so a misconfigured manifest fails the test.
const PII_FIELDS = [
	"email",
	"first_name",
	"last_name",
	"ip_address",
	"user_agent",
	"latitude",
	"longitude",
	"lat",
	"long",
	"stripe_id",
	"primary",
	"verified",
	"ident",
	"user_id",
	"phone",
	"address",
	"birthday",
	"gender",
	"age",
	"ssn",
	"social_security",
	"credit_card",
];

describe("PII leak prevention", () => {
	it("should drop all PII fields from every file that is in the manifest", async () => {
		// Test each file declared in the schema
		for (const [filename, fileSchema] of Object.entries(schema.files)) {
			// Build a sample record: include allowed columns + every PII field
			const record: Record<string, unknown> = {};
			for (const col of fileSchema.allowed_columns) {
				record[col] = `test-${col}`;
			}
			for (const pii of PII_FIELDS) {
				record[pii] = `pii-${pii}`;
			}

			const idIsAllowlisted = fileSchema.allowed_columns.includes("id");
			if (idIsAllowlisted) {
				record.id = 999;
			}
			record.user_id = 12345;

			const jsonText = JSON.stringify(record);
			const result = parse(filename, jsonText);

			// The record passes the action filter (if any) because we use a dummy action.
			// If action filter is defined, we need to set a valid action.
			// For simplicity, we'll handle student_action separately (see next test).
			// For other files, we expect exactly one record.
			if (filename === "stg_events__student_action.json") {
				// This file has an action filter; our dummy record may not have a valid action.
				// We'll test it specifically below.
				continue;
			}

			expect(result.data).toHaveLength(1);
			const output = result.data[0];

			// Ensure no PII field appears
			for (const pii of PII_FIELDS) {
				expect(output).not.toHaveProperty(pii);
			}
			// `id` is only absent when the manifest doesn't allowlist it —
			// otherwise it's legitimate stable-key data, not PII.
			if (!idIsAllowlisted) {
				expect(output).not.toHaveProperty("id");
			} else {
				expect(output).toHaveProperty("id", 999);
			}
			// user_id is never allowlisted anywhere — always pseudonymized
			// client-side instead.
			expect(output).not.toHaveProperty("user_id");

			// Ensure all allowed columns are still present
			for (const col of fileSchema.allowed_columns) {
				expect(output).toHaveProperty(col);
			}
		}
	});

	it("should apply action filtering and drop PII from student_action", async () => {
		// 1) Action not in allowed_actions → entire row dropped
		const disallowed = {
			action: "clicked_button", // not allowed
			course_slug: "test",
			ip_address: "1.2.3.4",
			ident: "some_ident",
			email: "pii@example.com",
			content_slug: "test",
			created_at: "2026-01-01T00:00:00Z",
			answer_was_correct: true,
		};
		const resultDisallowed = parse(
			"stg_events__student_action.json",
			JSON.stringify(disallowed),
		);
		expect(resultDisallowed.data).toHaveLength(0);

		// 2) Action allowed, but PII fields present → they must be dropped
		const allowed = {
			action: "finished_lesson", // allowed
			student_action_id: "sa_test_001", // stable natural key
			course_slug: "test",
			ip_address: "1.2.3.4",
			ident: "some_ident",
			email: "pii@example.com",
			content_slug: "test",
			created_at: "2026-01-01T00:00:00Z",
			answer_was_correct: true,
			problem_name: null,
			learning_experience: "default",
			tries_made: 1,
		};
		const resultAllowed = parse(
			"stg_events__student_action.json",
			JSON.stringify(allowed),
		);
		expect(resultAllowed.data).toHaveLength(1);
		const record = resultAllowed.data[0];
		// PII fields should be absent
		expect(record).not.toHaveProperty("ip_address");
		expect(record).not.toHaveProperty("ident");
		expect(record).not.toHaveProperty("email");
		// Allowed action and other columns should be present
		expect(record).toHaveProperty("action", "finished_lesson");
		expect(record).toHaveProperty("course_slug", "test");
		expect(record).toHaveProperty("created_at");
		// stable natural key must pass through untouched
		expect(record).toHaveProperty("student_action_id", "sa_test_001");
	});

	it("should return empty data and warning for files not in the manifest", async () => {
		const excludedFile = "account_emailaddress.json";
		const result = parse(
			excludedFile,
			'{"email": "test@example.com", "id": 90000001, "primary": true}',
		);
		expect(result.data).toHaveLength(0);
		expect(result.warnings).toContain(
			`Schema not found for file: ${excludedFile}`,
		);
	});

	it("should not contain any PII in the final graph payload", async () => {
		// Use a file that is in the manifest (any) and include PII extra fields
		const filename = "courses_courseuserstate.json";
		const record = {
			course_info_id: 501,
			course_version_id: 9,
			percent_complete: 100,
			started_ts: "2026-01-01T00:00:00Z",
			last_active_ts: "2026-01-05T00:00:00Z",
			// PII extras
			email: "test@example.com",
			user_id: 12345,
			ip_address: "1.2.3.4",
			first_name: "John",
		};
		const result = parse(filename, JSON.stringify(record));
		expect(result.data).toHaveLength(1);

		// Build graph payload
		const token = generatePseudonymToken();
		const payload = buildGraph([result], `User:${token}`).payload;

		// Check all nodes
		for (const node of payload.nodes) {
			for (const pii of PII_FIELDS) {
				expect(node.properties).not.toHaveProperty(pii);
			}
		}
		// Check all edges
		for (const edge of payload.edges) {
			if (edge.properties) {
				for (const pii of PII_FIELDS) {
					expect(edge.properties).not.toHaveProperty(pii);
				}
			}
		}
	});

	it("should not have any PII field listed in allowed_columns (manifest integrity)", () => {
		// This static check ensures the manifest itself doesn't accidentally allow a PII field.
		for (const [_filename, fileSchema] of Object.entries(schema.files)) {
			for (const col of fileSchema.allowed_columns) {
				expect(PII_FIELDS).not.toContain(col);
			}
		}
	});
});

// Every property the payload may carry, and nothing else from rows that
// are full of fields that must be dropped.
describe("PII leak prevention: payload properties", () => {
	// Each node type's properties copied from its row.
	const ROW_NODE_KEYS: Record<string, string[]> = {
		User: [],
		Course: ["course_info_id", "course_version_id"],
		Lesson: ["lesson_info_id", "lesson_version_id"],
		PracticeSet: ["practice_set_id"],
		StudentActionEvent: [
			"student_action_id",
			"action",
			"course_slug",
			"chapter_slug",
			"content_slug",
			"content_type",
			"answer_was_correct",
			"created_at",
			"problem_name",
			"learning_experience",
			"tries_made",
		],
	};
	// The rest: what the bridge resolves, and the course columns only some
	// events carry.
	const RESOLVED_NODE_KEYS: Record<string, string[]> = {
		Course: ["slug", "name", "slug_source"],
		Chapter: ["course_slug", "chapter_slug", "title", "is_default_chapter"],
		Lesson: ["content_slug", "course_slug", "chapter_slug"],
		PracticeSet: ["content_slug", "course_slug", "chapter_slug"],
		StudentActionEvent: ["course_id", "course_name"],
	};
	const EDGE_KEYS: Record<string, string[]> = {
		ENROLLED_IN: ["percent_complete", "started_ts", "last_active_ts"],
		COMPLETED: [
			"last_active_ts",
			"completed_ts",
			"node_completed_ts",
			"best_score",
		],
		// problems_recorded and solutions_viewed: counts derived from the
		// nested progress_data.problems (for "What do I do after a wrong
		// answer?"); the problems themselves are never emitted.
		ATTEMPTED: [
			"blocks_completed",
			"blocks_total",
			"started_ts",
			"last_active_ts",
			"problems_recorded",
			"solutions_viewed",
		],
		PRACTICED: [
			"problems_completed",
			"problems_total",
			"best_score",
			"started_ts",
			"last_active_ts",
			"problems_recorded",
			"solutions_viewed",
		],
		PART_OF: [],
	};

	const pii = Object.fromEntries(PII_FIELDS.map((f) => [f, `pii-${f}`]));
	// Every value that must not survive contains "LEAK".
	const nestedProblem = {
		block_num: 1,
		difficulty: "LEAK-difficulty",
		user_answer: "LEAK-user-answer",
		hint: { text: "LEAK-hint" },
		state: "correct",
		viewed_solution: true,
	};
	const rows: Record<string, Record<string, unknown>[]> = {
		"courses_courseuserstate.json": [
			{
				course_info_id: 2928,
				course_version_id: 41,
				percent_complete: 100,
				started_ts: "2026-05-03T08:59:00Z",
				last_active_ts: "2026-05-04T10:00:00Z",
				id: "LEAK-row-id",
				...pii,
			},
			{
				course_info_id: 1193,
				course_version_id: 7,
				percent_complete: 1,
				started_ts: "2026-05-02T08:00:00Z",
				last_active_ts: "2026-05-02T09:00:00Z",
				...pii,
			},
		],
		"courses_courseuserrecommendation.json": [
			{
				course_info_id: 2928,
				course_slug: "trigonometric-functions",
				course_name: "Trigonometry",
				generated_uuid: "LEAK-uuid",
				image_url: "https://LEAK.example.invalid/image.png",
				recommended_content: { lesson: "LEAK-recommended-content" },
				...pii,
			},
		],
		"courses_courseuserrecommendationfallback.json": [
			{
				course_info_id: 2433,
				course_slug: "algebra",
				course_name: "Algebra",
				reason: "LEAK-fallback-reason",
				...pii,
			},
		],
		"courses_lessonuserstate.json": [
			{
				lesson_info_id: 37249,
				lesson_version_id: 12,
				blocks_completed: 6,
				blocks_total: 6,
				completed_ts: "2026-05-03T09:20:00Z",
				started_ts: "2026-05-03T09:00:00Z",
				last_active_ts: "2026-05-03T09:20:00Z",
				node_completed_ts: "2026-05-03T09:20:00Z",
				lesson_state: { notes: "LEAK-lesson-state" },
				progress_data: {
					secret: "LEAK-progress",
					problems: [{ ...nestedProblem, asset_id: "period-of-sine_Solvable" }],
				},
				...pii,
			},
		],
		"practice_practiceuserstate.json": [
			{
				practice_set_id: 8801,
				problems_completed: 3,
				problems_total: 5,
				best_score: 2,
				completed_ts: null,
				started_ts: "2026-05-05T10:55:00Z",
				last_active_ts: "2026-05-05T11:00:00Z",
				progress_data: {
					problems: [
						{ ...nestedProblem, problem_name: "logic-grid-3x3" },
						{ problem_num: 2, state: "correct", note: "LEAK-nameless" },
					],
				},
				...pii,
			},
		],
		"stg_events__student_action.json": [
			{
				student_action_id: "evt-1",
				action: "started_course",
				course_id: null,
				course_name: "Math Puzzles",
				course_slug: "foundation-puzzles-long-set",
				chapter_slug: "none",
				created_at: "2026-05-02T08:00:00.120Z",
				review_set_id: "LEAK-review-set-id",
				...pii,
			},
			{
				student_action_id: "evt-2",
				action: "course_version_upgrade",
				course_id: 2433,
				course_slug: "algebra",
				course_name: "Algebra",
				created_at: "2026-05-01T00:00:00Z",
				...pii,
			},
			{
				student_action_id: "evt-3",
				action: "answered_solvable",
				course_id: 2928,
				course_name: "Trigonometry",
				course_slug: "trigonometric-functions",
				chapter_slug: "periodic-functions",
				content_slug: "period-and-amplitude",
				content_type: "lesson",
				answer_was_correct: true,
				created_at: "2026-05-03T09:02:00Z",
				problem_name: "period-of-sine",
				learning_experience: "default",
				tries_made: null,
				...pii,
			},
			{
				student_action_id: "evt-4",
				action: "answered_solvable",
				course_slug: "foundation-puzzles-long-set",
				chapter_slug: "none",
				content_slug: "logic-grids-practice",
				content_type: "practice",
				answer_was_correct: false,
				created_at: "2026-05-05T11:00:00Z",
				problem_name: "logic-grid-3x3",
				...pii,
			},
			{
				// Dropped by the action allowlist
				student_action_id: "LEAK-viewed-solvable",
				action: "viewed_solvable",
				course_slug: "LEAK-viewed-course",
				created_at: "2026-05-03T09:01:00Z",
			},
		],
	};

	function scrubAll() {
		const outputs = Object.entries(rows).map(
			([filename, data]) =>
				parseExportFile(
					filename,
					data.map((r) => JSON.stringify(r)).join("\n"),
					schema as ExportSchema,
				).output,
		);
		return buildGraph(outputs, "User:pseudonym-token");
	}

	it("covers every file in the manifest", () => {
		expect(Object.keys(rows).sort()).toEqual(Object.keys(schema.files).sort());
	});

	it("drops every non-allowlisted column, nested key and action", () => {
		const { payload } = scrubAll();
		const serialized = JSON.stringify(payload);
		expect(serialized).not.toContain("LEAK");
		expect(serialized).not.toContain("pii-");
		// Nested progress feeds the bridge only; none of it is emitted.
		expect(serialized).not.toContain("_Solvable");
		expect(serialized).not.toContain("viewed_solution");
	});

	it("emits nested problem progress only as two counts", () => {
		const { payload } = scrubAll();
		const counted = payload.edges.filter(
			(e) => e.properties && "problems_recorded" in e.properties,
		);
		expect(counted.length).toBeGreaterThan(0);
		for (const edge of counted) {
			const { problems_recorded, solutions_viewed } = edge.properties ?? {};
			expect(Number.isInteger(problems_recorded)).toBe(true);
			expect(Number.isInteger(solutions_viewed)).toBe(true);
			expect(solutions_viewed as number).toBeLessThanOrEqual(
				problems_recorded as number,
			);
		}
	});

	it("only emits the allowed properties", () => {
		const { payload } = scrubAll();
		const newKeys: Record<string, Set<string>> = {};
		for (const node of payload.nodes) {
			const baseline = ROW_NODE_KEYS[node.type] ?? [];
			for (const key of Object.keys(node.properties)) {
				if (baseline.includes(key)) continue;
				newKeys[node.type] ??= new Set();
				newKeys[node.type].add(key);
			}
		}
		const sortSets = (sets: Record<string, Set<string> | string[]>) =>
			Object.fromEntries(
				Object.entries(sets).map(([type, keys]) => [type, [...keys].sort()]),
			);
		// Equal, not just a subset: the fixture exercises every resolved key.
		expect(sortSets(newKeys)).toEqual(sortSets(RESOLVED_NODE_KEYS));

		for (const edge of payload.edges) {
			for (const key of Object.keys(edge.properties ?? {})) {
				expect(EDGE_KEYS[edge.type], `${edge.type}.${key}`).toContain(key);
			}
		}
	});

	it("takes course names and slugs only from the approved columns", () => {
		const { payload } = scrubAll();
		const courses = payload.nodes.filter((n) => n.type === "Course");
		expect(courses.map((c) => c.properties)).toEqual([
			{
				course_info_id: 2928,
				course_version_id: 41,
				slug: "trigonometric-functions",
				name: "Trigonometry",
				slug_source: "recommendation",
			},
			{
				course_info_id: 1193,
				course_version_id: 7,
				slug: "foundation-puzzles-long-set",
				name: "Math Puzzles",
				slug_source: "started_ts_match",
			},
		]);
	});
});
