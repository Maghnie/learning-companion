// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import type { GraphNode, GraphPayload } from "../../scrubber/graphTypes";
import { buildLearnerIndex } from "./learnerIndex";
import { createLocalTimeReader } from "./rhythm";
import {
	CHAPTER_MIN_PER_HALF,
	compareHalves,
	compareShares,
	getAccuracyTrend,
	getChapterTrends,
	isBetterLately,
	type ThenNowResult,
	TREND_MIN_PER_HALF,
	WEEKLY_MAX_DAYS,
} from "./trend";

type Answer = {
	at: string;
	correct?: boolean;
	course?: string;
	chapter?: string;
	/** Answers with the same problem are tries at it; none means its own problem. */
	problem?: string;
	action?: string;
};

let n = 0;
function buildIndex(answers: Answer[]) {
	const nodes: GraphNode[] = [{ id: "User:t", type: "User", properties: {} }];
	for (const a of answers) {
		n++;
		nodes.push({
			id: `StudentActionEvent:e${n}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `e${String(n).padStart(6, "0")}`,
				action: a.action ?? "answered_solvable",
				answer_was_correct: a.correct ?? true,
				created_at: a.at,
				course_slug: a.course ?? "logic",
				chapter_slug: a.chapter ?? "basics",
				...(a.problem && {
					content_slug: "lesson-1",
					problem_name: a.problem,
				}),
			},
		});
	}
	const payload: GraphPayload = {
		schema_version: "2.0.0",
		generated_at: "2026-11-01T00:00:00Z",
		nodes,
		edges: [],
	};
	return buildLearnerIndex(payload);
}

/** `count` answers one minute apart, starting at `at`. */
function run(count: number, at: string, answer: Omit<Answer, "at"> = {}) {
	const start = Date.parse(at);
	return Array.from({ length: count }, (_, i) => ({
		...answer,
		at: new Date(start + i * 60_000).toISOString(),
	}));
}

const UTC = { timeZone: "UTC" };

describe("compareShares", () => {
	it("says nothing without problems on both sides", () => {
		expect(compareShares(0, 0, 5, 10)).toBe("NONE");
		expect(compareShares(5, 10, 0, 0)).toBe("NONE");
	});

	it("says nothing when every answer is right, or every one wrong", () => {
		expect(compareShares(10, 10, 10, 10)).toBe("NONE");
		expect(compareShares(0, 10, 0, 10)).toBe("NONE");
	});

	it("names the direction only beyond chance", () => {
		// 30% against 80% of 20: z is about 3.2.
		expect(compareShares(6, 20, 16, 20)).toBe("UP");
		expect(compareShares(16, 20, 6, 20)).toBe("DOWN");
		// 40% against 75% of 20: z is about 2.2, short of 2.576.
		expect(compareShares(8, 20, 15, 20)).toBe("NONE");
		expect(compareShares(15, 20, 8, 20)).toBe("NONE");
	});

	it("weighs each side by its own size", () => {
		// 5 of 10 against 90 of 100: z is about 3.4.
		expect(compareShares(5, 10, 90, 100)).toBe("UP");
		expect(compareShares(90, 100, 5, 10)).toBe("DOWN");
	});

	it("takes the level of certainty asked for", () => {
		expect(compareShares(8, 20, 15, 20, 1.96)).toBe("UP");
		expect(compareShares(15, 20, 8, 20, 1.96)).toBe("DOWN");
	});
});

describe("compareHalves", () => {
	const { read } = createLocalTimeReader("UTC");
	const tries = (results: boolean[]) =>
		buildIndex(
			results.map((correct, i) => ({
				at: `2026-05-${String(i + 1).padStart(2, "0")}T09:00:00Z`,
				correct,
			})),
		).events;

	it("is null until each half holds the minimum", () => {
		expect(compareHalves(tries([true, false, true]), 2, read)).toBeNull();
		expect(compareHalves(tries([true, false, true, true]), 2, read)).not.toBe(
			null,
		);
		expect(compareHalves([], 0, read)).toBeNull();
		expect(compareHalves(tries([true]), 0, read)).toBeNull();
	});

	it("splits into equal halves and leaves the middle of an odd number out", () => {
		const result = compareHalves(
			tries([true, true, false, false, false, true, true]),
			1,
			read,
		);
		expect(result).toEqual({
			earlier: {
				firstTryCount: 3,
				correctCount: 2,
				accuracy: 2 / 3,
				fromDate: "2026-05-01",
				toDate: "2026-05-03",
			},
			recent: {
				firstTryCount: 3,
				correctCount: 2,
				accuracy: 2 / 3,
				fromDate: "2026-05-05",
				toDate: "2026-05-07",
			},
			direction: "NONE",
		});
	});

	it("names a change that is beyond chance", () => {
		const down = compareHalves(
			tries([...Array(12).fill(true), ...Array(12).fill(false)]),
			1,
			read,
		);
		expect(down).toMatchObject({
			earlier: { accuracy: 1 },
			recent: { accuracy: 0 },
			direction: "DOWN",
		});
		const up = compareHalves(
			tries([...Array(12).fill(false), ...Array(12).fill(true)]),
			1,
			read,
		);
		expect(up?.direction).toBe("UP");
	});
});

describe("getAccuracyTrend", () => {
	it("is empty but well-shaped without answers", () => {
		const trend = getAccuracyTrend(buildIndex([]), UTC);
		expect(trend).toEqual({
			courseSlug: null,
			timeZone: "UTC",
			granularity: "week",
			firstTryCount: 0,
			correctCount: 0,
			accuracy: null,
			periods: [],
			thenNow: null,
		});
	});

	it("charts a short history by week, Monday to Sunday, empty weeks included", () => {
		const trend = getAccuracyTrend(
			buildIndex([
				// Sunday 3 May belongs to the week of Monday 27 April.
				...run(4, "2026-05-03T10:00:00Z"),
				// Monday 4 May starts the next week.
				...run(6, "2026-05-04T10:00:00Z", { correct: false }),
				...run(2, "2026-05-10T10:00:00Z"),
				// Nothing in the week of 11 May; one answer on Monday 18 May.
				...run(1, "2026-05-18T10:00:00Z"),
			]),
			UTC,
		);
		expect(trend.granularity).toBe("week");
		expect(
			trend.periods.map((p) => [
				p.start,
				p.end,
				p.firstTryCount,
				p.correctCount,
				p.accuracy,
				p.confidenceLevel,
			]),
		).toEqual([
			["2026-04-27", "2026-05-03", 4, 4, 1, "LOW"],
			["2026-05-04", "2026-05-10", 8, 2, 0.25, "MEDIUM"],
			["2026-05-11", "2026-05-17", 0, 0, null, "LOW"],
			["2026-05-18", "2026-05-24", 1, 1, 1, "LOW"],
		]);
		expect(trend.periods[1].accuracyLow).toBeGreaterThan(0);
		expect(trend.periods[1].accuracyLow).toBeLessThan(0.25);
		expect(trend.periods[1].accuracyHigh).toBeGreaterThan(0.25);
		expect(trend.periods[2]).toMatchObject({
			accuracyLow: null,
			accuracyHigh: null,
		});
		expect(trend).toMatchObject({
			firstTryCount: 13,
			correctCount: 7,
			accuracy: 7 / 13,
		});
	});

	it("charts a long history by calendar month, across the turn of the year", () => {
		const trend = getAccuracyTrend(
			buildIndex([
				...run(3, "2025-11-30T10:00:00Z"),
				...run(2, "2025-12-31T10:00:00Z", { correct: false }),
				...run(5, "2026-02-01T10:00:00Z"),
				...run(1, "2026-03-22T10:00:00Z"),
			]),
			UTC,
		);
		expect(trend.granularity).toBe("month");
		expect(
			trend.periods.map((p) => [p.start, p.end, p.firstTryCount, p.accuracy]),
		).toEqual([
			["2025-11-01", "2025-11-30", 3, 1],
			["2025-12-01", "2025-12-31", 2, 0],
			["2026-01-01", "2026-01-31", 0, null],
			["2026-02-01", "2026-02-28", 5, 1],
			["2026-03-01", "2026-03-31", 1, 1],
		]);
	});

	it("switches from weeks to months at WEEKLY_MAX_DAYS", () => {
		const first = Date.parse("2026-01-01T10:00:00Z");
		const spanning = (days: number) =>
			getAccuracyTrend(
				buildIndex([
					{ at: new Date(first).toISOString() },
					{ at: new Date(first + days * 86_400_000).toISOString() },
				]),
				UTC,
			).granularity;
		expect(spanning(WEEKLY_MAX_DAYS - 1)).toBe("week");
		expect(spanning(WEEKLY_MAX_DAYS)).toBe("month");
	});

	it("reads dates in the learner's time zone", () => {
		// 22:30 UTC on Sunday 3 May is already Monday 4 May in Berlin.
		const index = buildIndex([{ at: "2026-05-03T22:30:00Z" }]);
		expect(getAccuracyTrend(index, UTC).periods[0].start).toBe("2026-04-27");
		const berlin = getAccuracyTrend(index, { timeZone: "Europe/Berlin" });
		expect(berlin.timeZone).toBe("Europe/Berlin");
		expect(berlin.periods[0].start).toBe("2026-05-04");
	});

	it("counts first tries only, in the period of the first try", () => {
		const trend = getAccuracyTrend(
			buildIndex([
				{ at: "2026-05-04T10:00:00Z", correct: false, problem: "hard" },
				{ at: "2026-05-04T10:01:00Z", correct: false, problem: "hard" },
				// The retry that solves it, a week later, adds nothing there.
				{ at: "2026-05-11T10:00:00Z", correct: true, problem: "hard" },
				{ at: "2026-05-11T10:05:00Z", correct: true, problem: "easy" },
				{ at: "2026-05-11T10:06:00Z", action: "started_lesson" },
			]),
			UTC,
		);
		expect(
			trend.periods.map((p) => [p.start, p.firstTryCount, p.correctCount]),
		).toEqual([
			["2026-05-04", 1, 0],
			["2026-05-11", 1, 1],
		]);
		expect(trend).toMatchObject({ firstTryCount: 2, correctCount: 1 });
	});

	it("limits to one course", () => {
		const index = buildIndex([
			...run(3, "2026-05-04T10:00:00Z", { course: "logic" }),
			...run(2, "2026-06-01T10:00:00Z", { course: "algebra", correct: false }),
		]);
		const algebra = getAccuracyTrend(index, { ...UTC, courseSlug: "algebra" });
		expect(algebra).toMatchObject({
			courseSlug: "algebra",
			firstTryCount: 2,
			accuracy: 0,
		});
		expect(algebra.periods.map((p) => p.start)).toEqual(["2026-06-01"]);
		expect(getAccuracyTrend(index, UTC).firstTryCount).toBe(5);
	});

	it("compares then and now once each half has enough problems, whatever their order in the export", () => {
		const earlier = run(TREND_MIN_PER_HALF, "2026-05-04T10:00:00Z");
		const recent = run(TREND_MIN_PER_HALF, "2026-06-08T10:00:00Z", {
			correct: false,
		});
		const short = getAccuracyTrend(
			buildIndex([...earlier, ...recent.slice(1)]),
			UTC,
		);
		expect(short.thenNow).toBeNull();

		// The later answers come first in the payload.
		const { thenNow } = getAccuracyTrend(
			buildIndex([...recent, ...earlier]),
			UTC,
		);
		expect(thenNow).toEqual({
			earlier: {
				firstTryCount: TREND_MIN_PER_HALF,
				correctCount: TREND_MIN_PER_HALF,
				accuracy: 1,
				fromDate: "2026-05-04",
				toDate: "2026-05-04",
			},
			recent: {
				firstTryCount: TREND_MIN_PER_HALF,
				correctCount: 0,
				accuracy: 0,
				fromDate: "2026-06-08",
				toDate: "2026-06-08",
			},
			direction: "DOWN",
		});
	});
});

describe("getChapterTrends", () => {
	const index = buildIndex([
		// "rising": wrong at first, right lately.
		...run(CHAPTER_MIN_PER_HALF, "2026-05-04T10:00:00Z", {
			chapter: "rising",
			correct: false,
		}),
		...run(CHAPTER_MIN_PER_HALF, "2026-05-11T10:00:00Z", {
			chapter: "rising",
		}),
		// "thin": one problem short of two full halves.
		...run(CHAPTER_MIN_PER_HALF * 2 - 1, "2026-05-04T11:00:00Z", {
			chapter: "thin",
		}),
		// Another course, and an answer in no chapter.
		...run(CHAPTER_MIN_PER_HALF * 2, "2026-05-04T12:00:00Z", {
			course: "algebra",
			chapter: "lines",
		}),
		{ at: "2026-05-04T13:00:00Z", chapter: "" },
	]);
	const slugs = (trends: Map<{ chapterSlug: string }, ThenNowResult>) =>
		[...trends.keys()].map((c) => c.chapterSlug).sort();

	it("compares the halves of each chapter with enough problems", () => {
		const trends = getChapterTrends(index, UTC);
		expect(slugs(trends)).toEqual(["lines", "rising"]);
		const rising = trends.get(
			index.chapters.get("logic/rising") as NonNullable<
				ReturnType<typeof index.chapters.get>
			>,
		);
		expect(rising).toMatchObject({
			earlier: {
				firstTryCount: CHAPTER_MIN_PER_HALF,
				accuracy: 0,
				toDate: "2026-05-04",
			},
			recent: {
				firstTryCount: CHAPTER_MIN_PER_HALF,
				accuracy: 1,
				fromDate: "2026-05-11",
			},
		});
	});

	it("limits to one course", () => {
		expect(slugs(getChapterTrends(index, { courseSlug: "algebra" }))).toEqual([
			"lines",
		]);
		expect(slugs(getChapterTrends(index))).toEqual(["lines", "rising"]);
	});
});

describe("isBetterLately", () => {
	const thenNow = (earlier: number, recent: number) =>
		({
			earlier: { accuracy: earlier },
			recent: { accuracy: recent },
		}) as ThenNowResult;

	it("needs a later half that beats the earlier one and is no longer weak", () => {
		expect(isBetterLately(thenNow(0.4, 0.7))).toBe(true);
		expect(isBetterLately(thenNow(0.4, 0.69))).toBe(false);
		// Good, but no better than before.
		expect(isBetterLately(thenNow(0.8, 0.8))).toBe(false);
		expect(isBetterLately(thenNow(0.9, 0.75))).toBe(false);
	});
});
