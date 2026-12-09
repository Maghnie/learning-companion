// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** What the dashboard shows about courses and chapters. */
import {
	aggregateChapters,
	aggregateCourses,
	type ChapterAggregate,
	type ConfidenceLevel,
	compareKeys,
	computeAccuracy,
	getConfidenceLevel,
	toChapterTieBreak,
} from "./accuracy";
import type { Chapter, Course, Enrollment, LearnerIndex } from "./learnerIndex";

// Mastery insights: below WEAK is an improvement suggestion, at or above
// SOLID a strengthen suggestion; LOW confidence chapters are in neither.
export const WEAK_AREA_ACCURACY_THRESHOLD = 0.7;
export const SOLID_AREA_ACCURACY_THRESHOLD = 0.8;
export const DEFAULT_MASTERY_INSIGHTS_LIMIT = 5;
// Comfort zone: nearly every answer right on plenty of answers. Maybe the
// chapter has nothing left to teach, and something harder would.
export const COMFORT_ZONE_ACCURACY_THRESHOLD = 0.95;

export interface ChapterAccuracyResult {
	chapter: Chapter;
	accuracy: number | null;
	interactionCount: number;
	correctCount: number;
	confidenceLevel: ConfidenceLevel;
	/** Epoch ms of the latest answer. */
	lastAttemptedAt: number | null;
}

export interface CourseAccuracyResult {
	courseSlug: string;
	/** Null while no course resolves to `courseSlug`. */
	course: Course | null;
	accuracy: number | null;
	interactionCount: number;
	confidenceLevel: ConfidenceLevel;
	/** Epoch ms of the latest answer. */
	lastAttemptedAt: number | null;
}

export interface MasteryInsightsResult {
	improvementSuggestions: ChapterAccuracyResult[];
	strengthenSuggestions: ChapterAccuracyResult[];
}

/** The learner's enrollments, most recently active first, never active last. */
export function getCourseCompletions(index: LearnerIndex): Enrollment[] {
	return [...index.enrollments].sort(
		(a, b) => (b.lastActiveTs ?? -Infinity) - (a.lastActiveTs ?? -Infinity),
	);
}

function toChapterAccuracyResult(a: ChapterAggregate): ChapterAccuracyResult {
	return {
		chapter: a.chapter,
		accuracy: computeAccuracy(a),
		interactionCount: a.interactionCount,
		correctCount: a.correctCount,
		confidenceLevel: getConfidenceLevel(a.interactionCount),
		lastAttemptedAt: a.lastAttemptedAt,
	};
}

/**
 * Accuracy per course with at least one answered problem, in aggregateCourses order.
 *
 * @param minInteractions - Inclusive minimum of answered problems.
 */
export function getCourseAccuracies(
	index: LearnerIndex,
	minInteractions = 0,
): CourseAccuracyResult[] {
	return aggregateCourses(index)
		.filter((a) => a.interactionCount >= minInteractions)
		.map((a) => ({
			courseSlug: a.courseSlug,
			course: a.course,
			accuracy: computeAccuracy(a),
			interactionCount: a.interactionCount,
			confidenceLevel: getConfidenceLevel(a.interactionCount),
			lastAttemptedAt: a.lastAttemptedAt,
		}));
}

/**
 * Chapters with medium or high confidence, split into weak areas (lowest
 * accuracy first) and solid areas (highest first); ties go to more answers,
 * then the most recent answer, then slugs. At most `limit` of each.
 *
 * @param courseSlug - Null for all courses.
 * @param limit - Maximum per list; a negative limit counts as 0.
 */
export function getMasteryInsights(
	index: LearnerIndex,
	courseSlug: string | null = null,
	limit = DEFAULT_MASTERY_INSIGHTS_LIMIT,
): MasteryInsightsResult {
	// Answered at least once (so accuracy is not null), and not LOW confidence.
	const confident = aggregateChapters(index, courseSlug).filter(
		(a) =>
			a.interactionCount > 0 &&
			getConfidenceLevel(a.interactionCount) !== "LOW",
	);
	const getAccuracy = (a: ChapterAggregate) => computeAccuracy(a) ?? 0;
	const weak = confident
		.filter((a) => getAccuracy(a) < WEAK_AREA_ACCURACY_THRESHOLD)
		.sort((a, b) =>
			compareKeys(
				[getAccuracy(a), ...toChapterTieBreak(a)],
				[getAccuracy(b), ...toChapterTieBreak(b)],
			),
		);
	const solid = confident
		.filter((a) => getAccuracy(a) >= SOLID_AREA_ACCURACY_THRESHOLD)
		.sort((a, b) =>
			compareKeys(
				[-getAccuracy(a), ...toChapterTieBreak(a)],
				[-getAccuracy(b), ...toChapterTieBreak(b)],
			),
		);
	const n = Math.max(0, limit);
	return {
		improvementSuggestions: weak.slice(0, n).map(toChapterAccuracyResult),
		strengthenSuggestions: solid.slice(0, n).map(toChapterAccuracyResult),
	};
}

/**
 * Chapters with HIGH confidence and accuracy at or above
 * COMFORT_ZONE_ACCURACY_THRESHOLD, highest accuracy first (ties as in
 * getMasteryInsights). At most `limit`.
 *
 * @param courseSlug - Null for all courses.
 * @param limit - A negative limit counts as 0.
 */
export function getComfortZone(
	index: LearnerIndex,
	courseSlug: string | null = null,
	limit = DEFAULT_MASTERY_INSIGHTS_LIMIT,
): ChapterAccuracyResult[] {
	const getAccuracy = (a: ChapterAggregate) => computeAccuracy(a) ?? 0;
	return aggregateChapters(index, courseSlug)
		.filter(
			(a) =>
				getConfidenceLevel(a.interactionCount) === "HIGH" &&
				getAccuracy(a) >= COMFORT_ZONE_ACCURACY_THRESHOLD,
		)
		.sort((a, b) =>
			compareKeys(
				[-getAccuracy(a), ...toChapterTieBreak(a)],
				[-getAccuracy(b), ...toChapterTieBreak(b)],
			),
		)
		.slice(0, Math.max(0, limit))
		.map(toChapterAccuracyResult);
}
