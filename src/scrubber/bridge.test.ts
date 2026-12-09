// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
	buildBridge,
	FILES,
	STARTED_TS_TOLERANCE_MS,
	toLessonProblemName,
} from "./bridge";
import type { FilteredOutput } from "./types";
import { parseTimestamp } from "./values";

type Row = Record<string, unknown>;

const makeOutput = (filename: string, data: Row[]): FilteredOutput => ({
	filename,
	data,
});

let eventSeq = 0;
function makeAnsweredEvent(
	problem_name: string | null,
	course_slug: string,
	chapter_slug: string,
	content_slug: string | null = "some-lesson",
): Row {
	eventSeq++;
	return {
		student_action_id: `evt-${eventSeq}`,
		action: "answered_solvable",
		course_slug,
		chapter_slug,
		content_slug,
		problem_name,
		created_at: "2026-05-01T10:00:00Z",
	};
}

const makeLesson = (lesson_info_id: number, assetIds: string[]): Row => ({
	lesson_info_id,
	progress_data: { problems: assetIds.map((asset_id) => ({ asset_id })) },
});

const practice = (practice_set_id: number, names: (string | null)[]): Row => ({
	practice_set_id,
	progress_data: {
		problems: names.map((problem_name, i) =>
			problem_name === null
				? { problem_num: i + 1, state: "correct" }
				: { problem_name, state: "correct" },
		),
	},
});

