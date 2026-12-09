// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { setExportData } from "../../../data/store";
import { resetLocalStore } from "../../../data/testUtils";
import type { GraphEdge, GraphNode, GraphPayload } from "../../../scrubber";
import { CourseOverview } from "../CourseOverview";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { MasteryInsightsPanel } from "../MasteryInsightsPanel";
import { AccuracyTrend, trendRuns } from "./AccuracyTrend";
import { ActivityCalendar } from "./ActivityCalendar";
import { DailyAccuracyCalendar } from "./DailyAccuracyCalendar";
import { RetryOutcomes } from "./RetryOutcomes";
import { TimeOfDayClock } from "./TimeOfDayClock";

const S = DASHBOARD_STRINGS.INSIGHTS;
const USER = "User:insights";

/**
 * One course, "logic", times in UTC:
 * - Monday 2026-05-04, 08:00: 40 answers, all right.
 * - Wednesday 2026-05-06, 20:00: 40 answers, 10 right.
 * - Wednesday 2026-05-20: one wrong answer to "lonely-problem", never retried,
 *   after a 13-day break.
 * - "second-chance": wrong, then right on 2026-05-20.
 * - A lesson record with 4 problems, 1 solution viewed.
 * - Five enrollments, three of them at 10% or less.
 */
function buildPayload(): GraphPayload {
	const nodes: GraphNode[] = [{ id: USER, type: "User", properties: {} }];
	const edges: GraphEdge[] = [];
	let n = 0;
	const answer = (
		at: string,
		correct: boolean,
		problem = `p${n}`,
		chapter = "basics",
	) => {
		n++;
		nodes.push({
			id: `StudentActionEvent:e${n}`,
			type: "StudentActionEvent",
			properties: {
				student_action_id: `e${n}`,
				action: "answered_solvable",
				answer_was_correct: correct,
				created_at: at,
				course_slug: "logic",
				chapter_slug: chapter,
				content_slug: "lesson-1",
				problem_name: problem,
			},
		});
	};
	for (let i = 0; i < 40; i++)
		answer(`2026-05-04T08:${String(i).padStart(2, "0")}:00Z`, true);
	for (let i = 0; i < 40; i++)
		answer(`2026-05-06T20:${String(i).padStart(2, "0")}:00Z`, i < 10);
	answer("2026-05-06T21:00:00Z", false, "second-chance");
	answer("2026-05-20T09:00:00Z", true, "second-chance");
	answer("2026-05-20T09:10:00Z", false, "lonely-problem");

	nodes.push({
		id: "Lesson:1",
		type: "Lesson",
		properties: { lesson_info_id: 1 },
	});
	edges.push(
		{
			id: "PART_OF:Lesson:1",
			type: "PART_OF",
			source: "Lesson:1",
			target: "Chapter:logic/basics",
		},
		{
			id: `ATTEMPTED:${USER}:Lesson:1`,
			type: "ATTEMPTED",
			source: USER,
			target: "Lesson:1",
			properties: { problems_recorded: 4, solutions_viewed: 1 },
		},
	);

	const enrollments: [number, string, number][] = [
		[1, "logic", 100],
		[2, "algebra", 40],
		[3, "geometry", 5],
		[4, "physics", 2],
		[5, "chemistry", 10],
	];
	for (const [id, slug, percent] of enrollments) {
		nodes.push({
			id: `Course:${id}`,
			type: "Course",
			properties: { course_info_id: id, slug, name: slug },
		});
		edges.push({
			id: `ENROLLED_IN:${USER}:Course:${id}`,
			type: "ENROLLED_IN",
			source: USER,
			target: `Course:${id}`,
			properties: { percent_complete: percent },
		});
	}
	return {
		schema_version: "2.0.0",
		generated_at: "2026-11-01T00:00:00Z",
		nodes,
		edges,
	};
}

function load(payload: GraphPayload = buildPayload()) {
	setExportData({
		payload,
		filteredOutputs: [],
		unresolved: {
			courses: 0,
			lessons: 0,
			practiceSets: 0,
			answeredEvents: 0,
			conflicts: 0,
		},
	});
}

