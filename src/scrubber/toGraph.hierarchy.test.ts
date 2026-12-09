// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import graphPayloadSchema from "../../schemas/graph-payload-schema.json" with {
	type: "json",
};
import { FILES } from "./bridge";
import type { GraphPayload } from "./graphTypes";
import { buildGraph, toChapterTitle } from "./toGraph";
import type { FilteredOutput } from "./types";

const USER = "User:test-token";

type Row = Record<string, unknown>;

const makeAnsweredEvent = (
	id: string,
	problem_name: string,
	course_slug: string,
	chapter_slug: string,
	extra: Row = {},
): Row => ({
	student_action_id: id,
	action: "answered_solvable",
	course_slug,
	chapter_slug,
	content_slug: `${chapter_slug}-content`,
	content_type: "lesson",
	answer_was_correct: true,
	created_at: "2026-05-03T09:02:00Z",
	problem_name,
	learning_experience: null,
	tries_made: null,
	...extra,
});

/**
 * One export covering every case: a course resolved per source, an
 * unresolved course, bridged and unbridged lessons/practice sets, a `none`
 * chapter, `chapter-1` in two courses, a conflict and an unbridged event.
 */
function exportOutputs(): FilteredOutput[] {
	return [
		{
			filename: FILES.courses,
			data: [
				{
					course_info_id: 2928,
					course_version_id: 41,
					percent_complete: 12,
					started_ts: "2026-05-03T08:59:00Z",
				},
				{
					course_info_id: 2433,
					course_version_id: 2,
					percent_complete: 100,
					started_ts: "2026-04-01T08:00:00Z",
				},
				{
					course_info_id: 1193,
					course_version_id: 7,
					percent_complete: 1,
					started_ts: "2026-05-02T08:00:00Z",
				},
				{
					course_info_id: 113,
					course_version_id: 3,
					percent_complete: 1,
					started_ts: "2026-05-06T11:59:00Z",
				},
			],
		},
		{
			filename: FILES.recommendations[0],
			data: [
				{
					course_info_id: 2928,
					course_slug: "trigonometric-functions",
					course_name: "Trigonometry",
				},
				// recommended but not enrolled: no Course node, so no PART_OF to it
				{
					course_info_id: 5000,
					course_slug: "not-enrolled",
					course_name: "Not Enrolled",
				},
			],
		},
		{
			filename: FILES.lessons,
			data: [
				{
					lesson_info_id: 37249,
					lesson_version_id: 12,
					progress_data: {
						problems: [
							{ asset_id: "period-of-sine_Solvable", state: "correct" },
						],
					},
				},
				{
					lesson_info_id: 37250,
					lesson_version_id: 4,
					progress_data: { problems: [] },
				},
			],
		},
		{
			filename: FILES.practiceSets,
			data: [
				{
					practice_set_id: 8801,
					progress_data: {
						problems: [{ problem_name: "logic-grid-3x3" }, { problem_num: 2 }],
					},
				},
				{
					practice_set_id: 8803,
					progress_data: {
						problems: [
							{ problem_name: "algebra-a" },
							{ problem_name: "algebra-b" },
						],
					},
				},
				{
					practice_set_id: 8802,
					progress_data: { problems: [{ problem_name: "never-answered" }] },
				},
			],
		},
		{
			filename: FILES.events,
			data: [
				{
					student_action_id: "evt-start",
					action: "started_course",
					course_slug: "foundation-puzzles-long-set",
					chapter_slug: null,
					created_at: "2026-05-02T08:00:00.120Z",
					course_id: null,
					course_name: "Math Puzzles",
				},
				{
					student_action_id: "evt-upgrade",
					action: "course_version_upgrade",
					course_id: 2433,
					course_slug: "algebra-fundamentals",
					course_name: "Algebra",
					created_at: "2026-04-02T00:00:00Z",
				},
				makeAnsweredEvent(
					"evt-1",
					"period-of-sine",
					"trigonometric-functions",
					"periodic-functions",
				),
				makeAnsweredEvent(
					"evt-2",
					"unit-circle",
					"trigonometric-functions",
					"chapter-1",
				),
				makeAnsweredEvent(
					"evt-3",
					"logic-grid-3x3",
					"foundation-puzzles-long-set",
					"none",
				),
				makeAnsweredEvent(
					"evt-4",
					"algebra-a",
					"algebra-fundamentals",
					"chapter-1",
				),
				makeAnsweredEvent(
					"evt-5",
					"algebra-a",
					"algebra-fundamentals",
					"chapter-1",
				),
				makeAnsweredEvent(
					"evt-6",
					"algebra-b",
					"algebra-fundamentals",
					"chapter-2",
				),
				makeAnsweredEvent("evt-7", "qubit", "quantum-computing", "qubits"),
			],
		},
	];
}

