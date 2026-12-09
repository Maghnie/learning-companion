// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import type {
	GraphEdge,
	GraphNode,
	GraphPayload,
} from "../../scrubber/graphTypes";
import {
	aggregateChapters,
	CONFIDENCE_HIGH_MIN,
	CONFIDENCE_LOW_MAX,
	getConfidenceLevel,
} from "./accuracy";
import { buildLearnerIndex, type Chapter, toChapterKey } from "./learnerIndex";
import {
	COMFORT_ZONE_ACCURACY_THRESHOLD,
	getComfortZone,
	getCourseAccuracies,
	getMasteryInsights,
} from "./queries";

const USER = "User:tok-alice";
const T0 = Date.parse("2026-07-01T10:00:00Z");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

/**
 * Alice's answered problems per chapter (count / correct, confidence):
 *
 * | chapter                  | answered | correct | confidence |
 * |--------------------------|----------|---------|------------|
 * | logic-puzzles/none       | 12       | 11      | HIGH       |
 * | trigonometry/waves       | 9        | 6       | MEDIUM     |
 * | logic-puzzles/deduction  | 8        | 6       | MEDIUM     |
 * | trigonometry/identities  | 5        | 1       | MEDIUM     |
 * | trigonometry/angles      | 4        | 3       | LOW        |
 * | trigonometry/graphs      | 0 (lesson attempt only)  | LOW |
 * | trigonometry/unit-circle | 0 (started_lesson only)  | LOW |
 *
 * `trigonometry` resolves to Course 101; `logic-puzzles` has no Course node.
 */
class History {
	nodes: GraphNode[] = [
		{ id: USER, type: "User", properties: {} },
		{
			id: "Course:101",
			type: "Course",
			properties: {
				course_info_id: 101,
				name: "Trigonometry",
				slug: "trigonometry",
			},
		},
		{ id: "Lesson:201", type: "Lesson", properties: { lesson_info_id: 201 } },
	];
	edges: GraphEdge[] = [
		{
			id: "PART_OF:Lesson:201",
			type: "PART_OF",
			source: "Lesson:201",
			target: "Chapter:trigonometry/graphs",
		},
		{
			id: "ATTEMPTED:Lesson:201",
			type: "ATTEMPTED",
			source: USER,
			target: "Lesson:201",
		},
	];
	private n = 0;

	constructor() {
		this.addAnswers("trigonometry/angles", 3, 1, 1);
		this.addAnswers("trigonometry/identities", 1, 4, 2);
		// One answer with no recorded result counts as answered, not correct.
		this.addAnswers("trigonometry/waves", 6, 2, 3, 1);
		this.addAnswers("logic-puzzles/none", 11, 1, 4);
		this.addAnswers("logic-puzzles/deduction", 6, 2, 5);
		// Non-answer events do not count, but they do mark a chapter as touched.
		this.addEvent("trigonometry/angles", "started_lesson", 6);
		this.addEvent("trigonometry/unit-circle", "started_lesson", 6);
	}