function renderWith(ui: ReactNode) {
	return render(<MemoryRouter>{ui}</MemoryRouter>);
}

afterEach(resetLocalStore);

describe("TimeOfDayClock", () => {
	it("asks its question and names the hours that stand out", async () => {
		load();
		renderWith(<TimeOfDayClock courseSlug="logic" timeZone="UTC" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.CLOCK_SECTION,
		});
		expect(
			within(section).getByRole("heading", { name: S.CLOCK_TITLE }),
		).toBeInTheDocument();
		expect(
			await within(section).findByText(S.CLOCK_ABOVE("08:00")),
		).toBeInTheDocument();
		expect(
			within(section).getByText(S.CLOCK_BELOW("20:00")),
		).toBeInTheDocument();
		// The time zone is stated once, at the top of the dashboard.
		expect(within(section).queryByText(/Times are in/)).not.toBeInTheDocument();
		expect(
			within(section).getByText(S.CLOCK_PROMPT_STANDOUT),
		).toBeInTheDocument();
		expect(within(section).getAllByRole("img")).toHaveLength(2);
	});

	it("shows the same hours as a table", async () => {
		load();
		renderWith(<TimeOfDayClock courseSlug="logic" timeZone="UTC" />);
		fireEvent.click(await screen.findByRole("button", { name: S.SHOW_TABLE }));
		const rows = screen.getAllByRole("row");
		expect(rows).toHaveLength(25);
		expect(within(rows[9]).getByText("08:00")).toBeInTheDocument();
		expect(within(rows[9]).getByText("Above")).toBeInTheDocument();
		fireEvent.click(screen.getByRole("button", { name: S.SHOW_CHART }));
		expect(screen.queryByRole("table")).not.toBeInTheDocument();
	});

	it("counts a retry as an answer, but accuracy by first tries alone", async () => {
		load();
		renderWith(<TimeOfDayClock courseSlug="logic" timeZone="UTC" />);
		fireEvent.click(await screen.findByRole("button", { name: S.SHOW_TABLE }));
		const headings = screen
			.getAllByRole("columnheader")
			.map((th) => th.textContent);
		expect(headings).toEqual([
			S.CLOCK_TABLE_HOUR,
			S.TABLE_ANSWERS,
			S.TABLE_FIRST_TRIES,
			S.TABLE_ACCURACY,
			S.TABLE_RANGE,
			S.TABLE_STANDS_OUT,
		]);
		// 09:00 holds the retry that solved "second-chance" and the first,
		// wrong, try at "lonely-problem": 2 answers, 1 first try, 0% right.
		const cells = within(screen.getAllByRole("row")[10])
			.getAllByRole("cell")
			.map((td) => td.textContent);
		expect(cells.slice(0, 4)).toEqual(["09:00", "2", "1", "0%"]);
		// 21:00 holds the first, wrong, try at "second-chance".
		const late = within(screen.getAllByRole("row")[22])
			.getAllByRole("cell")
			.map((td) => td.textContent);
		expect(late.slice(0, 4)).toEqual(["21:00", "1", "1", "0%"]);
	});

	it("says so when the course has no answers", async () => {
		load();
		renderWith(<TimeOfDayClock courseSlug="algebra" timeZone="UTC" />);
		expect(await screen.findByText(S.CLOCK_EMPTY)).toBeInTheDocument();
	});
});