const indexById = (payload: GraphPayload) =>
	new Map(payload.nodes.map((n) => [n.id, n]));
const findPartOfEdge = (payload: GraphPayload, id: string) =>
	payload.edges
		.filter((e) => e.type === "PART_OF" && e.source === id)
		.map((e) => e.target);

describe("buildGraph: Course → Chapter → Lesson/PracticeSet", () => {
	const { payload, unresolved } = buildGraph(exportOutputs(), USER);
	const nodes = indexById(payload);

	it("adds slug, name and slug_source to resolved courses only", () => {
		expect(nodes.get("Course:2928")?.properties).toEqual({
			course_info_id: 2928,
			course_version_id: 41,
			slug: "trigonometric-functions",
			name: "Trigonometry",
			slug_source: "recommendation",
		});
		expect(nodes.get("Course:2433")?.properties).toMatchObject({
			slug: "algebra-fundamentals",
			name: "Algebra",
			slug_source: "version_upgrade",
		});
		expect(nodes.get("Course:1193")?.properties).toMatchObject({
			slug: "foundation-puzzles-long-set",
			name: "Math Puzzles",
			slug_source: "started_ts_match",
		});
		expect(nodes.get("Course:113")?.properties).toEqual({
			course_info_id: 113,
			course_version_id: 3,
		});
		expect(nodes.has("Course:5000")).toBe(false);
	});

	it("adds slugs and PART_OF → Chapter to bridged lessons and practice sets", () => {
		expect(nodes.get("Lesson:37249")?.properties).toEqual({
			lesson_info_id: 37249,
			lesson_version_id: 12,
			content_slug: "periodic-functions-content",
			course_slug: "trigonometric-functions",
			chapter_slug: "periodic-functions",
		});
		expect(findPartOfEdge(payload, "Lesson:37249")).toEqual([
			"Chapter:trigonometric-functions/periodic-functions",
		]);
		expect(findPartOfEdge(payload, "PracticeSet:8801")).toEqual([
			"Chapter:foundation-puzzles-long-set/none",
		]);
		// conflict: two events in chapter-1 beat one in chapter-2
		expect(findPartOfEdge(payload, "PracticeSet:8803")).toEqual([
			"Chapter:algebra-fundamentals/chapter-1",
		]);
	});

	it("leaves unbridged lessons and practice sets without slugs or PART_OF", () => {
		expect(nodes.get("Lesson:37250")?.properties).toEqual({
			lesson_info_id: 37250,
			lesson_version_id: 4,
		});
		expect(nodes.get("PracticeSet:8802")?.properties).toEqual({
			practice_set_id: 8802,
		});
		expect(findPartOfEdge(payload, "Lesson:37250")).toEqual([]);
		expect(findPartOfEdge(payload, "PracticeSet:8802")).toEqual([]);
	});

	it("emits a Chapter for every distinct (course_slug, chapter_slug) in the events", () => {
		const chapters = payload.nodes
			.filter((n) => n.type === "Chapter")
			.map((n) => n.id);
		expect(chapters.sort()).toEqual([
			"Chapter:algebra-fundamentals/chapter-1",
			"Chapter:algebra-fundamentals/chapter-2",
			"Chapter:foundation-puzzles-long-set/none",
			"Chapter:quantum-computing/qubits",
			"Chapter:trigonometric-functions/chapter-1",
			"Chapter:trigonometric-functions/periodic-functions",
		]);
		expect(
			nodes.get("Chapter:foundation-puzzles-long-set/none")?.properties,
		).toEqual({
			course_slug: "foundation-puzzles-long-set",
			chapter_slug: "none",
			title: "General",
			is_default_chapter: true,
		});
	});

	it("links a Chapter to its Course only when the course is resolved and enrolled", () => {
		expect(
			findPartOfEdge(payload, "Chapter:trigonometric-functions/chapter-1"),
		).toEqual(["Course:2928"]);
		expect(
			findPartOfEdge(payload, "Chapter:algebra-fundamentals/chapter-2"),
		).toEqual(["Course:2433"]);
		expect(
			findPartOfEdge(payload, "Chapter:foundation-puzzles-long-set/none"),
		).toEqual(["Course:1193"]);
		expect(findPartOfEdge(payload, "Chapter:quantum-computing/qubits")).toEqual(
			[],
		);
	});

	it("adds course_id and course_name to events only when the row has them", () => {
		expect(nodes.get("StudentActionEvent:evt-start")?.properties).toMatchObject(
			{
				course_name: "Math Puzzles",
			},
		);
		expect(
			nodes.get("StudentActionEvent:evt-start")?.properties,
		).not.toHaveProperty("course_id");
		expect(
			nodes.get("StudentActionEvent:evt-1")?.properties,
		).not.toHaveProperty("course_name");
	});

	it("never emits course_version_upgrade rows as nodes", () => {
		expect(nodes.has("StudentActionEvent:evt-upgrade")).toBe(false);
		expect(
			payload.nodes.filter(
				(n) => n.properties.action === "course_version_upgrade",
			),
		).toEqual([]);
	});

	it("treats recommendation files as bridge input without a mapping warning", () => {
		expect(
			payload.warnings?.some((w) => w.startsWith("No graph mapping")),
		).toBe(false);
	});

	it("reports conflicts and aggregate counts only", () => {
		expect(payload.warnings).toEqual([
			"PracticeSet 8803 matches more than one chapter: algebra-fundamentals/chapter-1 (2 events), algebra-fundamentals/chapter-2 (1 event); using algebra-fundamentals/chapter-1",
			"1 course could not be matched to a slug",
			"1 lesson could not be matched to a chapter",
			"1 practice set could not be matched to a chapter",
			"2 answered events could not be matched to a lesson or practice set",
		]);
		expect(unresolved).toEqual({
			courses: 1,
			lessons: 1,
			practiceSets: 1,
			answeredEvents: 2,
			conflicts: 1,
		});
	});

	it("validates against graph-payload-schema.json and only references existing nodes", () => {
		const ajv = new Ajv({ allErrors: true });
		ajv.addFormat(
			"date-time",
			(value: string) => !Number.isNaN(Date.parse(value)),
		);
		const validate = ajv.compile(graphPayloadSchema);
		expect(validate(payload), ajv.errorsText(validate.errors)).toBe(true);
		for (const edge of payload.edges) {
			expect(edge.id).toBe(`${edge.type}:${edge.source}:${edge.target}`);
			expect(nodes.has(edge.source), edge.id).toBe(true);
			expect(nodes.has(edge.target), edge.id).toBe(true);
		}
	});

	it("never emits nested progress data", () => {
		const keys = new Set(
			payload.nodes.flatMap((n) => Object.keys(n.properties)),
		);
		for (const key of [
			"progress_data",
			"problems",
			"asset_id",
			"state",
			"viewed_solution",
		]) {
			expect(keys.has(key), key).toBe(false);
		}
	});
});

