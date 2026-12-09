// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { loadDashboardScenario, resetLocalStore } from "../../data/testUtils";
import { Home } from "./Home";
import { HOME_STRINGS } from "./home-strings";

beforeEach(loadDashboardScenario);
afterEach(resetLocalStore);

describe("Home Component", () => {
	it("renders hero title and feature cards", () => {
		render(<Home />, { wrapper: MemoryRouter });

		expect(
			screen.getByRole("heading", {
				level: 1,
				name: `${HOME_STRINGS.HERO_TAGLINE_BEFORE}${HOME_STRINGS.HERO_TAGLINE_EMPHASIS}${HOME_STRINGS.HERO_TAGLINE_AFTER}`,
			}),
		).toBeInTheDocument();
		expect(
			screen.getByText(HOME_STRINGS.CARDS.DASHBOARD_TITLE),
		).toBeInTheDocument();
		expect(screen.getByText(HOME_STRINGS.CARDS.LOAD_TITLE)).toBeInTheDocument();
		expect(
			screen.getByRole("heading", { name: HOME_STRINGS.PRIVACY.TITLE }),
		).toBeInTheDocument();
		for (const point of HOME_STRINGS.PRIVACY.POINTS)
			expect(screen.getByText(point)).toBeInTheDocument();
	});

	it("shows the three bubbles, the tagline and three steps", () => {
		render(<Home />, { wrapper: MemoryRouter });
		for (const bubble of HOME_STRINGS.HERO_BUBBLES)
			expect(screen.getByText(bubble)).toBeInTheDocument();
		expect(screen.getByTestId("home-grid").children).toHaveLength(3);
		expect(screen.getByText(HOME_STRINGS.STEPS_TITLE)).toBeInTheDocument();
	});
});