describe("DailyAccuracyCalendar", () => {
	it("compares weekdays with the course average", async () => {
		load();
		renderWith(
			<DailyAccuracyCalendar
				courseSlug="logic"
				courseName="Logic"
				timeZone="UTC"
			/>,
		);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.DAILY_SECTION,
		});
		expect(
			await within(section).findByText(S.DAILY_ABOVE("Mondays")),
		).toBeInTheDocument();
		expect(
			within(section).getByText(S.DAILY_BELOW("Wednesdays")),
		).toBeInTheDocument();
		expect(within(section).getByText(S.DAILY_PROMPT)).toBeInTheDocument();
		expect(
			within(section).getByRole("heading", { name: S.DAILY_TITLE }),
		).toBeInTheDocument();
	});

	it("tells a day of retries from a day without answers", async () => {
		const payload = buildPayload();
		// The day after its first, wrong, try: "lonely-problem" solved on a retry.
		payload.nodes.push({
			id: "StudentActionEvent:retry",
			type: "StudentActionEvent",
			properties: {
				student_action_id: "retry",
				action: "answered_solvable",
				answer_was_correct: true,
				created_at: "2026-05-21T09:00:00Z",
				course_slug: "logic",
				chapter_slug: "basics",
				content_slug: "lesson-1",
				problem_name: "lonely-problem",
			},
		});
		load(payload);
		renderWith(<DailyAccuracyCalendar courseSlug="logic" timeZone="UTC" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.DAILY_SECTION,
		});
		fireEvent.change(await within(section).findByLabelText(S.RANGE_FROM), {
			target: { value: "2026-05-20" },
		});
		fireEvent.change(within(section).getByLabelText(S.RANGE_TO), {
			target: { value: "2026-05-22" },
		});
		const calendar = within(section).getByRole("img", { name: S.DAILY_TITLE });
		const tooltips = [
			...calendar.querySelectorAll('rect[fill="transparent"]'),
		].map((cell) => {
			fireEvent.pointerEnter(cell);
			return within(section).getByRole("tooltip").textContent;
		});
		// 20 May: the retry that solved "second-chance" is not a first try;
		// the wrong first try at "lonely-problem" is the day's only one.
		expect(tooltips).toEqual([
			expect.stringContaining(`20 May 2026${S.FIRST_TRIES(1)} · 0% right`),
			`21 May 2026 · ${S.DAILY_TOOLTIP_RETRIES}`,
			`22 May 2026 · ${S.DAILY_TOOLTIP_NONE}`,
		]);
	});

	it("charts a learner who has answered everything wrong", async () => {
		const payload = buildPayload();
		payload.nodes = payload.nodes.map((node) =>
			node.type === "StudentActionEvent"
				? {
						...node,
						properties: { ...node.properties, answer_was_correct: false },
					}
				: node,
		);
		load(payload);
		renderWith(<DailyAccuracyCalendar courseSlug="logic" timeZone="UTC" />);
		expect(
			await screen.findByText(S.DAILY_DESCRIPTION("0%"), { exact: false }),
		).toBeInTheDocument();
		expect(screen.queryByText(S.DAILY_EMPTY)).not.toBeInTheDocument();
	});
});

describe("RetryOutcomes", () => {
	it("sums up what happened after wrong first answers", async () => {
		load();
		renderWith(<RetryOutcomes courseSlug="logic" courseName="Logic" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.RETRY_SECTION,
		});
		// 30 evening misses and "lonely-problem" left; "second-chance" solved.
		expect(
			await within(section).findByText(S.RETRY_SUMMARY(32, 1, 1)),
		).toBeInTheDocument();
		// The bar shows only the misses.
		expect(within(section).getByRole("img")).toBeInTheDocument();
		expect(
			within(section).queryByText(/Right on the first try/),
		).not.toBeInTheDocument();
		expect(
			within(section).getByText(S.RETRY_SOLUTIONS(1, 4)),
		).toBeInTheDocument();
	});
});

describe("ActivityCalendar", () => {
	it("shows active days and the longest break", async () => {
		load();
		renderWith(<ActivityCalendar timeZone="UTC" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.ACTIVITY_SECTION,
		});
		fireEvent.click(
			await within(section).findByRole("button", { name: S.RANGE_ALL_TIME }),
		);
		expect(
			await within(section).findByText(S.ACTIVITY_SUMMARY(3, 17), {
				exact: false,
			}),
		).toBeInTheDocument();
		expect(
			within(section).getByText(
				S.ACTIVITY_BREAKS(S.ACTIVITY_BREAK(13, "6 May 2026", "20 May 2026")),
			),
		).toBeInTheDocument();
	});
});

