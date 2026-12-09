// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import type {
	GraphEdge,
	GraphNode,
	GraphPayload,
} from "../../scrubber/graphTypes";
import { buildLearnerIndex, compareByTime, toProblemKey } from "./learnerIndex";
import { getCourseCompletions } from "./queries";

const USER = "User:tok";

function buildIndex(nodes: GraphNode[], edges: GraphEdge[] = []) {
	const payload: GraphPayload = {
		schema_version: "2.0.0",
		generated_at: "2026-01-01T00:00:00Z",
		nodes: [{ id: USER, type: "User", properties: {} }, ...nodes],
		edges,
	};
	return buildLearnerIndex(payload);
}

const makeCourse = (
	id: number,
	properties: GraphNode["properties"] = {},
): GraphNode => ({
	id: `Course:${id}`,
	type: "Course",
	properties: { course_info_id: id, ...properties },
});

const makeEdge = (
	type: GraphEdge["type"],
	target: string,
	properties = {},
): GraphEdge => ({
	id: `${type}:${target}`,
	type,
	source: USER,
	target,
	properties,
});

const makeEvent = (
	id: string,
	properties: GraphNode["properties"],
): GraphNode => ({
	id: `StudentActionEvent:${id}`,
	type: "StudentActionEvent",
	properties: {
		action: "answered_solvable",
		created_at: "2026-01-01T00:00:00Z",
		...properties,
	},
});

const ms = (iso: string) => Date.parse(iso);

describe("buildLearnerIndex", () => {
	it("keeps empty text unresolved and creates courses that only edges refer to", () => {
		const { courses } = buildIndex(
			[makeCourse(1, { name: "", slug: "" })],
			[makeEdge("ENROLLED_IN", "Course:2")],
		);
		expect(courses.get(1)).toEqual({ courseInfoId: 1, name: null, slug: null });
		expect(courses.get(2)).toEqual({ courseInfoId: 2, name: null, slug: null });
	});

	it("titles each chapter and links it to the course with its slug", () => {
		const { chapters, events } = buildIndex([
			makeCourse(1, { slug: "algebra" }),
			makeEvent("a", { course_slug: "algebra", chapter_slug: "linear-maps-3" }),
			makeEvent("b", { course_slug: "logic", chapter_slug: "none" }),
		]);
		expect(chapters.get("algebra/linear-maps-3")).toMatchObject({
			title: "Linear Maps",
			isDefaultChapter: false,
			course: { courseInfoId: 1 },
		});
		expect(chapters.get("logic/none")).toMatchObject({
			title: "General",
			isDefaultChapter: true,
			course: null,
		});
		expect(events[0].chapter).toBe(chapters.get("algebra/linear-maps-3"));
	});

	it("links an event to no chapter when its course or chapter slug is missing", () => {
		const { events, chapters } = buildIndex([
			makeEvent("a", { course_slug: "algebra", chapter_slug: null }),
			makeEvent("b", { course_slug: "", chapter_slug: "x" }),
		]);
		expect(events.map((e) => e.chapter)).toEqual([null, null]);
		expect(chapters.size).toBe(0);
	});

	it("skips events without a readable time or action", () => {
		const { events } = buildIndex([
			makeEvent("a", { created_at: "not a time" }),
			makeEvent("b", { action: "" }),
			makeEvent("c", { created_at: "2026-05-01 09:00:00" }),
		]);
		expect(events.map((e) => e.createdAt)).toEqual([
			ms("2026-05-01T09:00:00Z"),
		]);
	});

	it("marks only the earliest answer to each problem as its first try", () => {
		const answer = (id: string, at: string, problem: string | null) =>
			makeEvent(id, {
				student_action_id: id,
				created_at: at,
				course_slug: "algebra",
				content_slug: "lesson-1",
				problem_name: problem,
			});
		const { events } = buildIndex([
			// Out of time order in the payload: the 09:00 answer is the first try.
			answer("retry", "2026-05-01T09:05:00Z", "p1"),
			answer("first", "2026-05-01T09:00:00Z", "p1"),
			answer("again", "2026-05-02T09:00:00Z", "p1"),
			answer("other", "2026-05-01T09:01:00Z", "p2"),
			// An answer that names no problem is its own first try, each time.
			answer("unnamed-1", "2026-05-01T09:02:00Z", null),
			answer("unnamed-2", "2026-05-01T09:03:00Z", ""),
			// Not an answer: never a try.
			makeEvent("opened", {
				action: "started_lesson",
				course_slug: "algebra",
				content_slug: "lesson-1",
				problem_name: "p3",
			}),
		]);
		const firstTries = events
			.filter((e) => e.isFirstTry)
			.map((e) => e.properties.student_action_id);
		expect(firstTries).toEqual(["first", "other", "unnamed-1", "unnamed-2"]);
	});

	it("breaks a tie between answers at the same moment by their id", () => {
		const at = "2026-05-01T09:00:00Z";
		const answer = (id: string) =>
			makeEvent(id, {
				student_action_id: id,
				created_at: at,
				course_slug: "algebra",
				content_slug: "lesson-1",
				problem_name: "p1",
			});
		const { events } = buildIndex([answer("b"), answer("a"), answer("c")]);
		expect(events.map((e) => e.isFirstTry)).toEqual([false, true, false]);
		const [b, a] = events;
		expect(compareByTime(a, b)).toBeLessThan(0);
		expect(compareByTime(b, a)).toBeGreaterThan(0);
		expect(compareByTime(a, a)).toBe(0);
	});

	it("tells problems apart by course, content and name", () => {
		const answer = (id: string, properties: GraphNode["properties"]) =>
			makeEvent(id, {
				course_slug: "algebra",
				content_slug: "lesson-1",
				problem_name: "p1",
				...properties,
			});
		const { events } = buildIndex([
			answer("a", {}),
			answer("b", { created_at: "2026-01-02T00:00:00Z" }),
			answer("c", { course_slug: "logic" }),
			answer("d", { content_slug: "lesson-2" }),
			answer("e", { problem_name: "p2" }),
			answer("f", { content_slug: null }),
			answer("g", { problem_name: null }),
		]);
		const keys = events.map(toProblemKey);
		expect(keys[0]).toBe('["algebra","lesson-1","p1"]');
		expect(keys[1]).toBe(keys[0]);
		expect(keys[5]).toBe('["algebra",null,"p1"]');
		expect(keys[6]).toBeNull();
		expect(new Set(keys).size).toBe(6);
		// Only "b" is a retry.
		expect(events.map((e) => e.isFirstTry)).toEqual([
			true,
			false,
			true,
			true,
			true,
			true,
			true,
		]);
	});

	it("places attempted content in its chapter and keeps its problem counts", () => {
		const index = buildIndex(
			[],
			[
				{
					id: "PART_OF:Lesson:1",
					type: "PART_OF",
					source: "Lesson:1",
					target: "Chapter:algebra/basics",
				},
				makeEdge("ATTEMPTED", "Lesson:1", {
					problems_recorded: 4,
					solutions_viewed: 1,
				}),
				makeEdge("COMPLETED", "Lesson:1"),
				makeEdge("PRACTICED", "PracticeSet:2", { problems_recorded: 0 }),
			],
		);
		const basics = index.chapters.get("algebra/basics");
		expect(index.attemptedChapters).toEqual([basics]);
		expect(index.problemProgress).toEqual([
			{ chapter: basics, problemsRecorded: 4, solutionsViewed: 1 },
		]);
		expect(index.enrollments).toEqual([]);
	});
});