	addEvent(
		key: string,
		action: string,
		day: number,
		answer: boolean | null = null,
		problem?: string,
	): void {
		const [course_slug, chapter_slug] = key.split("/");
		this.n += 1;
		this.nodes.push({
			id: `StudentActionEvent:sae-${this.n}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `sae-${this.n}`,
				action,
				course_slug,
				chapter_slug,
				answer_was_correct: answer,
				created_at: new Date(T0 + day * DAY + this.n * MINUTE).toISOString(),
				...(problem && { content_slug: "lesson", problem_name: problem }),
			},
		});
	}

	addAnswers(
		key: string,
		correct: number,
		wrong: number,
		day: number,
		unknown = 0,
	): void {
		const results = [
			...Array(correct).fill(true),
			...Array(wrong).fill(false),
			...Array(unknown).fill(null),
		];
		for (const result of results)
			this.addEvent(key, "answered_solvable", day, result);
	}

	buildIndex() {
		const payload: GraphPayload = {
			schema_version: "2.0.0",
			generated_at: new Date(T0).toISOString(),
			nodes: this.nodes,
			edges: this.edges,
		};
		return buildLearnerIndex(payload);
	}
}

const toIds = (rows: { chapter: Chapter }[]) =>
	rows.map(
		(r) =>
			`Chapter:${toChapterKey(r.chapter.courseSlug, r.chapter.chapterSlug)}`,
	);

describe("getCourseAccuracies", () => {
	it("rolls up in order and keeps a course that does not resolve", () => {
		const rows = getCourseAccuracies(new History().buildIndex()).map((r) => ({
			courseSlug: r.courseSlug,
			course: r.course && {
				courseInfoId: r.course.courseInfoId,
				name: r.course.name,
				slug: r.course.slug,
			},
			accuracy: r.accuracy,
			interactionCount: r.interactionCount,
			confidenceLevel: r.confidenceLevel,
		}));
		expect(rows).toEqual([
			{
				courseSlug: "logic-puzzles",
				course: null,
				accuracy: 17 / 20,
				interactionCount: 20,
				confidenceLevel: "HIGH",
			},
			{
				courseSlug: "trigonometry",
				course: {
					courseInfoId: 101,
					name: "Trigonometry",
					slug: "trigonometry",
				},
				accuracy: 10 / 18,
				interactionCount: 18,
				confidenceLevel: "HIGH",
			},
		]);
	});

	it("equals the sum of its chapters", () => {
		const index = new History().buildIndex();
		const chapters = aggregateChapters(index);
		for (const course of getCourseAccuracies(index)) {
			const own = chapters.filter(
				(c) => c.chapter.courseSlug === course.courseSlug,
			);
			expect(course.interactionCount).toBe(
				own.reduce((n, c) => n + c.interactionCount, 0),
			);
			expect((course.accuracy ?? 0) * course.interactionCount).toBeCloseTo(
				own.reduce((n, c) => n + c.correctCount, 0),
			);
			const times = own.flatMap((c) => c.lastAttemptedAt ?? []);
			expect(course.lastAttemptedAt).toBe(Math.max(...times));
		}
	});

	it("leaves out a course without answered problems", () => {
		const history = new History();
		history.nodes.push({
			id: "Course:102",
			type: "Course",
			properties: { course_info_id: 102, slug: "algebra" },
		});
		history.addEvent("algebra/x", "started_lesson", 0);
		expect(
			getCourseAccuracies(history.buildIndex()).map((r) => r.courseSlug),
		).toEqual(["logic-puzzles", "trigonometry"]);
	});

	it("finds a course by slug when no PART_OF edge links the chapter", () => {
		const history = new History();
		history.nodes.push({
			id: "Course:103",
			type: "Course",
			properties: { course_info_id: 103, name: "Logic", slug: "logic-puzzles" },
		});
		expect(
			getCourseAccuracies(history.buildIndex())[0].course?.courseInfoId,
		).toBe(103);
	});

	it("filters by minInteractions", () => {
		expect(
			getCourseAccuracies(new History().buildIndex(), 19).map(
				(r) => r.courseSlug,
			),
		).toEqual(["logic-puzzles"]);
	});
});

describe("first-try accuracy", () => {
	/** `tries` are the answers to one problem, in order. */
	const addProblem = (
		history: History,
		key: string,
		problem: string,
		tries: boolean[],
		day = 7,
	) => {
		for (const result of tries)
			history.addEvent(key, "answered_solvable", day, result, problem);
	};

	it("counts a problem once, by its first answer, however often it is retried", () => {
		const history = new History();
		const chapter = "trigonometry/radians";
		addProblem(history, chapter, "right-away", [true]);
		addProblem(history, chapter, "solved-later", [false, false, true]);
		addProblem(history, chapter, "never-solved", [false, false]);
		addProblem(history, chapter, "right-then-wrong", [true, false]);
		const [radians] = aggregateChapters(history.buildIndex()).filter(
			(a) => a.chapter.chapterSlug === "radians",
		);
		// 4 problems, 2 right on the first try; the 4 retries change nothing.
		expect(radians).toMatchObject({ interactionCount: 4, correctCount: 2 });
	});

	it("does not lower a level's accuracy when the learner keeps trying", () => {
		const accuracyOf = (tries: boolean[]) => {
			const history = new History();
			for (let i = 0; i < 6; i++)
				addProblem(history, "trigonometry/radians", `p${i}`, tries);
			return getMasteryInsights(
				history.buildIndex(),
				"trigonometry",
				20,
			).improvementSuggestions.find((r) => r.chapter.chapterSlug === "radians");
		};
		const gaveUp = accuracyOf([false]);
		const persisted = accuracyOf([false, false, false]);
		expect(gaveUp).toMatchObject({ accuracy: 0, interactionCount: 6 });
		expect(persisted).toMatchObject({ accuracy: 0, interactionCount: 6 });
		// Solved on the third try: still a first-try miss, not 33%.
		expect(accuracyOf([false, false, true])).toMatchObject({ accuracy: 0 });
	});

	it("keeps the time of the latest answer, a retry included", () => {
		const history = new History();
		const chapter = "trigonometry/radians";
		addProblem(history, chapter, "p", [false], 7);
		addProblem(history, chapter, "p", [true], 9);
		const [radians] = aggregateChapters(history.buildIndex()).filter(
			(a) => a.chapter.chapterSlug === "radians",
		);
		expect(radians.interactionCount).toBe(1);
		expect(radians.correctCount).toBe(0);
		expect(radians.lastAttemptedAt).toBeGreaterThan(T0 + 9 * DAY);
	});

	it("rolls first tries up to the course", () => {
		const history = new History();
		addProblem(history, "geometry/angles", "p", [false, true, true]);
		addProblem(history, "geometry/angles", "q", [true]);
		const geometry = getCourseAccuracies(history.buildIndex()).find(
			(c) => c.courseSlug === "geometry",
		);
		expect(geometry).toMatchObject({ interactionCount: 2, accuracy: 0.5 });
	});
});

describe("getMasteryInsights", () => {
	it("partitions, sorts and leaves out low-confidence chapters", () => {
		const insights = getMasteryInsights(new History().buildIndex());
		// Lowest accuracy first: identities 20%, waves 67%. Angles (75%, LOW) and
		// deduction (75%, between the thresholds) are in neither list.
		expect(toIds(insights.improvementSuggestions)).toEqual([
			"Chapter:trigonometry/identities",
			"Chapter:trigonometry/waves",
		]);
		expect(toIds(insights.strengthenSuggestions)).toEqual([
			"Chapter:logic-puzzles/none",
		]);
	});

	it("leaves out a low-confidence chapter even at an extreme accuracy", () => {
		const history = new History();
		history.addAnswers("trigonometry/graphs", 0, 4, 8);
		const insights = getMasteryInsights(history.buildIndex());
		expect([
			...toIds(insights.improvementSuggestions),
			...toIds(insights.strengthenSuggestions),
		]).not.toContain("Chapter:trigonometry/graphs");
	});

	it("filters by course slug", () => {
		const index = new History().buildIndex();
		const trig = getMasteryInsights(index, "trigonometry");
		expect(toIds(trig.improvementSuggestions)).toEqual([
			"Chapter:trigonometry/identities",
			"Chapter:trigonometry/waves",
		]);
		expect(trig.strengthenSuggestions).toEqual([]);

		const logic = getMasteryInsights(index, "logic-puzzles");
		expect(logic.improvementSuggestions).toEqual([]);
		expect(toIds(logic.strengthenSuggestions)).toEqual([
			"Chapter:logic-puzzles/none",
		]);
	});

	it("returns at most `limit` of each", () => {
		expect(
			toIds(
				getMasteryInsights(new History().buildIndex(), null, 1)
					.improvementSuggestions,
			),
		).toEqual(["Chapter:trigonometry/identities"]);
	});
});

describe("getComfortZone", () => {
	it("is empty when no HIGH confidence chapter reaches the threshold", () => {
		// logic-puzzles/none: 11 of 12 (92%), below the threshold.
		expect(COMFORT_ZONE_ACCURACY_THRESHOLD).toBeGreaterThan(11 / 12);
		expect(getComfortZone(new History().buildIndex())).toEqual([]);
	});

	it("lists HIGH confidence chapters at or above the threshold, highest first", () => {
		const history = new History();
		history.addAnswers("trigonometry/proofs", 20, 0, 7);
		history.addAnswers("logic-puzzles/grids", 19, 1, 7);
		// 9 of 9 is MEDIUM confidence: too little evidence to call it easy.
		history.addAnswers("logic-puzzles/riddles", 9, 0, 7);
		const index = history.buildIndex();
		expect(toIds(getComfortZone(index))).toEqual([
			"Chapter:trigonometry/proofs",
			"Chapter:logic-puzzles/grids",
		]);
		expect(toIds(getComfortZone(index, "logic-puzzles"))).toEqual([
			"Chapter:logic-puzzles/grids",
		]);
		expect(getComfortZone(index, null, 1)).toHaveLength(1);
	});
});

describe("confidence thresholds", () => {
	it("place the boundaries", () => {
		expect(getConfidenceLevel(0)).toBe("LOW");
		expect(getConfidenceLevel(CONFIDENCE_LOW_MAX)).toBe("LOW");
		expect(getConfidenceLevel(CONFIDENCE_LOW_MAX + 1)).toBe("MEDIUM");
		expect(getConfidenceLevel(CONFIDENCE_HIGH_MIN - 1)).toBe("MEDIUM");
		expect(getConfidenceLevel(CONFIDENCE_HIGH_MIN)).toBe("HIGH");
	});
});
