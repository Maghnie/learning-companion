// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Whether the learner's first-try accuracy changes over time, in their own
 * time zone: accuracy per week or month, and "then and now", the earlier
 * half of their problems against the later half. Accuracy is first-try
 * accuracy, as in accuracy.ts.
 *
 * The halves hold the same number of problems, so both rest on the same
 * evidence however unevenly the learner studied. They differ "beyond
 * chance" only when a two-proportion z-test passes the level the rest of
 * the dashboard uses (rhythm.ts, STAND_OUT_Z).
 *
 * A trend is not a verdict: later levels are usually harder, so accuracy
 * that holds steady, or dips, can still be learning.
 */
import {
	CONFIDENCE_HIGH_MIN,
	CONFIDENCE_LOW_MAX,
	type ConfidenceLevel,
	getConfidenceLevel,
} from "./accuracy";
import {
	type Chapter,
	compareByTime,
	type LearnerIndex,
	type StudentActionEvent,
} from "./learnerIndex";
import { WEAK_AREA_ACCURACY_THRESHOLD } from "./queries";
import {
	createLocalTimeReader,
	daysBetween,
	type LocalTime,
	STAND_OUT_Z,
	wilsonInterval,
} from "./rhythm";

const DAY_MS = 86_400_000;

/** A history up to this many days long is charted by week, a longer one by month. */
export const WEEKLY_MAX_DAYS = 112;
/** Problems each half needs before the learner's trend is compared. */
export const TREND_MIN_PER_HALF = CONFIDENCE_HIGH_MIN;
/** Problems each half needs before one chapter's is. */
export const CHAPTER_MIN_PER_HALF = CONFIDENCE_LOW_MAX + 1;

export type TrendGranularity = "week" | "month";
/** The later half against the earlier one. */
export type TrendDirection = "UP" | "DOWN" | "NONE";

export interface TrendPeriodResult {
	/** The period's first local date (YYYY-MM-DD): a Monday, or the 1st of a month. */
	start: string;
	/** Its last local date, inclusive. */
	end: string;
	/** Problems answered for the first time. */
	firstTryCount: number;
	/** Problems answered right on the first try. */
	correctCount: number;
	/** Null without a first try. */
	accuracy: number | null;
	accuracyLow: number | null;
	accuracyHigh: number | null;
	confidenceLevel: ConfidenceLevel;
}

export interface HalfResult {
	firstTryCount: number;
	correctCount: number;
	accuracy: number;
	/** Local dates (YYYY-MM-DD) of the half's first and last problem. */
	fromDate: string;
	toDate: string;
}

export interface ThenNowResult {
	earlier: HalfResult;
	recent: HalfResult;
	/** UP or DOWN only when the halves differ beyond chance. */
	direction: TrendDirection;
}

export interface AccuracyTrendResult {
	courseSlug: string | null;
	timeZone: string;
	granularity: TrendGranularity;
	firstTryCount: number;
	correctCount: number;
	/** First-try accuracy over the scope; null without a first try. */
	accuracy: number | null;
	/** Every period from the first problem to the last, empty ones included. */
	periods: TrendPeriodResult[];
	/** Null until each half has TREND_MIN_PER_HALF problems. */
	thenNow: ThenNowResult | null;
}

export interface AccuracyTrendOptions {
	/** Null or omitted for all courses. */
	courseSlug?: string | null;
	/** IANA name; null or omitted for the browser's own. */
	timeZone?: string | null;
}

