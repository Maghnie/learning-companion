// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * When the learner studies, and how well, in their own time zone: answers
 * per date, per hour of the day and per weekday, each compared with the
 * learner's average over the same scope (all courses, or one course).
 *
 * How much counts every answer, retries included. How well is first-try
 * accuracy, as in accuracy.ts: of the problems first tried in the bucket,
 * the share answered right on that try. A retry counts in neither.
 *
 * A bucket "stands out" only when it has more than thin evidence and its
 * 99% Wilson interval excludes the scope's average. 99% rather than 95%
 * because a learner looks at 24 hours and 7 weekdays at once: at 95%, about
 * one hour in twenty would stand out by chance alone.
 */
import { type ConfidenceLevel, getConfidenceLevel } from "./accuracy";
import { ANSWERED_ACTION, type LearnerIndex } from "./learnerIndex";

/** z for a two-sided 99% interval. */
export const STAND_OUT_Z = 2.576;
export const DEFAULT_MIN_BREAK_DAYS = 7;

export type StandOut = "ABOVE" | "BELOW" | "NONE";

/** An event's moment in the learner's time zone. */
export interface LocalTime {
	/** YYYY-MM-DD */
	date: string;
	/** 0 to 23 */
	hour: number;
	/** ISO weekday: 1 is Monday, 7 is Sunday. */
	weekday: number;
}

export interface TimeBucketResult {
	/** Every answer, retries included. */
	answeredCount: number;
	/** Problems answered for the first time. */
	firstTryCount: number;
	/** Problems answered right on the first try. */
	correctCount: number;
	/** `correctCount` over `firstTryCount`; null without a first try. */
	accuracy: number | null;
	accuracyLow: number | null;
	accuracyHigh: number | null;
	/** From `firstTryCount`: the evidence behind `accuracy`. */
	confidenceLevel: ConfidenceLevel;
	standsOut: StandOut;
}

export interface DayActivityResult extends TimeBucketResult {
	date: string;
	/** Events that are not answers: started or finished lessons, chapters, practice sets, courses. */
	otherActionCount: number;
}

export interface HourActivityResult extends TimeBucketResult {
	hour: number;
}

export interface WeekdayActivityResult extends TimeBucketResult {
	weekday: number;
}

export interface StudyBreakResult {
	/** The last active date before the break. */
	fromDate: string;
	/** The date the learner came back. */
	toDate: string;
	/** Days without any activity in between. */
	days: number;
}

export interface StudyRhythmResult {
	courseSlug: string | null;
	timeZone: string;
	/** Every answer, retries included. */
	answeredCount: number;
	firstTryCount: number;
	correctCount: number;
	/** The average each bucket is compared with: first-try accuracy over the scope. */
	accuracy: number | null;
	activeDayCount: number;
	firstDate: string | null;
	lastDate: string | null;
	days: DayActivityResult[];
	hours: HourActivityResult[];
	weekdays: WeekdayActivityResult[];
	breaks: StudyBreakResult[];
}

const WEEKDAYS: Record<string, number> = {
	Mon: 1,
	Tue: 2,
	Wed: 3,
	Thu: 4,
	Fri: 5,
	Sat: 6,
	Sun: 7,
};

// Every time zone's offset is a multiple of 15 minutes, so all moments in
// one 15-minute slot share their local date, hour and weekday.
const SLOT_MS = 15 * 60 * 1000;

/**
 * @param timeZone - An IANA name; null or unknown means the browser's own.
 * @returns The zone actually used, and a reader from epoch milliseconds to
 * local time in it.
 */
export function createLocalTimeReader(timeZone: string | null = null): {
	timeZone: string;
	read: (ms: number) => LocalTime;
} {
	let format: Intl.DateTimeFormat;
	try {
		format = makeFormat(timeZone ?? undefined);
	} catch {
		format = makeFormat(undefined);
	}
	const cache = new Map<number, LocalTime>();
	const read = (ms: number): LocalTime => {
		const slot = Math.floor(ms / SLOT_MS);
		let local = cache.get(slot);
		if (local === undefined) {
			const parts: Record<string, string> = {};
			for (const p of format.formatToParts(ms)) parts[p.type] = p.value;
			local = {
				date: `${parts.year}-${parts.month}-${parts.day}`,
				hour: Number(parts.hour) % 24,
				weekday: WEEKDAYS[parts.weekday] ?? 1,
			};
			cache.set(slot, local);
		}
		return local;
	};
	return { timeZone: format.resolvedOptions().timeZone, read };
}

function makeFormat(timeZone: string | undefined): Intl.DateTimeFormat {
	return new Intl.DateTimeFormat("en-US", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		hourCycle: "h23",
		weekday: "short",
	});
}

/**
 * Wilson score interval for a share of right first tries.
 *
 * @returns [low, high], or null when `n` is 0.
 */
