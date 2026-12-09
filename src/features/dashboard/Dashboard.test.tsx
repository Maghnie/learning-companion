// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type LearningGoal, setLearningGoal } from "../../data/learningGoal";
import { loadDashboardScenario, resetLocalStore } from "../../data/testUtils";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { DashboardPage } from "./index";

function TestRouter({
	children,
	initialEntries = ["/dashboard"],
}: {
	children: ReactNode;
	initialEntries?: string[];
}) {
	return (
		<MemoryRouter initialEntries={initialEntries}>{children}</MemoryRouter>
	);
}

function LocationSearch() {
	return <output data-testid="location-search">{useLocation().search}</output>;
}

function getInsightsSection() {
	return screen.getByRole("region", {
		name: DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION,
	});
}

function getCoursePicker() {
	return screen.getByRole("combobox", {
		name: DASHBOARD_STRINGS.COURSE_PICKER_LABEL,
	});
}

beforeEach(loadDashboardScenario);
afterEach(resetLocalStore);

describe("Dashboard Components & Scaffolding", () => {
	it("renders DashboardPage full layout structure", async () => {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);
		expect(
			screen.getByRole("heading", {
				level: 1,
				name: DASHBOARD_STRINGS.PAGE_TITLE,
			}),
		).toBeInTheDocument();

		await waitFor(() => {
			expect(
				within(getInsightsSection()).getByText(
					"Periodic Functions · Trigonometric Functions",
				),
			).toBeInTheDocument();
		});
	});

	it("starts with all courses, then lists courses by answered problems", async () => {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);

		const picker = await screen.findByRole("combobox", {
			name: DASHBOARD_STRINGS.COURSE_PICKER_LABEL,
		});
		expect(picker).toHaveValue("");
		expect(
			within(picker)
				.getAllByRole("option")
				.map((o) => o.getAttribute("value")),
		).toEqual(["", "trigonometric-functions", "puzzle-science"]);

		// Levels of the courses, each labelled with its course.
		await waitFor(() => {
			expect(
				within(getInsightsSection()).getByText(
					"Periodic Functions · Trigonometric Functions",
				),
			).toBeInTheDocument();
		});
		expect(
			within(getInsightsSection()).getByText(
				DASHBOARD_STRINGS.COURSE_PICKER_ALL,
			),
		).toBeInTheDocument();
	});

	it("puts the course picker above every section", async () => {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);
		const picker = screen.getByRole("region", {
			name: DASHBOARD_STRINGS.ARIA.COURSE_PICKER,
		});
		for (const name of [
			DASHBOARD_STRINGS.ARIA.COURSE_SECTION,
			DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION,
			DASHBOARD_STRINGS.ARIA.TREND_SECTION,
			DASHBOARD_STRINGS.ARIA.ACTIVITY_SECTION,
			DASHBOARD_STRINGS.ARIA.CLOCK_SECTION,
			DASHBOARD_STRINGS.ARIA.DAILY_SECTION,
			DASHBOARD_STRINGS.ARIA.RETRY_SECTION,
		])
			expect(
				picker.compareDocumentPosition(screen.getByRole("region", { name })) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
	});

	it("states the time zone once, at the top", async () => {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);
		getCoursePicker();
		expect(screen.getAllByText(/^Times are in /)).toHaveLength(1);
	});

	it("links every section heading to itself", async () => {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);
		getCoursePicker();
		const link = await screen.findByRole("link", {
			name: DASHBOARD_STRINGS.LINK_TO_SECTION(
				DASHBOARD_STRINGS.INSIGHTS.CLOCK_TITLE,
			),
		});
		expect(link).toHaveAttribute("href", "#time-of-day");
		expect(document.getElementById("time-of-day")).toHaveTextContent(
			DASHBOARD_STRINGS.INSIGHTS.CLOCK_TITLE,
		);
	});

	it("switching course updates chapters and insights and ?course=", async () => {
		render(
			<TestRouter>
				<DashboardPage />
				<LocationSearch />
			</TestRouter>,
		);

		await waitFor(() => {
			expect(
				within(getInsightsSection()).getByText(
					"Periodic Functions · Trigonometric Functions",
				),
			).toBeInTheDocument();
		});

		fireEvent.change(getCoursePicker(), {
			target: { value: "puzzle-science" },
		});

		await waitFor(() => {
			expect(
				within(getInsightsSection()).getByText("General"),
			).toBeInTheDocument();
		});
		expect(
			within(getInsightsSection()).getByText("Scientific Thinking"),
		).toBeInTheDocument();
		expect(screen.getByTestId("location-search")).toHaveTextContent(
			"?course=puzzle-science",
		);
	});

	it("restores the selected course from the ?course= URL param", async () => {
		render(
			<TestRouter initialEntries={["/dashboard?course=puzzle-science"]}>
				<DashboardPage />
			</TestRouter>,
		);

		await waitFor(() => {
			expect(getCoursePicker()).toHaveValue("puzzle-science");
		});
		await waitFor(() => {
			expect(
				within(getInsightsSection()).getByText("General"),
			).toBeInTheDocument();
		});
	});

	it("falls back to all courses when ?course= names an unknown course", async () => {
		render(
			<TestRouter initialEntries={["/dashboard?course=no-such-course"]}>
				<DashboardPage />
			</TestRouter>,
		);

		await waitFor(() => {
			expect(getCoursePicker()).toHaveValue("");
		});
	});

	it("shows the no-data message and no picker when no course has answered problems", async () => {
		resetLocalStore();

		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);

		expect(
			await screen.findByText(DASHBOARD_STRINGS.NO_DATA_MESSAGE),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: DASHBOARD_STRINGS.NO_DATA_LINK }),
		).toHaveAttribute("href", "/load");
		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("region", {
				name: DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION,
			}),
		).not.toBeInTheDocument();
	});
});