describe("enrollments", () => {
	it("derive completedAt from the last activity at 100% and from COMPLETED edges", () => {
		const completions = getCourseCompletions(
			buildIndex(
				[makeCourse(1), makeCourse(2), makeCourse(3)],
				[
					makeEdge("ENROLLED_IN", "Course:1", {
						percent_complete: 100,
						last_active_ts: "2026-02-01T00:00:00Z",
					}),
					makeEdge("ENROLLED_IN", "Course:2", {
						percent_complete: 40,
						last_active_ts: "2026-03-01T00:00:00Z",
					}),
					makeEdge("COMPLETED", "Course:2", {
						last_active_ts: "2026-03-05T00:00:00Z",
					}),
					// A COMPLETED edge without a timestamp falls back to the enrollment's.
					makeEdge("ENROLLED_IN", "Course:3", {
						percent_complete: 10,
						last_active_ts: "2026-04-01T00:00:00Z",
					}),
					makeEdge("COMPLETED", "Course:3"),
				],
			),
		);
		expect(
			Object.fromEntries(
				completions.map((c) => [c.course.courseInfoId, c.completedAt]),
			),
		).toEqual({
			1: ms("2026-02-01T00:00:00Z"),
			2: ms("2026-03-05T00:00:00Z"),
			3: ms("2026-04-01T00:00:00Z"),
		});
	});

	it("keep the latest completion when several edges complete a course", () => {
		const [completion] = getCourseCompletions(
			buildIndex(
				[makeCourse(1)],
				[
					makeEdge("COMPLETED", "Course:1", {
						last_active_ts: "2026-03-05T00:00:00Z",
					}),
					makeEdge("COMPLETED", "Course:1", {
						last_active_ts: "2026-03-01T00:00:00Z",
					}),
				],
			),
		);
		expect(completion.completedAt).toBe(ms("2026-03-05T00:00:00Z"));
	});

	it("are ordered by latest activity, with no activity last", () => {
		const completions = getCourseCompletions(
			buildIndex(
				[makeCourse(1), makeCourse(2), makeCourse(3)],
				[
					makeEdge("ENROLLED_IN", "Course:1", {
						last_active_ts: "2026-01-01T00:00:00Z",
					}),
					makeEdge("ENROLLED_IN", "Course:3"),
					makeEdge("ENROLLED_IN", "Course:2", {
						last_active_ts: "2026-06-01T00:00:00Z",
					}),
				],
			),
		);
		expect(completions.map((c) => c.course.courseInfoId)).toEqual([2, 1, 3]);
	});
});