/** A YYYY-MM-DD date moved by whole days. */
function shiftDate(date: string, days: number): string {
	return new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The first date of the period a local time falls in. */
function toPeriodStart(local: LocalTime, granularity: TrendGranularity) {
	return granularity === "month"
		? `${local.date.slice(0, 7)}-01`
		: shiftDate(local.date, 1 - local.weekday);
}

/** The first date of the period after the one starting at `start`. */
function toNextPeriodStart(start: string, granularity: TrendGranularity) {
	if (granularity === "week") return shiftDate(start, 7);
	const year = Number(start.slice(0, 4));
	const month = Number(start.slice(5, 7));
	return month === 12
		? `${year + 1}-01-01`
		: `${year}-${String(month + 1).padStart(2, "0")}-01`;
}

/** The scope's first tries, earliest first. */
function getFirstTries(
	index: LearnerIndex,
	courseSlug: string | null,
): StudentActionEvent[] {
	return index.events
		.filter(
			(e) =>
				e.isFirstTry && (courseSlug === null || e.courseSlug === courseSlug),
		)
		.sort(compareByTime);
}

const countRight = (tries: StudentActionEvent[]) =>
	tries.filter((t) => t.answerWasCorrect === true).length;

/**
 * Whether two shares differ beyond chance: a two-proportion z-test with a
 * pooled share.
 */
export function compareShares(
	earlierRight: number,
	earlierCount: number,
	recentRight: number,
	recentCount: number,
	z = STAND_OUT_Z,
): TrendDirection {
	if (earlierCount === 0 || recentCount === 0) return "NONE";
	const pooled = (earlierRight + recentRight) / (earlierCount + recentCount);
	const spread = Math.sqrt(
		pooled * (1 - pooled) * (1 / earlierCount + 1 / recentCount),
	);
	if (spread === 0) return "NONE";
	const score =
		(recentRight / recentCount - earlierRight / earlierCount) / spread;
	if (score > z) return "UP";
	if (score < -z) return "DOWN";
	return "NONE";
}

/**
 * The earlier half of `tries` against the later half. With an odd number,
 * the middle problem is in neither.
 *
 * @param tries - First tries, earliest first.
 * @returns Null when a half would hold fewer than `minPerHalf` problems.
 */
export function compareHalves(
	tries: StudentActionEvent[],
	minPerHalf: number,
	read: (ms: number) => LocalTime,
): ThenNowResult | null {
	const size = Math.floor(tries.length / 2);
	if (size < Math.max(1, minPerHalf)) return null;
	const toHalf = (half: StudentActionEvent[]): HalfResult => {
		const correctCount = countRight(half);
		return {
			firstTryCount: size,
			correctCount,
			accuracy: correctCount / size,
			fromDate: read(half[0].createdAt).date,
			toDate: read(half[size - 1].createdAt).date,
		};
	};
	const earlier = toHalf(tries.slice(0, size));
	const recent = toHalf(tries.slice(-size));
	return {
		earlier,
		recent,
		direction: compareShares(
			earlier.correctCount,
			size,
			recent.correctCount,
			size,
		),
	};
}

export function getAccuracyTrend(
	index: LearnerIndex,
	{ courseSlug = null, timeZone = null }: AccuracyTrendOptions = {},
): AccuracyTrendResult {
	const reader = createLocalTimeReader(timeZone);
	const tries = getFirstTries(index, courseSlug);
	const correctCount = countRight(tries);
	const first = tries[0] ? reader.read(tries[0].createdAt) : null;
	const last = tries.at(-1);
	const granularity: TrendGranularity =
		first !== null &&
		last !== undefined &&
		daysBetween(first.date, reader.read(last.createdAt).date) >= WEEKLY_MAX_DAYS
			? "month"
			: "week";

	const tallies = new Map<string, { firstTryCount: number; right: number }>();
	for (const event of tries) {
		const start = toPeriodStart(reader.read(event.createdAt), granularity);
		let tally = tallies.get(start);
		if (tally === undefined) {
			tally = { firstTryCount: 0, right: 0 };
			tallies.set(start, tally);
		}
		tally.firstTryCount++;
		if (event.answerWasCorrect === true) tally.right++;
	}

	const periods: TrendPeriodResult[] = [];
	if (first !== null && last !== undefined) {
		const final = toPeriodStart(reader.read(last.createdAt), granularity);
		let start = toPeriodStart(first, granularity);
		while (start <= final) {
			const next = toNextPeriodStart(start, granularity);
			const { firstTryCount, right } = tallies.get(start) ?? {
				firstTryCount: 0,
				right: 0,
			};
			const interval = wilsonInterval(right, firstTryCount);
			periods.push({
				start,
				end: shiftDate(next, -1),
				firstTryCount,
				correctCount: right,
				accuracy: firstTryCount === 0 ? null : right / firstTryCount,
				accuracyLow: interval?.[0] ?? null,
				accuracyHigh: interval?.[1] ?? null,
				confidenceLevel: getConfidenceLevel(firstTryCount),
			});
			start = next;
		}
	}

	return {
		courseSlug,
		timeZone: reader.timeZone,
		granularity,
		firstTryCount: tries.length,
		correctCount,
		accuracy: tries.length === 0 ? null : correctCount / tries.length,
		periods,
		thenNow: compareHalves(tries, TREND_MIN_PER_HALF, reader.read),
	};
}

/**
 * Then and now for each chapter with at least CHAPTER_MIN_PER_HALF problems
 * in each half, by chapter. Chapters with less evidence are left out.
 */
export function getChapterTrends(
	index: LearnerIndex,
	{ courseSlug = null, timeZone = null }: AccuracyTrendOptions = {},
): Map<Chapter, ThenNowResult> {
	const reader = createLocalTimeReader(timeZone);
	const byChapter = new Map<Chapter, StudentActionEvent[]>();
	for (const event of getFirstTries(index, courseSlug)) {
		if (event.chapter === null) continue;
		const tries = byChapter.get(event.chapter);
		if (tries) tries.push(event);
		else byChapter.set(event.chapter, [event]);
	}
	const trends = new Map<Chapter, ThenNowResult>();
	for (const [chapter, tries] of byChapter) {
		const thenNow = compareHalves(tries, CHAPTER_MIN_PER_HALF, reader.read);
		if (thenNow !== null) trends.set(chapter, thenNow);
	}
	return trends;
}

/**
 * Whether a chapter went better lately: its later half beats its earlier
 * one and, on its own, would not count as a weak area. A hint that the
 * learner may have moved past an old weakness, not a test of it.
 */
export function isBetterLately(thenNow: ThenNowResult): boolean {
	return (
		thenNow.recent.accuracy > thenNow.earlier.accuracy &&
		thenNow.recent.accuracy >= WEAK_AREA_ACCURACY_THRESHOLD
	);
}
