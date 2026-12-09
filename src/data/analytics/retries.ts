// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * What the learner does after a wrong answer. A problem is one
 * (course, content, problem name: toProblemKey); its answered_solvable
 * events in time order are its tries. A first-try miss is a problem whose
 * first answer was wrong; it was then solved on retry, retried without
 * success, or left.
 *
 * `tries_made` is not used: what it counts is not documented, and the
 * sequence of answer events already shows every retry the export recorded.
 *
 * Also how often the learner opened a solution, from the lesson and
 * practice set progress records (ProblemProgress).
 */

import {
	ANSWERED_ACTION,
	compareByTime,
	type LearnerIndex,
	type StudentActionEvent,
	toProblemKey,
} from "./learnerIndex";

export interface RetryOutcomesResult {
	courseSlug: string | null;
	/** Distinct problems answered at least once. */
	problemCount: number;
	firstTryMissCount: number;
	solvedOnRetryCount: number;
	retriedUnsolvedCount: number;
	notRetriedCount: number;
	problemsRecorded: number;
	solutionsViewed: number;
}

/** @param courseSlug - Null for all courses. */
export function getRetryOutcomes(
	index: LearnerIndex,
	courseSlug: string | null = null,
): RetryOutcomesResult {
	const problems = new Map<string, StudentActionEvent[]>();
	for (const event of index.events) {
		if (event.action !== ANSWERED_ACTION || event.answerWasCorrect === null)
			continue;
		if (courseSlug !== null && event.courseSlug !== courseSlug) continue;
		const key = toProblemKey(event);
		if (key === null) continue;
		const tries = problems.get(key);
		if (tries) tries.push(event);
		else problems.set(key, [event]);
	}

	let firstTryMissCount = 0;
	let solvedOnRetryCount = 0;
	let retriedUnsolvedCount = 0;
	let notRetriedCount = 0;
	for (const tries of problems.values()) {
		tries.sort(compareByTime);
		if (tries[0].answerWasCorrect) continue;
		firstTryMissCount++;
		if (tries.length === 1) notRetriedCount++;
		else if (tries.slice(1).some((t) => t.answerWasCorrect))
			solvedOnRetryCount++;
		else retriedUnsolvedCount++;
	}

	let problemsRecorded = 0;
	let solutionsViewed = 0;
	for (const progress of index.problemProgress) {
		if (courseSlug !== null && progress.chapter?.courseSlug !== courseSlug)
			continue;
		problemsRecorded += progress.problemsRecorded;
		solutionsViewed += progress.solutionsViewed;
	}

	return {
		courseSlug,
		problemCount: problems.size,
		firstTryMissCount,
		solvedOnRetryCount,
		retriedUnsolvedCount,
		notRetriedCount,
		problemsRecorded,
		solutionsViewed,
	};
}