describe("DashboardPage order by learning goal", () => {
	const {
		COURSE_SECTION,
		INSIGHTS_SECTION,
		TREND_SECTION,
		ACTIVITY_SECTION,
		CLOCK_SECTION,
		DAILY_SECTION,
		RETRY_SECTION,
	} = DASHBOARD_STRINGS.ARIA;

	/** The dashboard's seven main sections, in document order. */
	async function renderSectionOrder() {
		render(
			<TestRouter>
				<DashboardPage />
			</TestRouter>,
		);
		await screen.findByRole("region", { name: INSIGHTS_SECTION });
		const names = [
			COURSE_SECTION,
			INSIGHTS_SECTION,
			TREND_SECTION,
			ACTIVITY_SECTION,
			CLOCK_SECTION,
			DAILY_SECTION,
			RETRY_SECTION,
		];
		const sections = names.map((name) => screen.getByRole("region", { name }));
		return [...sections]
			.sort((a, b) =>
				a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
					? -1
					: 1,
			)
			.map((section) => names[sections.indexOf(section)]);
	}

	const finishOrder = [
		COURSE_SECTION,
		INSIGHTS_SECTION,
		TREND_SECTION,
		ACTIVITY_SECTION,
		CLOCK_SECTION,
		DAILY_SECTION,
		RETRY_SECTION,
	];
	it.each<[LearningGoal | null, string[]]>([
		[null, finishOrder],
		[
			"consistency",
			[
				ACTIVITY_SECTION,
				DAILY_SECTION,
				RETRY_SECTION,
				COURSE_SECTION,
				INSIGHTS_SECTION,
				TREND_SECTION,
				CLOCK_SECTION,
			],
		],
		["finish", finishOrder],
		[
			"temporal",
			[
				CLOCK_SECTION,
				TREND_SECTION,
				ACTIVITY_SECTION,
				DAILY_SECTION,
				COURSE_SECTION,
				INSIGHTS_SECTION,
				RETRY_SECTION,
			],
		],
	])("goal %s shows %j", async (goal, order) => {
		setLearningGoal(goal);
		expect(await renderSectionOrder()).toEqual(order);
	});
});
