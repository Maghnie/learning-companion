// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { buildGraph } from "./toGraph";
import type { FilteredOutput } from "./types";

const USER_NODE_ID = "User:test-token";

describe("buildGraph", () => {
	it("always includes exactly one User node, even with no inputs", () => {
		const payload = buildGraph([], USER_NODE_ID).payload;
		expect(payload.schema_version).toBe("2.0.0");
		expect(payload.nodes).toEqual([
			{ id: USER_NODE_ID, type: "User", properties: {} },
		]);
		expect(payload.edges).toEqual([]);
	});

	it("maps CourseUserState to a Course node + ENROLLED_IN, and adds COMPLETED at 100%", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_courseuserstate.json",
				data: [
					{
						course_info_id: 501,
						course_version_id: 9,
						percent_complete: 100,
						started_ts: "2026-01-01T00:00:00Z",
						last_active_ts: "2026-01-05T00:00:00Z",
					},
					{
						course_info_id: 502,
						course_version_id: 3,
						percent_complete: 40,
						started_ts: "2026-02-01T00:00:00Z",
						last_active_ts: "2026-02-02T00:00:00Z",
					},
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toContainEqual({
			id: "Course:501",
			type: "Course",
			properties: { course_info_id: 501, course_version_id: 9 },
		});
		expect(payload.edges).toContainEqual({
			id: `ENROLLED_IN:${USER_NODE_ID}:Course:501`,
			type: "ENROLLED_IN",
			source: USER_NODE_ID,
			target: "Course:501",
			properties: {
				percent_complete: 100,
				started_ts: "2026-01-01T00:00:00Z",
				last_active_ts: "2026-01-05T00:00:00Z",
			},
		});
		// 100% complete -> also COMPLETED
		expect(payload.edges).toContainEqual({
			id: `COMPLETED:${USER_NODE_ID}:Course:501`,
			type: "COMPLETED",
			source: USER_NODE_ID,
			target: "Course:501",
			properties: {
				last_active_ts: "2026-01-05T00:00:00Z",
			},
		});
		// 40% complete -> ENROLLED_IN only, no COMPLETED
		const course502Edges = payload.edges.filter(
			(e) => e.target === "Course:502",
		);
		expect(course502Edges).toEqual([
			{
				id: `ENROLLED_IN:${USER_NODE_ID}:Course:502`,
				type: "ENROLLED_IN",
				source: USER_NODE_ID,
				target: "Course:502",
				properties: {
					percent_complete: 40,
					started_ts: "2026-02-01T00:00:00Z",
					last_active_ts: "2026-02-02T00:00:00Z",
				},
			},
		]);
	});

	it("maps LessonUserState to ATTEMPTED, adding COMPLETED only when completed_ts is set", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_lessonuserstate.json",
				data: [
					{
						lesson_info_id: 20595,
						lesson_version_id: 93904,
						blocks_completed: 1,
						blocks_total: 1,
						started_ts: "2026-07-31T13:26:29Z",
						last_active_ts: "2026-07-31T13:37:00Z",
						completed_ts: "2026-07-31T13:34:30Z",
						node_completed_ts: "2026-07-31T13:36:58Z",
					},
					{
						lesson_info_id: 20596,
						lesson_version_id: 93905,
						blocks_completed: 0,
						blocks_total: 3,
						started_ts: "2026-07-31T13:40:00Z",
						last_active_ts: "2026-07-31T13:41:00Z",
						completed_ts: null,
					},
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toContainEqual({
			id: "Lesson:20595",
			type: "Lesson",
			properties: { lesson_info_id: 20595, lesson_version_id: 93904 },
		});

		// Valid rows, but no events to place the lessons in a chapter
		expect(payload.warnings).toEqual([
			"2 lessons could not be matched to a chapter",
		]);

		expect(payload.edges).toContainEqual({
			id: `ATTEMPTED:${USER_NODE_ID}:Lesson:20595`,
			type: "ATTEMPTED",
			source: USER_NODE_ID,
			target: "Lesson:20595",
			properties: {
				blocks_completed: 1,
				blocks_total: 1,
				started_ts: "2026-07-31T13:26:29Z",
				last_active_ts: "2026-07-31T13:37:00Z",
			},
		});

		expect(payload.edges).toContainEqual({
			id: `COMPLETED:${USER_NODE_ID}:Lesson:20595`,
			type: "COMPLETED",
			source: USER_NODE_ID,
			target: "Lesson:20595",
			properties: {
				completed_ts: "2026-07-31T13:34:30Z",
				node_completed_ts: "2026-07-31T13:36:58Z",
			},
		});

		const lesson2Edges = payload.edges.filter(
			(e) => e.target === "Lesson:20596",
		);
		expect(lesson2Edges).toEqual([
			{
				id: `ATTEMPTED:${USER_NODE_ID}:Lesson:20596`,
				type: "ATTEMPTED",
				source: USER_NODE_ID,
				target: "Lesson:20596",
				properties: {
					blocks_completed: 0,
					blocks_total: 3,
					started_ts: "2026-07-31T13:40:00Z",
					last_active_ts: "2026-07-31T13:41:00Z",
				},
			},
		]);
	});

	it("keys StudentActionEvent nodes by student_action_id and is idempotent across re-parses", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "stg_events__student_action.json",
				data: [
					{
						student_action_id: "sa_abc123",
						action: "finished_lesson",
						course_slug: "trigonometric-functions",
						created_at: "2026-07-31T13:23:18Z",
					},
				],
			},
		];

		const first = buildGraph(outputs, USER_NODE_ID).payload;
		const second = buildGraph(outputs, USER_NODE_ID).payload;
		const listIds = (payload: typeof first) =>
			payload.nodes
				.filter((n) => n.type === "StudentActionEvent")
				.map((n) => n.id);

		expect(listIds(first)).toEqual(["StudentActionEvent:sa_abc123"]);
		expect(listIds(second)).toEqual(listIds(first));
	});

	it("skips a StudentActionEvent row missing student_action_id, instead of throwing", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "stg_events__student_action.json",
				data: [
					{
						action: "finished_lesson",
						created_at: "2026-07-31T13:23:18Z",
					}, // no student_action_id
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toHaveLength(1);
		expect(payload.edges).toHaveLength(0);
		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining("missing student_action_id"),
			]),
		);
	});

	it("skips a row missing its natural key with a warning, instead of throwing", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_courseuserstate.json",
				data: [{ course_version_id: 9, percent_complete: 40 }], // no course_info_id
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toHaveLength(1); // just the User node
		expect(payload.edges).toHaveLength(0);
		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining("missing course_info_id"),
			]),
		);
	});

	it("warns instead of throwing on a filename with no registered mapper", () => {
		const outputs: FilteredOutput[] = [
			{ filename: "some_future_export.json", data: [{ foo: "bar" }] },
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toHaveLength(1);
		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining(
					"No graph mapping for file: some_future_export.json",
				),
			]),
		);
	});

	it("propagates upstream FilteredOutput warnings (e.g. a malformed line) into the payload", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "practice_practiceuserstate.json",
				data: [],
				warnings: ["Parse error on line 3: Unexpected token"],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.warnings).toContain(
			"Parse error on line 3: Unexpected token",
		);
	});

	it("skips LessonUserState missing lesson_info_id and warns", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_lessonuserstate.json",
				data: [{ blocks_completed: 1 }], // missing lesson_info_id
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;
		expect(payload.nodes).toHaveLength(1);
		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining("missing lesson_info_id"),
			]),
		);
	});

	it("handles null, undefined, non-scalar values in toJSONPrimitive and whitespace completed_ts", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_courseuserstate.json",
				data: [
					{
						course_info_id: 999,
						course_version_id: null,
						percent_complete: "invalid_percent" as unknown as number, // non-number percent_complete -> no COMPLETED
						started_ts: undefined,
						last_active_ts: { obj: "complex" } as unknown as string, // defensive fallback
					},
				],
			},
			{
				filename: "courses_lessonuserstate.json",
				data: [
					{
						lesson_info_id: 777,
						completed_ts: "   ", // whitespace ts -> isTruthyTimestamp returns false
					},
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toContainEqual({
			id: "Course:999",
			type: "Course",
			properties: {
				course_info_id: 999,
				course_version_id: null,
			},
		});

		const courseEdges = payload.edges.filter((e) => e.target === "Course:999");
		expect(courseEdges).toHaveLength(1); // ENROLLED_IN only, no COMPLETED
		expect(courseEdges[0].properties).toEqual({
			percent_complete: "invalid_percent",
			started_ts: null,
			last_active_ts: "[object Object]",
		});

		// Lesson 777 has no COMPLETED edge because completed_ts is whitespace
		const lessonEdges = payload.edges.filter((e) => e.target === "Lesson:777");
		expect(lessonEdges).toHaveLength(1);
		expect(lessonEdges[0].type).toBe("ATTEMPTED");
	});

	it("shallow-merges properties on existing nodes in upsertNode", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "courses_courseuserstate.json",
				data: [
					{ course_info_id: 101, course_version_id: 1, percent_complete: 10 },
					{ course_info_id: 101, course_version_id: 2, percent_complete: 20 },
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		const courseNodes = payload.nodes.filter((n) => n.id === "Course:101");
		expect(courseNodes).toHaveLength(1);
		expect(courseNodes[0].properties).toEqual({
			course_info_id: 101,
			course_version_id: 2,
		});
	});

	it("maps PracticeUserState to PracticeSet node, PRACTICED edge, and COMPLETED edge when completed_ts set", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "practice_practiceuserstate.json",
				data: [
					{
						practice_set_id: 88,
						problems_completed: 5,
						problems_total: 5,
						best_score: 100,
						started_ts: "2026-03-01T00:00:00Z",
						last_active_ts: "2026-03-01T01:00:00Z",
						completed_ts: "2026-03-01T01:00:00Z",
					},
					{
						practice_set_id: 89,
						problems_completed: 2,
						problems_total: 5,
						completed_ts: null,
					},
					{
						// missing practice_set_id -> skipped
						problems_completed: 1,
					},
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		expect(payload.nodes).toContainEqual({
			id: "PracticeSet:88",
			type: "PracticeSet",
			properties: { practice_set_id: 88 },
		});

		expect(payload.edges).toContainEqual({
			id: `PRACTICED:${USER_NODE_ID}:PracticeSet:88`,
			type: "PRACTICED",
			source: USER_NODE_ID,
			target: "PracticeSet:88",
			properties: {
				problems_completed: 5,
				problems_total: 5,
				best_score: 100,
				started_ts: "2026-03-01T00:00:00Z",
				last_active_ts: "2026-03-01T01:00:00Z",
			},
		});

		expect(payload.edges).toContainEqual({
			id: `COMPLETED:${USER_NODE_ID}:PracticeSet:88`,
			type: "COMPLETED",
			source: USER_NODE_ID,
			target: "PracticeSet:88",
			properties: {
				completed_ts: "2026-03-01T01:00:00Z",
				best_score: 100,
			},
		});

		// Practice set 89 has no COMPLETED edge
		expect(
			payload.edges.filter((e) => e.target === "PracticeSet:89"),
		).toHaveLength(1);
		expect(payload.edges.find((e) => e.target === "PracticeSet:89")?.type).toBe(
			"PRACTICED",
		);

		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining("missing practice_set_id"),
			]),
		);
	});

	it("maps StudentActionEvent with all properties and skips rows missing created_at or whitespace student_action_id", () => {
		const outputs: FilteredOutput[] = [
			{
				filename: "stg_events__student_action.json",
				data: [
					{
						student_action_id: "sa_full",
						action: "completed",
						course_slug: "algebra",
						chapter_slug: "equations",
						content_slug: "linear-eq",
						content_type: "lesson",
						answer_was_correct: true,
						created_at: "2026-05-01T00:00:00Z",
						problem_name: "p1",
						learning_experience: "interactive",
						tries_made: 1,
						extra_ignored_prop: { nested: true },
					},
					{
						student_action_id: "   ", // whitespace -> skipped
						action: "completed",
						created_at: "2026-05-01T00:00:00Z",
					},
					{
						student_action_id: "sa_no_ts",
						action: "completed",
						created_at: "", // missing/empty ts -> skipped
					},
					{
						student_action_id: "sa_null_ts",
						action: "completed",
						created_at: null, // null ts -> skipped
					},
				],
			},
		];

		const payload = buildGraph(outputs, USER_NODE_ID).payload;

		const eventNode = payload.nodes.find(
			(n) => n.id === "StudentActionEvent:sa_full",
		);
		expect(eventNode).toEqual({
			id: "StudentActionEvent:sa_full",
			type: "StudentActionEvent",
			properties: {
				student_action_id: "sa_full",
				action: "completed",
				course_slug: "algebra",
				chapter_slug: "equations",
				content_slug: "linear-eq",
				content_type: "lesson",
				answer_was_correct: true,
				created_at: "2026-05-01T00:00:00Z",
				problem_name: "p1",
				learning_experience: "interactive",
				tries_made: 1,
			},
		});

		expect(payload.edges).toContainEqual({
			id: `ATTEMPTED:${USER_NODE_ID}:StudentActionEvent:sa_full`,
			type: "ATTEMPTED",
			source: USER_NODE_ID,
			target: "StudentActionEvent:sa_full",
		});

		expect(payload.warnings).toEqual(
			expect.arrayContaining([
				expect.stringContaining("missing student_action_id"),
				expect.stringContaining("missing created_at"),
			]),
		);

		expect(
			payload.nodes.filter((n) => n.type === "StudentActionEvent"),
		).toHaveLength(1);
	});
});
