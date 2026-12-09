// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import type {
	GraphEdge,
	GraphNode,
	GraphPayload,
} from "../../scrubber/graphTypes";
import { buildLearnerIndex } from "./learnerIndex";
import { getRetryOutcomes } from "./retries";

type Answer = [
	problem: string,
	minute: number,
	correct: boolean,
	course?: string,
];

function payload(answers: Answer[], edges: GraphEdge[] = []): GraphPayload {
	const nodes: GraphNode[] = [{ id: "User:t", type: "User", properties: {} }];
	answers.forEach(([problem, minute, correct, course = "logic"], i) => {
		nodes.push({
			id: `StudentActionEvent:e${i}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `e${i}`,
				action: "answered_solvable",
				answer_was_correct: correct,
				created_at: new Date(
					Date.parse("2026-05-04T09:00:00Z") + minute * 60_000,
				).toISOString(),
				course_slug: course,
				chapter_slug: "basics",
				content_slug: "lesson-1",
				problem_name: problem,
			},
		});
	});
	return {
		schema_version: "2.0.0",
		generated_at: "2026-11-01T00:00:00Z",
		nodes,
		edges,
	};
}

describe("getRetryOutcomes", () => {
	it("sorts first-try misses into solved, unsolved and not retried", () => {
		const index = buildLearnerIndex(
			payload([
				["right-away", 0, true],
				["solved-later", 1, false],
				["solved-later", 2, false],
				["solved-later", 3, true],
				["kept-missing", 4, false],
				["kept-missing", 5, false],
				["left-early", 6, false],
				["left-late", 9, false],
				// A right answer then a wrong one is not a first-try miss.
				["slipped", 7, true],
				["slipped", 8, false],
			]),
		);
		expect(getRetryOutcomes(index)).toMatchObject({
			courseSlug: null,
			problemCount: 6,
			firstTryMissCount: 4,
			solvedOnRetryCount: 1,
			retriedUnsolvedCount: 1,
			notRetriedCount: 2,
		});
	});

	it("orders tries by time, not by payload order", () => {
		const index = buildLearnerIndex(
			payload([
				["p", 5, true],
				["p", 1, false],
			]),
		);
		expect(getRetryOutcomes(index).solvedOnRetryCount).toBe(1);
	});

	it("limits to one course", () => {
		const index = buildLearnerIndex(
			payload([
				["p", 0, false, "logic"],
				["p", 1, false, "algebra"],
				["p", 2, true, "algebra"],
			]),
		);
		expect(getRetryOutcomes(index, "algebra")).toMatchObject({
			problemCount: 1,
			solvedOnRetryCount: 1,
			notRetriedCount: 0,
		});
	});

	it("sums solutions viewed from lesson and practice progress", () => {
		const base = payload([]);
		base.nodes.push(
			{ id: "Lesson:1", type: "Lesson", properties: { lesson_info_id: 1 } },
			{
				id: "PracticeSet:2",
				type: "PracticeSet",
				properties: { practice_set_id: 2 },
			},
		);
		base.edges.push(
			{
				id: "PART_OF:Lesson:1",
				type: "PART_OF",
				source: "Lesson:1",
				target: "Chapter:logic/basics",
			},
			{
				id: "ATTEMPTED:User:t:Lesson:1",
				type: "ATTEMPTED",
				source: "User:t",
				target: "Lesson:1",
				properties: { problems_recorded: 4, solutions_viewed: 1 },
			},
			{
				id: "PRACTICED:User:t:PracticeSet:2",
				type: "PRACTICED",
				source: "User:t",
				target: "PracticeSet:2",
				properties: { problems_recorded: 6, solutions_viewed: 2 },
			},
		);
		const index = buildLearnerIndex(base);
		expect(getRetryOutcomes(index)).toMatchObject({
			problemsRecorded: 10,
			solutionsViewed: 3,
		});
		// The practice set has no chapter, so only the lesson counts here.
		expect(getRetryOutcomes(index, "logic")).toMatchObject({
			problemsRecorded: 4,
			solutionsViewed: 1,
		});
	});
});