describe("problem-name bridge", () => {
	it("maps a lesson through asset_id minus _Solvable and a practice set through problem_name", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [
				makeLesson(37249, ["period-of-sine_Solvable"]),
			]),
			makeOutput(FILES.practiceSets, [practice(8801, ["logic-grid-3x3"])]),
			makeOutput(FILES.events, [
				makeAnsweredEvent(
					"period-of-sine",
					"trigonometry",
					"periodic-functions",
					"period-and-amplitude",
				),
				makeAnsweredEvent(
					"logic-grid-3x3",
					"puzzles",
					"none",
					"logic-grids-practice",
				),
			]),
		]);

		expect(bridge.lessons.get(37249)).toEqual({
			course_slug: "trigonometry",
			chapter_slug: "periodic-functions",
			content_slug: "period-and-amplitude",
		});
		expect(bridge.practiceSets.get(8801)).toEqual({
			course_slug: "puzzles",
			chapter_slug: "none",
			content_slug: "logic-grids-practice",
		});
		expect(bridge.unbridgedAnsweredEvents).toBe(0);
		expect(bridge.warnings).toEqual([]);
	});

	it("does not depend on the order files arrive in", () => {
		const outputs = [
			makeOutput(FILES.events, [makeAnsweredEvent("p1", "c", "ch")]),
			makeOutput(FILES.lessons, [makeLesson(1, ["p1_Solvable"])]),
		];
		expect(buildBridge(outputs).lessons).toEqual(
			buildBridge([...outputs].reverse()).lessons,
		);
		expect(buildBridge(outputs).lessons.get(1)?.chapter_slug).toBe("ch");
	});

	it("only uses answered_solvable events", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [makeLesson(1, ["p1_Solvable"])]),
			makeOutput(FILES.events, [
				{ ...makeAnsweredEvent("p1", "c", "ch"), action: "started_lesson" },
			]),
		]);
		expect(bridge.lessons.has(1)).toBe(false);
	});

	it("picks the content slug most events agree on, alphabetically on a tie", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [
				makeLesson(1, ["a_Solvable", "b_Solvable", "c_Solvable"]),
			]),
			makeOutput(FILES.practiceSets, [practice(2, ["d", "e"])]),
			makeOutput(FILES.events, [
				makeAnsweredEvent("a", "c", "ch", "zeta"),
				makeAnsweredEvent("b", "c", "ch", "zeta"),
				makeAnsweredEvent("c", "c", "ch", "alpha"),
				makeAnsweredEvent("d", "c", "ch", "beta"),
				makeAnsweredEvent("e", "c", "ch", "alpha"),
			]),
		]);
		expect(bridge.lessons.get(1)?.content_slug).toBe("zeta");
		expect(bridge.practiceSets.get(2)?.content_slug).toBe("alpha");
	});

	it("omits content_slug when no matched event has one", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [makeLesson(1, ["a_Solvable"])]),
			makeOutput(FILES.events, [makeAnsweredEvent("a", "c", "ch", null)]),
		]);
		expect(bridge.lessons.get(1)).toEqual({
			course_slug: "c",
			chapter_slug: "ch",
		});
	});

	it("resolves a conflict to the chapter with most events and names the candidates", () => {
		const bridge = buildBridge([
			makeOutput(FILES.practiceSets, [practice(8801, ["p1", "p2"])]),
			makeOutput(FILES.events, [
				makeAnsweredEvent("p1", "trig", "chapter-2"),
				makeAnsweredEvent("p1", "trig", "chapter-2"),
				makeAnsweredEvent("p2", "trig", "chapter-1"),
			]),
		]);
		expect(bridge.practiceSets.get(8801)?.chapter_slug).toBe("chapter-2");
		expect(bridge.warnings).toEqual([
			"PracticeSet 8801 matches more than one chapter: trig/chapter-2 (2 events), trig/chapter-1 (1 event); using trig/chapter-2",
		]);
	});

	it("breaks a tie alphabetically by course and chapter slug", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [
				makeLesson(5, ["p1_Solvable", "p2_Solvable"]),
			]),
			makeOutput(FILES.events, [
				makeAnsweredEvent("p1", "zoo", "a"),
				makeAnsweredEvent("p2", "alg", "z"),
			]),
		]);
		expect(bridge.lessons.get(5)).toMatchObject({
			course_slug: "alg",
			chapter_slug: "z",
		});
		expect(bridge.warnings).toEqual([
			"Lesson 5 matches more than one chapter: alg/z (1 event), zoo/a (1 event); using alg/z",
		]);
	});

	it("leaves lessons and practice sets without matching events unresolved", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [
				makeLesson(1, []),
				makeLesson(2, ["unseen_Solvable"]),
				{ lesson_info_id: 3 },
			]),
			makeOutput(FILES.practiceSets, [practice(4, ["unseen-too"])]),
			makeOutput(FILES.events, [makeAnsweredEvent("other", "c", "ch")]),
		]);
		expect(bridge.lessons.size).toBe(0);
		expect(bridge.practiceSets.size).toBe(0);
		expect(bridge.warnings).toEqual([]);
	});

	it("skips nested practice problems that have no problem_name", () => {
		const bridge = buildBridge([
			makeOutput(FILES.practiceSets, [practice(4, [null, "named"])]),
			makeOutput(FILES.events, [makeAnsweredEvent("named", "c", "ch")]),
		]);
		expect(bridge.practiceSets.get(4)?.chapter_slug).toBe("ch");
	});

	it("ignores events without a course or chapter slug", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [makeLesson(1, ["p_Solvable"])]),
			makeOutput(FILES.events, [
				{ ...makeAnsweredEvent("p", "c", "ch"), chapter_slug: null },
				{ ...makeAnsweredEvent("p", "c", "ch"), course_slug: "" },
			]),
		]);
		expect(bridge.lessons.has(1)).toBe(false);
	});

	it("counts answered events that match no lesson or practice set, nameless ones included", () => {
		const bridge = buildBridge([
			makeOutput(FILES.lessons, [makeLesson(1, ["known_Solvable"])]),
			makeOutput(FILES.events, [
				makeAnsweredEvent("known", "c", "ch"),
				makeAnsweredEvent("unknown", "c", "ch"),
				makeAnsweredEvent("unknown", "c", "ch"),
				makeAnsweredEvent(null, "c", "ch"),
				{
					...makeAnsweredEvent("unknown", "c", "ch"),
					action: "started_lesson",
				},
			]),
		]);
		expect(bridge.unbridgedAnsweredEvents).toBe(3);
	});

	it("strips only a trailing _Solvable from lesson asset ids", () => {
		expect(toLessonProblemName("Lesson_Problem1_Solvable")).toBe(
			"Lesson_Problem1",
		);
		expect(toLessonProblemName("Solvable_intro")).toBe("Solvable_intro");
		expect(toLessonProblemName("_Solvable")).toBeNull();
	});
});

