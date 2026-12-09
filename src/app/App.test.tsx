// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDashboardScenario, resetLocalStore } from "../data/testUtils";
import { DASHBOARD_STRINGS } from "../features/dashboard/dashboard-strings";
import { ThemeProvider } from "../ui/theme/ThemeContext";
import { App } from "./App";
import { Layout } from "./Layout";

beforeEach(loadDashboardScenario);
afterEach(resetLocalStore);

describe("App & Routing", () => {
	it("renders the scaffold heading on home route", async () => {
		render(
			<MemoryRouter initialEntries={["/"]}>
				<ThemeProvider>
					<App />
				</ThemeProvider>
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("heading", { name: /guided reflection/i }),
		).toBeInTheDocument();
	});

	it("renders the dashboard page on /dashboard route", async () => {
		render(
			<MemoryRouter initialEntries={["/dashboard"]}>
				<ThemeProvider>
					<App />
				</ThemeProvider>
			</MemoryRouter>,
		);
		expect(
			screen.getByRole("heading", {
				level: 1,
				name: DASHBOARD_STRINGS.PAGE_TITLE,
			}),
		).toBeInTheDocument();

		await waitFor(() => {
			expect(
				screen.getByText(DASHBOARD_STRINGS.COURSE_OVERVIEW_TITLE),
			).toBeInTheDocument();
		});

		expect(
			screen.getByText(DASHBOARD_STRINGS.MASTERY_INSIGHTS_TITLE),
		).toBeInTheDocument();
	});

	it.each([
		"/",
		"/dashboard",
		"/load",
		"/help",
		"/about",
		"/settings",
		"/nope",
	])("has one main landmark on %s", (path) => {
		render(
			<MemoryRouter initialEntries={[path]}>
				<ThemeProvider>
					<App />
				</ThemeProvider>
			</MemoryRouter>,
		);
		expect(screen.getAllByRole("main")).toHaveLength(1);
	});

	it("renders header and layout structure", async () => {
		render(
			<MemoryRouter initialEntries={["/"]}>
				<ThemeProvider>
					<Layout>
						<div>Test Content</div>
					</Layout>
				</ThemeProvider>
			</MemoryRouter>,
		);
		expect(screen.getByText("Test Content")).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: /dashboard/i }),
		).toBeInTheDocument();
	});

	it("shows the not-found page on an unknown route", () => {
		render(
			<MemoryRouter initialEntries={["/no-such-page"]}>
				<ThemeProvider>
					<App />
				</ThemeProvider>
			</MemoryRouter>,
		);
		expect(screen.getByTestId("not-found")).toBeInTheDocument();
	});
});
