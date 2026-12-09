// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDashboardScenario, resetLocalStore } from "../../data/testUtils";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { MasteryInsightsPanel } from "./MasteryInsightsPanel";

beforeEach(loadDashboardScenario);
afterEach(resetLocalStore);

describe("MasteryInsightsPanel Component", () => {
	it("renders the selected course's insights and names the course in the header", async () => {
		render(
			<MemoryRouter>
				<MasteryInsightsPanel
					courseSlug="trigonometric-functions"
					courseName="Trigonometric Functions"
				/>
			</MemoryRouter>,
		);

		expect(
			await screen.findByText(DASHBOARD_STRINGS.MASTERY_INSIGHTS_TITLE),
		).toBeInTheDocument();
		expect(screen.getByText("Trigonometric Functions")).toBeInTheDocument();
		expect(
			screen.getByText(DASHBOARD_STRINGS.WEAK_AREAS_TITLE),
		).toBeInTheDocument();
		expect(
			screen.getByText(DASHBOARD_STRINGS.SOLID_AREAS_TITLE),
		).toBeInTheDocument();
		expect(screen.getByText("Periodic Functions")).toBeInTheDocument();
		// "General" belongs to another course.
		expect(screen.queryByText("General")).not.toBeInTheDocument();
	});

	it("labels the default chapter General", async () => {
		render(
			<MemoryRouter>
				<MasteryInsightsPanel
					courseSlug="puzzle-science"
					courseName="Scientific Thinking"
				/>
			</MemoryRouter>,
		);

		expect(await screen.findByText("General")).toBeInTheDocument();
		expect(screen.queryByText("Periodic Functions")).not.toBeInTheDocument();
	});

	it("renders empty state when masteryInsights has no suggestions", async () => {
		render(
			<MemoryRouter>
				<MasteryInsightsPanel courseSlug="empty-course" courseName="Empty" />
			</MemoryRouter>,
		);

		expect(
			await screen.findByText(DASHBOARD_STRINGS.WEAK_AREAS_EMPTY),
		).toBeInTheDocument();
		expect(
			screen.getByText(DASHBOARD_STRINGS.SOLID_AREAS_EMPTY),
		).toBeInTheDocument();
	});

	it("lets the learner change how many levels are shown", async () => {
		render(
			<MemoryRouter>
				<MasteryInsightsPanel courseSlug={null} />
			</MemoryRouter>,
		);

		const select = await screen.findByLabelText(
			DASHBOARD_STRINGS.MASTERY_INSIGHTS_LIMIT_LABEL,
		);
		expect(select).toHaveValue("5");
		const items = () => screen.getAllByText(/problems$/).length;
		const atFive = items();
		fireEvent.change(select, { target: { value: "3" } });
		await waitFor(() => expect(items()).toBeLessThanOrEqual(atFive));
		expect(select).toHaveValue("3");
		expect(items()).toBeLessThanOrEqual(6);
	});
});
