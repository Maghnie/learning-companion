// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { parseExportFile } from "./parse";
import type { ExportSchema } from "./types";

// Two entries of export-schema.json. PII coverage of every entry is in
// pii-leak.test.ts; this checks that every record of a multi-record file is
// read and projected.
const schema: ExportSchema = {
	version: "test",
	description: "Two entries of export-schema.json.",
	files: {
		"courses_lessonuserstate.json": {
			allowed_columns: [
				"lesson_info_id",
				"lesson_version_id",
				"blocks_completed",
				"blocks_total",
				"completed_ts",
				"started_ts",
				"last_active_ts",
				"node_completed_ts",
			],
		},
		"stg_events__student_action.json": {
			allowed_actions: ["finished_lesson", "finished_practice"],
			allowed_columns: [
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
		},
	},
};

// Shaped after account_emailaddress.json — a file intentionally NOT in the
// manifest above, so the exclusion path is what's under test here, not the
// column allowlist. Exclusion happens by filename alone (see filter.ts),
// so a fabricated value below exercises the same path as a real one would.
const EXCLUDED_FILE_SAMPLE = `{"email": "jane.doe@example.com", "id": 90000001, "primary": true, "user_id": 10000001, "verified": true}`;

// Two records on separate lines, shaped like courses_lessonuserstate.json
// (fabricated values): a parser that stops after the first object fails here.
const LESSON_USER_STATE_NDJSON = [
	`{"blocks_completed": 0, "blocks_total": 1, "completed_ts": null, "content_hashes": {}, "deserialized_lesson_state": {}, "id": 90000101, "last_active_ts": "2026-05-04T09:12:00.250000+00:00", "lesson_info_id": 20595, "lesson_state": {}, "lesson_version_id": 93904, "node_completed_ts": null, "progress_data": {"problems": []}, "started_ts": "2026-05-04T09:12:00.125000+00:00", "user_id": 10000001}`,
	`{"blocks_completed": 1, "blocks_total": 1, "completed_ts": "2026-05-04T09:20:00.500000+00:00", "content_hashes": {}, "deserialized_lesson_state": {}, "id": 90000102, "last_active_ts": "2026-05-04T09:23:00.750000+00:00", "lesson_info_id": 37249, "lesson_state": {}, "lesson_version_id": 96114, "node_completed_ts": "2026-05-04T09:22:00.375000+00:00", "progress_data": {"problems": [{"asset_id": "LessonPeriodicPhenomenaV5_Problem1_Solvable", "block_num": 1, "difficulty": "basic", "state": "correct", "viewed_solution": true}]}, "started_ts": "2026-05-04T09:10:00.625000+00:00", "user_id": 10000001}`,
].join("\n");

const STUDENT_ACTION_NDJSON = [
	`{"action": "finished_lesson", "student_action_id": "sa_9f1c2e", "course_slug": "trigonometric-functions", "chapter_slug": "periodic-functions", "content_slug": "periodic-phenomena", "content_type": "lesson", "answer_was_correct": true, "created_at": "2026-05-04T09:05:00.123456", "problem_name": null, "learning_experience": "default", "tries_made": 2, "ip_address": "203.0.113.5", "ident": "Ax7Qm2Lp9RvTsWbNcXeYdGjKfHzUiOaB"}`,
	// Not in allowed_actions — must be dropped entirely, not just column-filtered.
	`{"action": "clicked_button", "course_slug": "trigonometric-functions", "ident": "Ax7Qm2Lp9RvTsWbNcXeYdGjKfHzUiOaB"}`,
].join("\n");

const parse = (filename: string, text: string) =>
	parseExportFile(filename, text, schema).output;

describe("parseExportFile", () => {
	it("reads all lines of a real multi-record file", async () => {
		const result = parse(
			"courses_lessonuserstate.json",
			LESSON_USER_STATE_NDJSON,
		);
		expect(result.filename).toBe("courses_lessonuserstate.json");
		expect(result.warnings).toBeUndefined();
		expect(result.data).toHaveLength(2);
	});

	it("keeps only allowlisted columns and drops denylisted ones (id, user_id, content_hashes, lesson_state, deserialized_lesson_state, progress_data)", async () => {
		const result = parse(
			"courses_lessonuserstate.json",
			LESSON_USER_STATE_NDJSON,
		);
		for (const record of result.data) {
			expect(Object.keys(record).sort()).toEqual(
				[
					"blocks_completed",
					"blocks_total",
					"completed_ts",
					"last_active_ts",
					"lesson_info_id",
					"lesson_version_id",
					"node_completed_ts",
					"started_ts",
				].sort(),
			);
		}
		expect(result.data[0]).toMatchObject({
			lesson_info_id: 20595,
			blocks_completed: 0,
		});
		expect(result.data[1]).toMatchObject({
			lesson_info_id: 37249,
			blocks_completed: 1,
		});
	});

	it("applies the action allowlist before column projection (student_action)", async () => {
		const result = parse(
			"stg_events__student_action.json",
			STUDENT_ACTION_NDJSON,
		);
		expect(result.data).toHaveLength(1); // "clicked_button" dropped
		const [record] = result.data;
		expect(record.action).toBe("finished_lesson");
		// Stable natural key survives column projection
		expect(record.student_action_id).toBe("sa_9f1c2e");
		expect(record).not.toHaveProperty("ip_address");
		expect(record).not.toHaveProperty("ident");
	});

	it("returns no data and a warning for a file that isn't in the manifest, even with PII-shaped fields present", async () => {
		const result = parse("account_emailaddress.json", EXCLUDED_FILE_SAMPLE);
		expect(result.data).toHaveLength(0);
		expect(result.warnings).toContain(
			"Schema not found for file: account_emailaddress.json",
		);
	});
});