describe("Calendar date range", () => {
	it("starts at the current year and can be changed", async () => {
		load();
		renderWith(<ActivityCalendar timeZone="UTC" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.ACTIVITY_SECTION,
		});
		const year = new Date().getUTCFullYear();
		expect(await within(section).findByLabelText(S.RANGE_FROM)).toHaveValue(
			`${year}-01-01`,
		);
		expect(within(section).getByLabelText(S.RANGE_TO)).toHaveValue(
			`${year}-12-31`,
		);
		// A range with nothing in it says where the data is.
		fireEvent.change(within(section).getByLabelText(S.RANGE_FROM), {
			target: { value: "2020-01-01" },
		});
		fireEvent.change(within(section).getByLabelText(S.RANGE_TO), {
			target: { value: "2020-12-31" },
		});
		expect(
			await within(section).findByText(
				S.RANGE_EMPTY("4 May 2026", "20 May 2026"),
			),
		).toBeInTheDocument();
		// From after to is read the other way round.
		fireEvent.change(within(section).getByLabelText(S.RANGE_TO), {
			target: { value: "2026-05-01" },
		});
		fireEvent.change(within(section).getByLabelText(S.RANGE_FROM), {
			target: { value: "2026-05-31" },
		});
		expect(within(section).getByLabelText(S.RANGE_FROM)).toHaveValue(
			"2026-05-01",
		);
		expect(within(section).getByLabelText(S.RANGE_TO)).toHaveValue(
			"2026-05-31",
		);
		// Counted from the first activity (4 May) to the end of the range.
		expect(
			await within(section).findByText(S.ACTIVITY_SUMMARY(3, 28)),
		).toBeInTheDocument();
	});
});