export function wilsonInterval(
	correct: number,
	n: number,
	z = STAND_OUT_Z,
): [number, number] | null {
	if (n === 0) return null;
	const p = correct / n;
	const z2 = z * z;
	const center = (p + z2 / (2 * n)) / (1 + z2 / n);
	const half =
		(z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / (1 + z2 / n);
	return [Math.max(0, center - half), Math.min(1, center + half)];
}

export interface Tally {
	answeredCount: number;
	firstTryCount: number;
	correctCount: number;
}

const newTally = (): Tally => ({
	answeredCount: 0,
	firstTryCount: 0,
	correctCount: 0,
});

/** A tally's accuracy, its 99% interval, and whether it stands out from `average`. */
export function toBucket(
	tally: Tally,
	average: number | null,
): TimeBucketResult {
	const { answeredCount, firstTryCount, correctCount } = tally;
	const interval = wilsonInterval(correctCount, firstTryCount);
	const confidenceLevel = getConfidenceLevel(firstTryCount);
	let standsOut: StandOut = "NONE";
	if (interval && average !== null && confidenceLevel !== "LOW") {
		if (interval[0] > average) standsOut = "ABOVE";
		else if (interval[1] < average) standsOut = "BELOW";
	}
	return {
		answeredCount,
		firstTryCount,
		correctCount,
		accuracy: firstTryCount === 0 ? null : correctCount / firstTryCount,
		accuracyLow: interval?.[0] ?? null,
		accuracyHigh: interval?.[1] ?? null,
		confidenceLevel,
		standsOut,
	};
}

/** Whole days from one YYYY-MM-DD date to another. */
export function daysBetween(from: string, to: string): number {
	return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

export interface StudyRhythmOptions {
	/** Null or omitted for all courses. */
	courseSlug?: string | null;
	/** IANA name; null or omitted for the browser's own. */
	timeZone?: string | null;
	/** Local dates (YYYY-MM-DD), inclusive; null or omitted for no bound. Everything, the average included, covers only this range. */
	from?: string | null;
	to?: string | null;
	/** A gap of at least this many inactive days is a break. */
	minBreakDays?: number;
}

export function getStudyRhythm(
	index: LearnerIndex,
	{
		courseSlug = null,
		timeZone = null,
		from = null,
		to = null,
		minBreakDays = DEFAULT_MIN_BREAK_DAYS,
	}: StudyRhythmOptions = {},
): StudyRhythmResult {
	const reader = createLocalTimeReader(timeZone);
	const total = newTally();
	const days = new Map<string, Tally & { otherActionCount: number }>();
	const hours = Array.from({ length: 24 }, newTally);
	const weekdays = Array.from({ length: 7 }, newTally);

	for (const event of index.events) {
		if (courseSlug !== null && event.courseSlug !== courseSlug) continue;
		const local = reader.read(event.createdAt);
		if ((from && local.date < from) || (to && local.date > to)) continue;
		let day = days.get(local.date);
		if (day === undefined) {
			day = { ...newTally(), otherActionCount: 0 };
			days.set(local.date, day);
		}
		if (event.action !== ANSWERED_ACTION) {
			day.otherActionCount++;
			continue;
		}
		const correct = event.answerWasCorrect === true ? 1 : 0;
		for (const tally of [
			total,
			day,
			hours[local.hour],
			weekdays[local.weekday - 1],
		]) {
			tally.answeredCount++;
			if (!event.isFirstTry) continue;
			tally.firstTryCount++;
			tally.correctCount += correct;
		}
	}

	const average =
		total.firstTryCount === 0 ? null : total.correctCount / total.firstTryCount;
	const dates = [...days.keys()].sort();
	// Days that only opened content, with no answers, do not end a break.
	const answeredDates = dates.filter(
		(date) => (days.get(date)?.answeredCount ?? 0) > 0,
	);
	const breaks: StudyBreakResult[] = [];
	for (let i = 1; i < answeredDates.length; i++) {
		const gap = daysBetween(answeredDates[i - 1], answeredDates[i]) - 1;
		if (gap >= Math.max(1, minBreakDays))
			breaks.push({
				fromDate: answeredDates[i - 1],
				toDate: answeredDates[i],
				days: gap,
			});
	}
	breaks.sort(
		(a, b) => b.days - a.days || a.fromDate.localeCompare(b.fromDate),
	);

	return {
		courseSlug,
		timeZone: reader.timeZone,
		answeredCount: total.answeredCount,
		firstTryCount: total.firstTryCount,
		correctCount: total.correctCount,
		accuracy: average,
		activeDayCount: dates.length,
		firstDate: dates[0] ?? null,
		lastDate: dates.at(-1) ?? null,
		days: dates.map((date) => {
			const day = days.get(date) as Tally & { otherActionCount: number };
			return {
				date,
				otherActionCount: day.otherActionCount,
				...toBucket(day, average),
			};
		}),
		hours: hours.map((tally, hour) => ({ hour, ...toBucket(tally, average) })),
		weekdays: weekdays.map((tally, i) => ({
			weekday: i + 1,
			...toBucket(tally, average),
		})),
		breaks,
	};
}
