// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { act, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
	loadDashboardScenario,
	loadPayload,
	resetLocalStore,
} from "../../data/testUtils";
import { CourseOverview } from "./CourseOverview";
import { DASHBOARD_STRINGS } from "./dashboard-strings";

beforeEach(loadDashboardScenario);
afterEach(resetLocalStore);

describe("CourseOverview Component", () => {
	it("renders course list correctly from fixture data", async () => {
		render(<CourseOverview />, { wrapper: MemoryRouter });

		await waitFor(() => {
			expect(screen.getByText("Trigonometric Functions")).toBeInTheDocument();
		});

		expect(screen.getByText("Proportional Relationships")).toBeInTheDocument();
		expect(screen.getByText("Scientific Thinking")).toBeInTheDocument();

		expect(screen.getByText("35%")).toBeInTheDocument();
		expect(screen.getByText("100%")).toBeInTheDocument();
		expect(screen.getByText("4%")).toBeInTheDocument();

		// One horizontal bar per course, most complete first.
		const bars = screen.getAllByRole("progressbar");
		expect(bars.map((b) => b.getAttribute("aria-valuenow"))).toEqual([
			"100",
			"35",
			"4",
		]);
		expect(bars[0]).toHaveAccessibleName("Proportional Relationships progress");
		// Completion is marked beside the value, not by a badge per row.
		expect(
			within(screen.getByRole("list")).getAllByText(
				DASHBOARD_STRINGS.COURSE_STATUS_COMPLETED,
			),
		).toHaveLength(1);
		expect(
			screen.queryByText(DASHBOARD_STRINGS.COURSE_STATUS_IN_PROGRESS),
		).not.toBeInTheDocument();
	});

	it("dims every course but the selected one", async () => {
		render(<CourseOverview selectedSlug="trigonometric-functions" />, {
			wrapper: MemoryRouter,
		});
		const selected = await screen.findByText("Trigonometric Functions");
		expect(selected).toHaveClass("font-semibold");
		expect(selected.closest("li")).not.toHaveClass("opacity-40");
		expect(screen.getByText("Scientific Thinking").closest("li")).toHaveClass(
			"opacity-40",
		);
	});

	it("falls back to the humanized slug, then Course #ID, when the name is missing", () => {
		const user = "User:fallback";
		loadPayload({
			schema_version: "2.0.0",
			generated_at: "2026-01-03T00:00:00Z",
			nodes: [
				{ id: user, type: "User", properties: {} },
				{
					id: "Course:101",
					type: "Course",
					properties: { course_info_id: 101, slug: "intro-to-logic" },
				},
				{
					id: "Course:102",
					type: "Course",
					properties: { course_info_id: 102 },
				},
			],
			edges: [101, 102].map((id) => ({
				id: `ENROLLED_IN:${id}`,
				type: "ENROLLED_IN",
				source: user,
				target: `Course:${id}`,
				properties: {
					percent_complete: 50,
					started_ts: "2026-01-01T00:00:00Z",
				},
			})),
		});

		render(<CourseOverview />, { wrapper: MemoryRouter });

		expect(screen.getByText("Intro To Logic")).toBeInTheDocument();
		expect(screen.getByText("Course #102")).toBeInTheDocument();
	});

	it("renders empty state when nothing is loaded", () => {
		resetLocalStore();

		render(<CourseOverview />, { wrapper: MemoryRouter });

		expect(
			screen.getByText(DASHBOARD_STRINGS.COURSE_OVERVIEW_EMPTY),
		).toBeInTheDocument();
	});

	it("updates when an export is loaded after the first render", () => {
		resetLocalStore();
		render(<CourseOverview />, { wrapper: MemoryRouter });

		act(loadDashboardScenario);

		expect(screen.getByText("Trigonometric Functions")).toBeInTheDocument();
	});
});