describe("AccuracyTrend", () => {
	/** `count` first tries in "logic", one minute apart from `at`. */
	const answers = (
		at: string,
		count: number,
		correct: (i: number) => boolean,
	) =>
		Array.from({ length: count }, (_, i): GraphNode => {
			const id = `trend-${at}-${i}`;
			return {
				id: `StudentActionEvent:${id}`,
				type: "StudentActionEvent",
				properties: {
					student_action_id: id,
					action: "answered_solvable",
					answer_was_correct: correct(i),
					created_at: new Date(Date.parse(at) + i * 60_000).toISOString(),
					course_slug: "logic",
					chapter_slug: "basics",
					content_slug: "lesson-1",
					problem_name: id,
				},
			};
		});

	it("charts accuracy by week, compares then and now, and asks about it", async () => {
		load();
		renderWith(
			<AccuracyTrend courseSlug="logic" courseName="Logic" timeZone="UTC" />,
		);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.TREND_SECTION,
		});
		expect(
			within(section).getByRole("heading", { name: S.TREND_TITLE }),
		).toBeInTheDocument();
		// 82 first tries, 50 right: 81 in the week of 4 May, 1 on 20 May. The
		// retry that solved "second-chance" on 20 May is not a first try.
		expect(
			within(section).getByText(
				S.TREND_DESCRIPTION(S.TREND_PERIOD.week, "61%"),
				{ exact: false },
			),
		).toBeInTheDocument();
		expect(within(section).getByText(S.TREND_HARDER, { exact: false }));
		// Halves of 41: Monday's 40 and Wednesday's first, all right, against
		// the rest of Wednesday (9 of 39 right) and two wrong first tries.
		expect(
			within(section).getByText(
				S.TREND_THEN(41, "4 May 2026", "6 May 2026", "100%"),
			),
		).toBeInTheDocument();
		expect(
			within(section).getByText(
				S.TREND_NOW(41, "6 May 2026", "20 May 2026", "22%"),
			),
		).toBeInTheDocument();
		expect(within(section).getByText(S.TREND_DOWN)).toBeInTheDocument();
		expect(within(section).getByText(S.TREND_PROMPT_DOWN)).toBeInTheDocument();

		// One hover target per week, the empty week of 11 May included.
		const weeks = section.querySelectorAll("rect[data-period]");
		expect([...weeks].map((w) => w.getAttribute("data-period"))).toEqual([
			"2026-05-04",
			"2026-05-11",
			"2026-05-18",
		]);
		fireEvent.pointerEnter(weeks[1]);
		expect(within(section).getByRole("tooltip")).toHaveTextContent(
			`${S.TREND_WEEK_OF("11 May 2026")}${S.TREND_TOOLTIP_NONE}`,
		);
		fireEvent.pointerEnter(weeks[2]);
		expect(within(section).getByRole("tooltip")).toHaveTextContent(
			`${S.FIRST_TRIES(1)} · 0% right`,
		);
		expect(within(section).getByRole("tooltip")).toHaveTextContent(
			S.TOOLTIP_THIN,
		);
		fireEvent.pointerLeave(weeks[2]);
		expect(within(section).queryByRole("tooltip")).not.toBeInTheDocument();

		fireEvent.click(
			within(section).getByRole("button", { name: S.SHOW_TABLE }),
		);
		const rows = within(section).getAllByRole("row");
		const cells = rows.map((r) =>
			within(r)
				.queryAllByRole("cell")
				.slice(0, 3)
				.map((c) => c.textContent),
		);
		expect(cells).toEqual([
			[],
			["Week of 4 May 2026", "81", "62%"],
			["Week of 11 May 2026", "0", "–"],
			["Week of 18 May 2026", "1", "0%"],
		]);
	});

	it("says it is too early to compare with few problems, and asks nothing yet", async () => {
		const payload = buildPayload();
		payload.nodes = [
			...payload.nodes.filter((n) => n.type !== "StudentActionEvent"),
			...answers("2026-05-04T08:00:00Z", 12, () => true),
		];
		load(payload);
		renderWith(<AccuracyTrend courseSlug={null} timeZone="UTC" />);
		const section = await screen.findByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.TREND_SECTION,
		});
		expect(
			within(section).getByText(S.ALL_COURSES_COMPARE, { exact: false }),
		).toBeInTheDocument();
		expect(
			within(section).getByText(S.TREND_TOO_EARLY(20)),
		).toBeInTheDocument();
		for (const p of [
			S.TREND_PROMPT_UP,
			S.TREND_PROMPT_DOWN,
			S.TREND_PROMPT_NONE,
		])
			expect(within(section).queryByText(p)).not.toBeInTheDocument();
	});

	it("names a rise and a steady course, by month for a long history", async () => {
		const rising = buildPayload();
		rising.nodes = [
			...rising.nodes.filter((n) => n.type !== "StudentActionEvent"),
			...answers("2026-01-05T08:00:00Z", 20, () => false),
			...answers("2026-06-01T08:00:00Z", 20, () => true),
		];
		load(rising);
		const { unmount } = renderWith(
			<AccuracyTrend courseSlug="logic" courseName="Logic" timeZone="UTC" />,
		);
		expect(await screen.findByText(S.TREND_UP)).toBeInTheDocument();
		expect(screen.getByText(S.TREND_PROMPT_UP)).toBeInTheDocument();
		expect(
			screen.getByText(S.TREND_DESCRIPTION(S.TREND_PERIOD.month, "50%"), {
				exact: false,
			}),
		).toBeInTheDocument();
		// January to June, the empty months included.
		expect(document.querySelectorAll("rect[data-period]").length).toBe(6);
		unmount();

		const steady = buildPayload();
		steady.nodes = [
			...steady.nodes.filter((n) => n.type !== "StudentActionEvent"),
			...answers("2026-05-04T08:00:00Z", 40, (i) => i % 2 === 0),
		];
		load(steady);
		renderWith(<AccuracyTrend courseSlug="logic" timeZone="UTC" />);
		expect(await screen.findByText(S.TREND_NONE)).toBeInTheDocument();
		expect(screen.getByText(S.TREND_PROMPT_NONE)).toBeInTheDocument();
	});

	it("says so when the course has no answers", async () => {
		load();
		renderWith(<AccuracyTrend courseSlug="algebra" timeZone="UTC" />);
		expect(await screen.findByText(S.TREND_EMPTY)).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: S.SHOW_TABLE })).toBeNull();
	});

	it("joins only periods with enough evidence, and breaks at an empty one", () => {
		const period = (firstTryCount: number) => ({
			start: "",
			end: "",
			firstTryCount,
			correctCount: 0,
			accuracy: firstTryCount === 0 ? null : 0,
			accuracyLow: null,
			accuracyHigh: null,
			confidenceLevel: (firstTryCount === 0
				? "LOW"
				: firstTryCount < 5
					? "LOW"
					: "HIGH") as "LOW" | "HIGH",
		});
		expect(trendRuns([10, 2, 10, 0, 10, 10, 3].map(period))).toEqual([
			[0, 2],
			[4, 5],
		]);
		expect(trendRuns([0, 0].map(period))).toEqual([]);
	});
});

