// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { isAnalysisReady, setAnalysisReady } from "../data/analysisReady";
import { ThemeProvider } from "../ui/theme/ThemeContext";
import { APP_STRINGS } from "./app-strings";
import { Layout } from "./Layout";

function renderAt(path: string) {
	return render(
		<ThemeProvider>
			<MemoryRouter initialEntries={[path]}>
				<Layout>
					<p>page</p>
				</Layout>
			</MemoryRouter>
		</ThemeProvider>,
	);
}

afterEach(() => setAnalysisReady(false));

describe("analysis-ready hint", () => {
	it("points at Dashboard once a load is analyzed, until dismissed", () => {
		renderAt("/load");
		expect(screen.queryByText(APP_STRINGS.ANALYSIS_READY)).toBeNull();

		act(() => setAnalysisReady(true));
		const hint = screen.getByRole("status");
		expect(hint).toHaveTextContent(APP_STRINGS.ANALYSIS_READY);
		// It sits right under the Dashboard link.
		expect(hint.parentElement).toContainElement(
			screen.getByRole("link", { name: APP_STRINGS.NAV.DASHBOARD }),
		);

		fireEvent.click(
			screen.getByRole("button", { name: APP_STRINGS.ANALYSIS_READY_DISMISS }),
		);
		expect(screen.queryByText(APP_STRINGS.ANALYSIS_READY)).toBeNull();
		expect(isAnalysisReady()).toBe(false);
	});

	it("is done once the dashboard opens", () => {
		setAnalysisReady(true);
		renderAt("/dashboard");
		expect(screen.queryByText(APP_STRINGS.ANALYSIS_READY)).toBeNull();
		expect(isAnalysisReady()).toBe(false);
	});
});

describe("tab title", () => {
	it.each([
		["/", APP_STRINGS.APP_NAME],
		["/dashboard", "Dashboard · Learning Companion"],
		["/load", `${APP_STRINGS.NAV.LOAD} · Learning Companion`],
		["/help/", `${APP_STRINGS.NAV.HELP} · Learning Companion`],
		["/about", `${APP_STRINGS.NAV.ABOUT} · Learning Companion`],
		["/settings", `${APP_STRINGS.SETTINGS_LABEL} · Learning Companion`],
		["/no-such-page", "Page not found · Learning Companion"],
	])("names %s", (path, title) => {
		renderAt(path);
		expect(document.title).toBe(title);
	});
});

describe("top bar menu", () => {
	it("opens and closes with the tray button and Escape", () => {
		renderAt("/");
		const button = screen.getByRole("button", { name: APP_STRINGS.MENU_LABEL });
		expect(button).toHaveAttribute("aria-expanded", "false");

		fireEvent.click(button);
		expect(button).toHaveAttribute("aria-expanded", "true");
		const menu = document.getElementById(
			button.getAttribute("aria-controls") ?? "",
		);
		expect(menu).toContainElement(
			screen.getByRole("link", { name: APP_STRINGS.SETTINGS_LABEL }),
		);
		expect(menu).toContainElement(
			screen.getByRole("link", { name: APP_STRINGS.NAV.DASHBOARD }),
		);

		fireEvent.keyDown(document, { key: "Escape" });
		expect(button).toHaveAttribute("aria-expanded", "false");

		fireEvent.click(button);
		fireEvent.click(button);
		expect(button).toHaveAttribute("aria-expanded", "false");
	});
});
