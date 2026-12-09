// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import type { GraphNode, GraphPayload } from "../../scrubber/graphTypes";
import { buildLearnerIndex } from "./learnerIndex";
import {
	createLocalTimeReader,
	daysBetween,
	getStudyRhythm,
	wilsonInterval,
} from "./rhythm";

type Event = {
	at: string;
	action?: string;
	correct?: boolean | null;
	course?: string;
	chapter?: string;
	/** Answers with the same problem are tries at it; none means its own problem. */
	problem?: string;
};

let n = 0;
function payload(events: Event[]): GraphPayload {
	const nodes: GraphNode[] = [{ id: "User:t", type: "User", properties: {} }];
	for (const e of events) {
		n++;
		nodes.push({
			id: `StudentActionEvent:e${n}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `e${n}`,
				action: e.action ?? "answered_solvable",
				answer_was_correct:
					(e.action ?? "answered_solvable") === "answered_solvable"
						? (e.correct ?? true)
						: null,
				created_at: e.at,
				course_slug: e.course ?? "logic",
				chapter_slug: e.chapter ?? "basics",
				...(e.problem && {
					content_slug: "lesson-1",
					problem_name: e.problem,
				}),
			},
		});
	}
	return {
		schema_version: "2.0.0",
		generated_at: "2026-11-01T00:00:00Z",
		nodes,
		edges: [],
	};
}

function repeat(count: number, event: Event): Event[] {
	return Array.from({ length: count }, () => event);
}

describe("createLocalTimeReader", () => {
	it("reads date, hour and ISO weekday in the given zone", () => {
		const { timeZone, read } = createLocalTimeReader("Europe/Berlin");
		expect(timeZone).toBe("Europe/Berlin");
		// 22:30 UTC on Sunday 2026-05-03 is 00:30 on Monday in Berlin (UTC+2).
		expect(read(Date.parse("2026-05-03T22:30:00Z"))).toEqual({
			date: "2026-05-04",
			hour: 0,
			weekday: 1,
		});
	});

	it("handles half-hour offsets", () => {
		const { read } = createLocalTimeReader("Asia/Kolkata");
		expect(read(Date.parse("2026-05-03T18:45:00Z")).hour).toBe(0);
		expect(read(Date.parse("2026-05-03T18:15:00Z")).hour).toBe(23);
	});

	it("falls back to the browser's zone for an unknown name", () => {
		const { timeZone } = createLocalTimeReader("Not/AZone");
		expect(timeZone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
	});
});

describe("wilsonInterval", () => {
	it("is null without answers and stays within 0 and 1", () => {
		expect(wilsonInterval(0, 0)).toBeNull();
		const [low, high] = wilsonInterval(10, 10) as [number, number];
		expect(high).toBe(1);
		expect(low).toBeGreaterThan(0.4);
		expect(low).toBeLessThan(1);
	});

	it("narrows as answers grow", () => {
		const [l1, h1] = wilsonInterval(8, 10) as [number, number];
		const [l2, h2] = wilsonInterval(80, 100) as [number, number];
		expect(h2 - l2).toBeLessThan(h1 - l1);
		expect(l2).toBeLessThan(0.8);
		expect(h2).toBeGreaterThan(0.8);
	});
});

describe("daysBetween", () => {
	it("counts whole days", () => {
		expect(daysBetween("2026-05-01", "2026-05-01")).toBe(0);
		expect(daysBetween("2026-02-27", "2026-03-02")).toBe(3);
	});
});

describe("getStudyRhythm", () => {
	it("is empty but well-shaped without events", () => {
		const r = getStudyRhythm(buildLearnerIndex(payload([])), {
			timeZone: "UTC",
		});
		expect(r.answeredCount).toBe(0);
		expect(r.accuracy).toBeNull();
		expect(r.days).toEqual([]);
		expect(r.hours).toHaveLength(24);
		expect(r.weekdays).toHaveLength(7);
		expect(r.hours.every((h) => h.standsOut === "NONE")).toBe(true);
		expect(r.firstDate).toBeNull();
	});

	it("tallies answers per local date, hour and weekday", () => {
		const index = buildLearnerIndex(
			payload([
				{ at: "2026-05-04T09:10:00Z", correct: true },
				{ at: "2026-05-04T09:50:00Z", correct: false },
				{ at: "2026-05-04T21:00:00Z", action: "started_lesson" },
				{ at: "2026-05-05T22:30:00Z", correct: true },
			]),
		);
		const utc = getStudyRhythm(index, { timeZone: "UTC" });
		expect(utc.timeZone).toBe("UTC");
		expect(utc.answeredCount).toBe(3);
		expect(utc.correctCount).toBe(2);
		expect(
			utc.days.map((d) => [d.date, d.answeredCount, d.otherActionCount]),
		).toEqual([
			["2026-05-04", 2, 1],
			["2026-05-05", 1, 0],
		]);
		expect(utc.hours[9]).toMatchObject({ answeredCount: 2, correctCount: 1 });
		expect(utc.hours[22].answeredCount).toBe(1);
		// 2026-05-04 is a Monday.
		expect(utc.weekdays[0]).toMatchObject({ weekday: 1, answeredCount: 2 });
		expect(utc.weekdays[1]).toMatchObject({ weekday: 2, answeredCount: 1 });

		// In Berlin the late answer moves to the next date and hour 0.
		const berlin = getStudyRhythm(index, { timeZone: "Europe/Berlin" });
		expect(berlin.days.map((d) => d.date)).toEqual([
			"2026-05-04",
			"2026-05-06",
		]);
		expect(berlin.hours[0].answeredCount).toBe(1);
		expect(berlin.hours[11].answeredCount).toBe(2);
	});

	it("counts every answer as activity but only first tries towards accuracy", () => {
		const index = buildLearnerIndex(
			payload([
				// Monday 09:00: missed on the first try, then retried twice.
				{ at: "2026-05-04T09:00:00Z", correct: false, problem: "hard" },
				{ at: "2026-05-04T09:01:00Z", correct: false, problem: "hard" },
				{ at: "2026-05-04T09:02:00Z", correct: true, problem: "easy" },
				// Tuesday 20:00: the retry that solved it, and nothing else.
				{ at: "2026-05-05T20:00:00Z", correct: true, problem: "hard" },
			]),
		);
		const r = getStudyRhythm(index, { timeZone: "UTC" });
		expect(r).toMatchObject({
			answeredCount: 4,
			firstTryCount: 2,
			correctCount: 1,
			accuracy: 0.5,
		});
		// The first try belongs to the hour it was made in; retries add
		// answers there, never tries.
		expect(r.hours[9]).toMatchObject({
			answeredCount: 3,
			firstTryCount: 2,
			correctCount: 1,
			accuracy: 0.5,
		});
		// A day of retries alone is active, with no accuracy of its own.
		expect(r.hours[20]).toMatchObject({
			answeredCount: 1,
			firstTryCount: 0,
			correctCount: 0,
			accuracy: null,
			accuracyLow: null,
			standsOut: "NONE",
		});
		expect(
			r.days.map((d) => [d.date, d.answeredCount, d.firstTryCount]),
		).toEqual([
			["2026-05-04", 3, 2],
			["2026-05-05", 1, 0],
		]);
		expect(r.weekdays[1]).toMatchObject({ answeredCount: 1, firstTryCount: 0 });
		expect(r.activeDayCount).toBe(2);
	});

	it("takes its evidence from first tries, not from answers", () => {
		const index = buildLearnerIndex(
			payload([
				// Four problems, each answered three times: 12 answers, thin evidence.
				...["a", "b", "c", "d"].flatMap((problem) =>
					repeat(3, { at: "2026-05-04T08:00:00Z", correct: false, problem }),
				),
				...repeat(40, { at: "2026-05-04T20:00:00Z", correct: true }),
			]),
		);
		const r = getStudyRhythm(index, { timeZone: "UTC" });
		expect(r.hours[8]).toMatchObject({
			answeredCount: 12,
			firstTryCount: 4,
			accuracy: 0,
			confidenceLevel: "LOW",
			standsOut: "NONE",
		});
		expect(r.accuracy).toBeCloseTo(40 / 44);
	});

	it("leaves a retry out of the range its first try was made before", () => {
		const index = buildLearnerIndex(
			payload([
				{ at: "2026-05-04T09:00:00Z", correct: false, problem: "hard" },
				{ at: "2026-05-10T09:00:00Z", correct: true, problem: "hard" },
				{ at: "2026-05-10T09:05:00Z", correct: false, problem: "new" },
			]),
		);
		const r = getStudyRhythm(index, { timeZone: "UTC", from: "2026-05-10" });
		expect(r).toMatchObject({
			answeredCount: 2,
			firstTryCount: 1,
			correctCount: 0,
			accuracy: 0,
		});
	});

	it("limits to one course", () => {
		const index = buildLearnerIndex(
			payload([
				{ at: "2026-05-04T09:00:00Z", course: "logic" },
				{ at: "2026-05-04T10:00:00Z", course: "algebra" },
				{ at: "2026-05-05T10:00:00Z", course: "algebra" },
			]),
		);
		const r = getStudyRhythm(index, { courseSlug: "algebra", timeZone: "UTC" });
		expect(r.courseSlug).toBe("algebra");
		expect(r.answeredCount).toBe(2);
		expect(r.activeDayCount).toBe(2);
		expect(r.hours[9].answeredCount).toBe(0);
	});

	it("flags only buckets whose interval excludes the average", () => {
		const index = buildLearnerIndex(
			payload([
				// Mornings: 40 of 40 right. Evenings: 10 of 40 right.
				...repeat(40, { at: "2026-05-04T08:00:00Z", correct: true }),
				...repeat(30, { at: "2026-05-04T20:00:00Z", correct: false }),
				...repeat(10, { at: "2026-05-04T20:30:00Z", correct: true }),
				// Thin evidence, all wrong: never flagged.
				...repeat(3, { at: "2026-05-04T03:00:00Z", correct: false }),
			]),
		);
		const r = getStudyRhythm(index, { timeZone: "UTC" });
		expect(r.hours[8].standsOut).toBe("ABOVE");
		expect(r.hours[20].standsOut).toBe("BELOW");
		expect(r.hours[3]).toMatchObject({
			confidenceLevel: "LOW",
			standsOut: "NONE",
		});
		expect(r.hours[12]).toMatchObject({ accuracy: null, accuracyLow: null });
	});

	it("does not flag a modest difference on few answers", () => {
		const index = buildLearnerIndex(
			payload([
				...repeat(9, { at: "2026-05-04T08:00:00Z", correct: true }),
				...repeat(1, { at: "2026-05-04T08:00:00Z", correct: false }),
				...repeat(7, { at: "2026-05-04T20:00:00Z", correct: true }),
				...repeat(3, { at: "2026-05-04T20:00:00Z", correct: false }),
			]),
		);
		const r = getStudyRhythm(index, { timeZone: "UTC" });
		expect(r.hours[8].standsOut).toBe("NONE");
		expect(r.hours[20].standsOut).toBe("NONE");
	});

	it("lists breaks of at least minBreakDays, longest first; opening content does not end a break", () => {
		const index = buildLearnerIndex(
			payload([
				{ at: "2026-05-01T10:00:00Z" },
				{ at: "2026-05-02T10:00:00Z" },
				// Only opened content: not a day of study
				{ at: "2026-05-06T10:00:00Z", action: "started_lesson" },
				{ at: "2026-05-10T10:00:00Z" },
				// 6 days off
				{ at: "2026-05-17T10:00:00Z" },
			]),
		);
		expect(getStudyRhythm(index, { timeZone: "UTC" }).breaks).toEqual([
			{ fromDate: "2026-05-02", toDate: "2026-05-10", days: 7 },
		]);
		expect(
			getStudyRhythm(index, { timeZone: "UTC", minBreakDays: 3 }).breaks.map(
				(b) => b.days,
			),
		).toEqual([7, 6]);
	});
});