describe("CourseOverview", () => {
	it("asks about courses barely started", async () => {
		load();
		renderWith(<CourseOverview />);
		expect(
			await screen.findByText(
				DASHBOARD_STRINGS.COURSE_BARELY_STARTED(3, 5, 10),
			),
		).toBeInTheDocument();
		expect(
			screen.getByRole("heading", {
				name: DASHBOARD_STRINGS.COURSE_OVERVIEW_TITLE,
			}),
		).toBeInTheDocument();
	});
});

describe("MasteryInsightsPanel then and now", () => {
	it("shows each level's then and now and its last answer, and marks a weak one that went better lately", async () => {
		const payload = buildPayload();
		// "turning": 10 problems; the earlier half 0 of 5 right, the later 4 of 5.
		for (let i = 0; i < 10; i++)
			payload.nodes.push({
				id: `StudentActionEvent:turning${i}`,
				type: "StudentActionEvent",
				properties: {
					student_action_id: `turning${String(i).padStart(2, "0")}`,
					action: "answered_solvable",
					answer_was_correct: i >= 6,
					created_at: `2026-05-${String(10 + i).padStart(2, "0")}T10:00:00Z`,
					course_slug: "logic",
					chapter_slug: "turning",
					content_slug: "lesson-2",
					problem_name: `turning-${i}`,
				},
			});
		load(payload);
		renderWith(
			<MasteryInsightsPanel
				courseSlug="logic"
				courseName="Logic"
				timeZone="UTC"
			/>,
		);
		const turning = (await screen.findByText("Turning")).closest("li");
		expect(turning).not.toBeNull();
		const row = within(turning as HTMLElement);
		expect(
			row.getByText(DASHBOARD_STRINGS.BETTER_LATELY_BADGE),
		).toBeInTheDocument();
		expect(
			row.getByText(DASHBOARD_STRINGS.THEN_NOW("0%", "80%")),
		).toBeInTheDocument();
		expect(
			row.getByText(DASHBOARD_STRINGS.LAST_ANSWERED("19 May 2026")),
		).toBeInTheDocument();
		expect(
			screen.getByText(DASHBOARD_STRINGS.BETTER_LATELY_NOTE),
		).toBeInTheDocument();

		// "basics": 82 problems, its later half worse: no badge.
		const basics = within(
			screen.getByText("Basics").closest("li") as HTMLElement,
		);
		expect(
			basics.getByText(DASHBOARD_STRINGS.THEN_NOW("100%", "22%")),
		).toBeInTheDocument();
		expect(
			basics.queryByText(DASHBOARD_STRINGS.BETTER_LATELY_BADGE),
		).not.toBeInTheDocument();
	});
});

describe("MasteryInsightsPanel comfort zone", () => {
	it("marks solid chapters where nearly everything is right", async () => {
		const payload = buildPayload();
		// A second chapter: 20 of 20 right.
		for (let i = 0; i < 20; i++)
			payload.nodes.push({
				id: `StudentActionEvent:easy${i}`,
				type: "StudentActionEvent",
				properties: {
					student_action_id: `easy${i}`,
					action: "answered_solvable",
					answer_was_correct: true,
					created_at: "2026-05-21T10:00:00Z",
					course_slug: "logic",
					chapter_slug: "warm-up",
				},
			});
		load(payload);
		renderWith(<MasteryInsightsPanel courseSlug="logic" courseName="Logic" />);
		expect(
			await screen.findByText(DASHBOARD_STRINGS.COMFORT_ZONE_BADGE),
		).toBeInTheDocument();
		expect(
			screen.getByText(DASHBOARD_STRINGS.COMFORT_ZONE_NOTE),
		).toBeInTheDocument();
	});
});