describe("buildGraph idempotency", () => {
	const strip = (payload: GraphPayload) => ({ ...payload, generated_at: "" });
	const sortPayload = (payload: GraphPayload) => ({
		nodes: [...payload.nodes].sort((a, b) => a.id.localeCompare(b.id)),
		edges: [...payload.edges].sort((a, b) => a.id.localeCompare(b.id)),
		warnings: payload.warnings,
	});

	it("produces identical nodes, edges and ids for the same export twice", () => {
		const first = buildGraph(exportOutputs(), USER).payload;
		const second = buildGraph(exportOutputs(), USER).payload;
		expect(strip(second)).toEqual(strip(first));
	});

	it("produces the same graph whatever order the files arrive in", () => {
		const inOrder = buildGraph(exportOutputs(), USER).payload;
		const reversed = buildGraph([...exportOutputs()].reverse(), USER).payload;
		expect(sortPayload(reversed).nodes).toEqual(sortPayload(inOrder).nodes);
		expect(sortPayload(reversed).edges).toEqual(sortPayload(inOrder).edges);
		expect(new Set(reversed.warnings)).toEqual(new Set(inOrder.warnings));
	});
});

describe("toChapterTitle", () => {
	const cases = JSON.parse(
		fs.readFileSync(
			path.resolve(__dirname, "../../fixtures/contracts/chapter-titles.json"),
			"utf-8",
		),
	) as { slug: string; title: string; is_default_chapter: boolean }[];

	it.each(cases)("$slug → $title", ({ slug, title, is_default_chapter }) => {
		expect(toChapterTitle(slug)).toEqual({ title, is_default_chapter });
	});
});
