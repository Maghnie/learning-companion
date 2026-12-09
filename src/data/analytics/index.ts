// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Learner analytics computed in the browser from a scrubbed payload: build a
 * LearnerIndex once, then query it.
 */
export type { ConfidenceLevel } from "./accuracy";
export {
	buildLearnerIndex,
	type Chapter,
	type Course,
	type Enrollment,
	type LearnerIndex,
} from "./learnerIndex";
export {
	type ChapterAccuracyResult,
	type CourseAccuracyResult,
	getComfortZone,
	getCourseAccuracies,
	getCourseCompletions,
	getMasteryInsights,
	type MasteryInsightsResult,
} from "./queries";
export {
	getRetryOutcomes,
	type RetryOutcomesResult,
} from "./retries";
export {
	getStudyRhythm,
	type StudyRhythmOptions,
	type StudyRhythmResult,
} from "./rhythm";
export {
	type AccuracyTrendOptions,
	type AccuracyTrendResult,
	getAccuracyTrend,
	getChapterTrends,
	isBetterLately,
	type ThenNowResult,
} from "./trend";
