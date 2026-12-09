// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Per-chapter and per-course first-try accuracy over a LearnerIndex.
 *
 * The single accuracy source is `answered_solvable` events. Accuracy is the
 * share of problems answered right on the first try: a retry neither adds
 * a problem nor counts against the learner, so trying again after a miss
 * never lowers a score.
 */
import {
	ANSWERED_ACTION,
	type Chapter,
	type Course,
	type LearnerIndex,
} from "./learnerIndex";

// Confidence level boundaries on the number of problems answered. Accuracy is
// never shown without this signal.
export const CONFIDENCE_LOW_MAX = 4;
export const CONFIDENCE_HIGH_MIN = 10;

export type ConfidenceLevel = "LOW" | "MEDIUM" | "HIGH";

/** @param interactionCount - Number of answered problems. */
export function getConfidenceLevel(interactionCount: number): ConfidenceLevel {
	if (interactionCount <= CONFIDENCE_LOW_MAX) return "LOW";
	if (interactionCount >= CONFIDENCE_HIGH_MIN) return "HIGH";
	return "MEDIUM";
}

export interface Aggregate {
	/** Problems answered: first tries, never retries. */
	interactionCount: number;
	/** Problems answered right on the first try. */
	correctCount: number;
	/** Epoch milliseconds of the latest answer, retries included. */
	lastAttemptedAt: number | null;
}

export interface ChapterAggregate extends Aggregate {
	chapter: Chapter;
}

export interface CourseAggregate extends Aggregate {
	courseSlug: string;
	/** Null while no course resolves to `courseSlug`. */
	course: Course | null;
}

/**
 * @returns The share of problems answered right on the first try, from 0 to
 * 1; null when nothing was answered (no accuracy yet, not 0%).
 */
export function computeAccuracy(aggregate: Aggregate): number | null {
	return aggregate.interactionCount === 0
		? null
		: aggregate.correctCount / aggregate.interactionCount;
}

/**
 * Sort key that puts the most recent first and "never" last.
 *
 * @param ms - Epoch milliseconds, or null for "never".
 */
export function toRecencyKey(ms: number | null): number {
	return ms === null ? 0 : -ms;
}

/**
 * Compares sort keys element by element, like Python tuples.
 *
 * @param a - Must have the same length as `b`, with the same type (number or
 * string) at each position; strings compare by UTF-16 code unit.
 * @returns Negative, zero or positive, as `Array.prototype.sort` expects.
 */
export function compareKeys(
	a: (number | string)[],
	b: (number | string)[],
): number {
	for (let i = 0; i < a.length; i++) {
		if (a[i] < b[i]) return -1;
		if (a[i] > b[i]) return 1;
	}
	return 0;
}

/** Ties among chapters: more answers, then the most recent, then slugs. */
export function toChapterTieBreak(a: ChapterAggregate): (number | string)[] {
	return [
		-a.interactionCount,
		toRecencyKey(a.lastAttemptedAt),
		a.chapter.courseSlug,
		a.chapter.chapterSlug,
	];
}

/**
 * Every chapter the learner touched, optionally limited to one course. A
 * chapter counts as touched when any event, lesson attempt or practice set
 * attempt belongs to it, so a chapter with no answered problem yet appears
 * with `interactionCount` 0.
 *
 * Sorted by interaction count (desc), then most recent answer, then slugs.
 *
 * @param courseSlug - Null or omitted for all courses.
 */
export function aggregateChapters(
	index: LearnerIndex,
	courseSlug?: string | null,
): ChapterAggregate[] {
	const byChapter = new Map<Chapter, ChapterAggregate>();
	const touch = (chapter: Chapter | null) => {
		if (
			chapter === null ||
			(courseSlug != null && chapter.courseSlug !== courseSlug)
		)
			return null;
		let aggregate = byChapter.get(chapter);
		if (aggregate === undefined) {
			aggregate = {
				chapter,
				interactionCount: 0,
				correctCount: 0,
				lastAttemptedAt: null,
			};
			byChapter.set(chapter, aggregate);
		}
		return aggregate;
	};

	for (const event of index.events) {
		const aggregate = touch(event.chapter);
		if (aggregate === null || event.action !== ANSWERED_ACTION) continue;
		if (
			aggregate.lastAttemptedAt === null ||
			event.createdAt > aggregate.lastAttemptedAt
		)
			aggregate.lastAttemptedAt = event.createdAt;
		if (!event.isFirstTry) continue;
		aggregate.interactionCount++;
		if (event.answerWasCorrect === true) aggregate.correctCount++;
	}
	for (const chapter of index.attemptedChapters) touch(chapter);

	return [...byChapter.values()].sort((a, b) =>
		compareKeys(toChapterTieBreak(a), toChapterTieBreak(b)),
	);
}

/**
 * Rollup of aggregateChapters by course slug, for every course with at least
 * one answered problem. A course's counts are exactly the sums over its
 * chapters. Keyed by slug, so a course whose id is unresolved still appears,
 * with `course` null.
 *
 * Sorted by interaction count (desc), then most recent answer, then slug.
 */
export function aggregateCourses(index: LearnerIndex): CourseAggregate[] {
	const bySlug = new Map<string, ChapterAggregate[]>();
	for (const aggregate of aggregateChapters(index)) {
		if (aggregate.interactionCount === 0) continue;
		const slug = aggregate.chapter.courseSlug;
		const group = bySlug.get(slug);
		if (group) group.push(aggregate);
		else bySlug.set(slug, [aggregate]);
	}

	const results: CourseAggregate[] = [];
	for (const [courseSlug, aggregates] of bySlug) {
		const linked = aggregates.find((a) => a.chapter.course !== null)?.chapter
			.course;
		const times = aggregates.flatMap((a) =>
			a.lastAttemptedAt === null ? [] : [a.lastAttemptedAt],
		);
		results.push({
			courseSlug,
			course: linked ?? index.courseBySlug.get(courseSlug) ?? null,
			interactionCount: aggregates.reduce((n, a) => n + a.interactionCount, 0),
			correctCount: aggregates.reduce((n, a) => n + a.correctCount, 0),
			lastAttemptedAt: times.length > 0 ? Math.max(...times) : null,
		});
	}
	return results.sort((a, b) =>
		compareKeys(
			[-a.interactionCount, toRecencyKey(a.lastAttemptedAt), a.courseSlug],
			[-b.interactionCount, toRecencyKey(b.lastAttemptedAt), b.courseSlug],
		),
	);
}