const course = (
	course_info_id: number,
	started_ts: string | null = null,
): Row => ({
	course_info_id,
	course_version_id: 1,
	started_ts,
});

const startedCourse = (
	course_slug: string,
	created_at: string,
	course_name?: string,
): Row => ({
	student_action_id: `start-${course_slug}-${created_at}`,
	action: "started_course",
	course_slug,
	created_at,
	...(course_name ? { course_name } : {}),
});

const makeVersionUpgrade = (course_id: number, course_slug: string): Row => ({
	student_action_id: `upgrade-${course_id}-${course_slug}`,
	action: "course_version_upgrade",
	course_id,
	course_slug,
	created_at: "2026-05-01T00:00:00Z",
});

describe("course bridge", () => {
	it("resolves a course from the recommendation file", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(2928)]),
			makeOutput(FILES.recommendations[0], [
				{
					course_info_id: 2928,
					course_slug: "trigonometric-functions",
					course_name: "Trigonometry",
				},
			]),
		]);
		expect(bridge.courses.get(2928)).toEqual({
			slug: "trigonometric-functions",
			name: "Trigonometry",
			slug_source: "recommendation",
		});
		expect(bridge.courseIdBySlug.get("trigonometric-functions")).toBe(2928);
	});

	it("reads the fallback recommendation file as well", () => {
		const bridge = buildBridge([
			makeOutput(FILES.recommendations[1], [
				{ course_info_id: 7, course_slug: "logic" },
			]),
		]);
		expect(bridge.courses.get(7)).toEqual({
			slug: "logic",
			slug_source: "recommendation",
		});
	});

	it("accepts course ids that the export quotes as strings", () => {
		const bridge = buildBridge([
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: "7", course_slug: "logic" },
			]),
		]);
		expect(bridge.courses.get(7)?.slug).toBe("logic");
	});

	it("resolves a course from course_version_upgrade events", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(2433)]),
			makeOutput(FILES.events, [makeVersionUpgrade(2433, "algebra-i")]),
		]);
		expect(bridge.courses.get(2433)).toEqual({
			slug: "algebra-i",
			slug_source: "version_upgrade",
		});
	});

	it("resolves a course from a started_course event within the tolerance", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [
				course(1193, "2026-05-02T08:00:00.000+00:00"),
			]),
			makeOutput(FILES.events, [
				startedCourse(
					"foundation-puzzles-long-set",
					"2026-05-02T08:00:01.900",
					"Math Puzzles",
				),
			]),
		]);
		expect(bridge.courses.get(1193)).toEqual({
			slug: "foundation-puzzles-long-set",
			name: "Math Puzzles",
			slug_source: "started_ts_match",
		});
	});

	it("rejects a started_course event outside the tolerance", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(1, "2026-05-02T08:00:00Z")]),
			makeOutput(FILES.events, [
				startedCourse(
					"late",
					new Date(
						Date.parse("2026-05-02T08:00:00Z") + STARTED_TS_TOLERANCE_MS + 1,
					).toISOString(),
				),
			]),
		]);
		expect(bridge.courses.has(1)).toBe(false);
	});

	it("rejects a started_ts match when two unclaimed slugs start in the window", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(1, "2026-05-02T08:00:00Z")]),
			makeOutput(FILES.events, [
				startedCourse("a", "2026-05-02T08:00:00.500Z"),
				startedCourse("b", "2026-05-02T07:59:59.500Z"),
			]),
		]);
		expect(bridge.courses.has(1)).toBe(false);
	});

	it("ignores slugs already claimed by another course when matching started_ts", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [
				course(1, "2026-05-02T08:00:00Z"),
				course(2, "2026-05-02T08:00:00Z"),
			]),
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: 2, course_slug: "claimed" },
			]),
			makeOutput(FILES.events, [
				startedCourse("claimed", "2026-05-02T08:00:00Z"),
				startedCourse("free", "2026-05-02T08:00:01Z"),
			]),
		]);
		expect(bridge.courses.get(1)).toEqual({
			slug: "free",
			slug_source: "started_ts_match",
		});
		expect(bridge.courses.get(2)?.slug).toBe("claimed");
	});

	it("leaves a course unresolved when its only started_ts candidate is claimed", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(1, "2026-05-02T08:00:00Z")]),
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: 2, course_slug: "claimed" },
			]),
			makeOutput(FILES.events, [
				startedCourse("claimed", "2026-05-02T08:00:00Z"),
			]),
		]);
		expect(bridge.courses.has(1)).toBe(false);
	});

	it("gives a started_ts slug to neither course when two courses match it", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [
				course(1, "2026-05-02T08:00:00Z"),
				course(2, "2026-05-02T08:00:01Z"),
			]),
			makeOutput(FILES.events, [
				startedCourse("shared", "2026-05-02T08:00:00.500Z"),
			]),
		]);
		expect(bridge.courses.size).toBe(0);
	});

	it("never lets a later source overwrite an earlier one, and warns", () => {
		const bridge = buildBridge([
			makeOutput(FILES.courses, [course(10, "2026-05-02T08:00:00Z")]),
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: 10, course_slug: "from-rec" },
			]),
			makeOutput(FILES.events, [
				makeVersionUpgrade(10, "from-upgrade"),
				makeVersionUpgrade(10, "from-upgrade"),
				makeVersionUpgrade(10, "from-rec"),
				startedCourse("from-start", "2026-05-02T08:00:00Z"),
			]),
		]);
		expect(bridge.courses.get(10)).toEqual({
			slug: "from-rec",
			slug_source: "recommendation",
		});
		expect(bridge.warnings).toEqual([
			'Course 10 matches more than one slug: keeping "from-rec" (recommendation), ignoring "from-upgrade" (version_upgrade)',
		]);
	});

	it("keeps the first course id for a slug, and warns", () => {
		const bridge = buildBridge([
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: 1, course_slug: "dup" },
			]),
			makeOutput(FILES.events, [makeVersionUpgrade(2, "dup")]),
		]);
		expect(bridge.courseIdBySlug.get("dup")).toBe(1);
		expect(bridge.courses.has(2)).toBe(false);
		expect(bridge.warnings).toEqual([
			'Course slug "dup" matches more than one course: keeping 1 (recommendation), ignoring 2 (version_upgrade)',
		]);
	});

	it("takes the name from the first event course_name, else from the recommendation", () => {
		const bridge = buildBridge([
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: 1, course_slug: "a", course_name: "Rec A" },
				{ course_info_id: 2, course_slug: "b", course_name: "Rec B" },
			]),
			makeOutput(FILES.events, [
				{ ...makeAnsweredEvent("x", "a", "ch"), course_name: null },
				{ ...makeAnsweredEvent("x", "a", "ch"), course_name: "Event A" },
				{ ...makeAnsweredEvent("x", "a", "ch"), course_name: "Later A" },
			]),
		]);
		expect(bridge.courses.get(1)?.name).toBe("Event A");
		expect(bridge.courses.get(2)?.name).toBe("Rec B");
	});

	it("skips rows without an id or slug", () => {
		const bridge = buildBridge([
			makeOutput(FILES.recommendations[0], [
				{ course_info_id: null, course_slug: "a" },
				{ course_info_id: 1, course_slug: "  " },
				{ course_info_id: 1.5, course_slug: "b" },
			]),
			makeOutput(FILES.events, [
				{ action: "course_version_upgrade", course_slug: "c" },
			]),
		]);
		expect(bridge.courses.size).toBe(0);
	});
});

describe("parseTimestamp", () => {
	it("reads ISO timestamps with and without a zone (no zone = UTC)", () => {
		const utc = Date.parse("2026-05-04T09:05:00.123Z");
		expect(parseTimestamp("2026-05-04T09:05:00.123456")).toBe(utc);
		expect(parseTimestamp("2026-05-04T09:05:00.123456Z")).toBe(utc);
		expect(parseTimestamp("2026-05-04T11:05:00.123456+02:00")).toBe(utc);
		expect(parseTimestamp("2026-05-04 09:05:00.123456")).toBe(utc);
	});

	it("returns null for anything that is not a timestamp", () => {
		expect(parseTimestamp(null)).toBeNull();
		expect(parseTimestamp("")).toBeNull();
		expect(parseTimestamp("yesterday")).toBeNull();
		expect(parseTimestamp(1785504198096)).toBeNull();
	});
});
