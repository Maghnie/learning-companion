// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * What the pages read: the analytics (analytics/) over the loaded export
 * (store.ts), computed in the render that asks and again whenever the data is
 * loaded, replaced or cleared. With nothing loaded, results are empty.
 */
import { useMemo, useSyncExternalStore } from "react";
import {
	type AccuracyTrendOptions,
	type AccuracyTrendResult,
	buildLearnerIndex,
	type Chapter,
	type ChapterAccuracyResult,
	type CourseAccuracyResult,
	type Enrollment,
	getAccuracyTrend,
	getChapterTrends,
	getComfortZone,
	getCourseAccuracies,
	getCourseCompletions,
	getMasteryInsights,
	getRetryOutcomes,
	getStudyRhythm,
	type LearnerIndex,
	type MasteryInsightsResult,
	type RetryOutcomesResult,
	type StudyRhythmOptions,
	type StudyRhythmResult,
	type ThenNowResult,
} from "./analytics";
import { setLearningGoal } from "./learningGoal";
import {
	clearExportData,
	type ExportData,
	getExportData,
	subscribeToExportData,
} from "./store";

/** Stands in for the index while no export is loaded, so empty results keep their shape. */
const EMPTY_INDEX = buildLearnerIndex({
	schema_version: "2.0.0",
	generated_at: new Date(0).toISOString(),
	nodes: [],
	edges: [],
});

/** An analysis' result, or the error it threw: one failing card must not take the page down. */
export type AnalyticsResult<T> =
	| { data: T; error: null }
	| { data: null; error: Error };

/** The loaded export, or null; re-renders when it is loaded, replaced or cleared. */
export function useExportData(): ExportData | null {
	return useSyncExternalStore(
		subscribeToExportData,
		getExportData,
		getExportData,
	);
}

function useAnalytics<T>(
	compute: (index: LearnerIndex) => T,
): AnalyticsResult<T> {
	const index = useExportData()?.index ?? EMPTY_INDEX;
	return useMemo(() => {
		try {
			return { data: compute(index), error: null };
		} catch (err) {
			return {
				data: null,
				error: err instanceof Error ? err : new Error(String(err)),
			};
		}
	}, [index, compute]);
}

export function useCourseCompletions(): AnalyticsResult<Enrollment[]> {
	return useAnalytics(getCourseCompletions);
}

/** Every course with at least one answer, whatever the evidence. */
export function useCourseAccuracies(): AnalyticsResult<CourseAccuracyResult[]> {
	return useAnalytics(getAllCourseAccuracies);
}

function getAllCourseAccuracies(index: LearnerIndex): CourseAccuracyResult[] {
	return getCourseAccuracies(index, 0);
}

/**
 * @param courseSlug - Null for all courses.
 * @param limit - Maximum per list; 5 when omitted.
 */
export function useMasteryInsights(
	courseSlug: string | null,
	limit?: number,
): AnalyticsResult<MasteryInsightsResult> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) =>
				getMasteryInsights(index, courseSlug, limit),
			[courseSlug, limit],
		),
	);
}

/** @param courseSlug - Null for all courses. */
export function useComfortZone(
	courseSlug: string | null,
	limit?: number,
): AnalyticsResult<ChapterAccuracyResult[]> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) => getComfortZone(index, courseSlug, limit),
			[courseSlug, limit],
		),
	);
}

export function useStudyRhythm({
	courseSlug = null,
	timeZone = null,
	from = null,
	to = null,
}: Omit<
	StudyRhythmOptions,
	"minBreakDays"
>): AnalyticsResult<StudyRhythmResult> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) =>
				getStudyRhythm(index, { courseSlug, timeZone, from, to }),
			[courseSlug, timeZone, from, to],
		),
	);
}

export function useAccuracyTrend({
	courseSlug = null,
	timeZone = null,
}: AccuracyTrendOptions): AnalyticsResult<AccuracyTrendResult> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) =>
				getAccuracyTrend(index, { courseSlug, timeZone }),
			[courseSlug, timeZone],
		),
	);
}

/** Then and now per chapter, for the chapters with enough problems. */
export function useChapterTrends({
	courseSlug = null,
	timeZone = null,
}: AccuracyTrendOptions): AnalyticsResult<Map<Chapter, ThenNowResult>> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) =>
				getChapterTrends(index, { courseSlug, timeZone }),
			[courseSlug, timeZone],
		),
	);
}

/** @param courseSlug - Null for all courses. */
export function useRetryOutcomes(
	courseSlug: string | null,
): AnalyticsResult<RetryOutcomesResult> {
	return useAnalytics(
		useMemo(
			() => (index: LearnerIndex) => getRetryOutcomes(index, courseSlug),
			[courseSlug],
		),
	);
}

/**
 * Clears the loaded export and, with it, the saved learning goal.
 *
 * @returns Whether there was data to clear.
 */
export function deleteExportData(): boolean {
	if (!clearExportData()) return false;
	setLearningGoal(null);
	return true;
}
