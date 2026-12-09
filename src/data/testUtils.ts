// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Test helpers: the store loaded with the sample payload, the dashboard
 * scenario, or nothing.
 */
import { cleanup } from "@testing-library/react";
import payload from "../../fixtures/contracts/graph-payload-2.0.0.sample.json" with {
	type: "json",
};
import type { GraphEdge, GraphNode, GraphPayload } from "../scrubber";
import { setLearningGoal } from "./learningGoal";
import { clearExportData, setExportData } from "./store";

const NO_UNRESOLVED = {
	courses: 0,
	lessons: 0,
	practiceSets: 0,
	answeredEvents: 0,
	conflicts: 0,
};

/** Loads the scrubbed sample export, as "Analyze" does after a load. */
export function loadSampleExport(): void {
	loadPayload(payload as GraphPayload);
}

/**
 * A learner whose dashboard shows every state: three enrollments (one
 * completed), and chapters at HIGH, MEDIUM and LOW confidence and with no
 * answers.
 *
 * | chapter                                  | answered | correct |
 * |------------------------------------------|----------|---------|
 * | trigonometric-functions/periodic-functions | 11     | 10      |
 * | puzzle-science/none ("General")          | 6        | 3       |
 * | trigonometric-functions/unit-circle      | 3        | 2       |
 * | trigonometric-functions/radians          | 0 (started_lesson only) |
 */
export function buildDashboardScenarioPayload(): GraphPayload {
	const user = "User:dashboard-scenario";
	const nodes: GraphNode[] = [{ id: user, type: "User", properties: {} }];
	const edges: GraphEdge[] = [];
	const courses = [
		[
			2928,
			24430,
			"Trigonometric Functions",
			"trigonometric-functions",
			35,
			"2026-07-31T13:22:15Z",
			"2026-08-05T09:10:00Z",
		],
		[
			1450,
			9021,
			"Proportional Relationships",
			"proportional-relationships",
			100,
			"2026-07-20T08:00:00Z",
			"2026-07-25T19:45:00Z",
		],
		[
			134,
			5011,
			"Scientific Thinking",
			"puzzle-science",
			4,
			"2026-08-01T07:05:00Z",
			"2026-08-01T07:12:00Z",
		],
	] as const;
	for (const [
		id,
		version,
		name,
		slug,
		percent,
		started,
		lastActive,
	] of courses) {
		nodes.push({
			id: `Course:${id}`,
			type: "Course",
			properties: {
				course_info_id: id,
				course_version_id: version,
				name,
				slug,
			},
		});
		edges.push({
			id: `ENROLLED_IN:${id}`,
			type: "ENROLLED_IN",
			source: user,
			target: `Course:${id}`,
			properties: {
				percent_complete: percent,
				started_ts: started,
				last_active_ts: lastActive,
			},
		});
	}
	let n = 0;
	const addEvent = (
		key: string,
		action: string,
		at: string,
		correct: boolean | null,
	) => {
		const [course_slug, chapter_slug] = key.split("/");
		n += 1;
		nodes.push({
			id: `StudentActionEvent:sae-${n}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `sae-${n}`,
				action,
				course_slug,
				chapter_slug,
				answer_was_correct: correct,
				created_at: at,
			},
		});
	};
	// Answers at `last` and one minute apart before it, the last one correct.
	const addAnswers = (
		key: string,
		answered: number,
		correct: number,
		last: string,
	) => {
		for (let i = answered - 1; i >= 0; i--)
			addEvent(
				key,
				"answered_solvable",
				new Date(Date.parse(last) - i * 60_000).toISOString(),
				answered - 1 - i >= answered - correct,
			);
	};
	addAnswers(
		"trigonometric-functions/periodic-functions",
		11,
		10,
		"2026-08-05T09:10:00Z",
	);
	addAnswers("puzzle-science/none", 6, 3, "2026-08-01T07:12:00Z");
	addAnswers(
		"trigonometric-functions/unit-circle",
		3,
		2,
		"2026-08-03T10:00:00Z",
	);
	addEvent(
		"trigonometric-functions/radians",
		"started_lesson",
		"2026-08-04T08:00:00Z",
		null,
	);
	return {
		schema_version: "2.0.0",
		generated_at: "2026-08-05T10:00:00Z",
		nodes,
		edges,
	};
}

/** Loads `payload`, as "Analyze" does after a load. */
export function loadPayload(payload: GraphPayload): void {
	setExportData({ payload, filteredOutputs: [], unresolved: NO_UNRESOLVED });
}

/** Loads buildDashboardScenarioPayload(). */
export function loadDashboardScenario(): void {
	loadPayload(buildDashboardScenarioPayload());
}

/**
 * Empties the store; call after each test that loads data or sets a goal.
 * Unmounts what the test rendered first: Testing Library's own cleanup runs
 * after the test file's afterEach hooks, so a component still on screen
 * would re-render to the emptied store outside act().
 */
export function resetLocalStore(): void {
	cleanup();
	clearExportData();
	setLearningGoal(null);
}
