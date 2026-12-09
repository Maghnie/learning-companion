// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	act,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	getSkipDeleteWarning,
	setSkipDeleteWarning,
} from "../../data/deleteWarning";
import { getLearningGoal, setLearningGoal } from "../../data/learningGoal";
import { getExportData } from "../../data/store";
import { loadDashboardScenario, resetLocalStore } from "../../data/testUtils";
import { DELETE_MODAL_STRINGS } from "../../ui/delete-modal-strings";
import { ThemeProvider } from "../../ui/theme/ThemeContext";
import { THEME_STRINGS } from "../../ui/theme/theme-strings";
import { SettingsPage } from "./SettingsPage";
import { SETTINGS_STRINGS } from "./settings-strings";

function renderSettings() {
	render(
		<ThemeProvider>
			<MemoryRouter>
				<SettingsPage />
			</MemoryRouter>
		</ThemeProvider>,
	);
}

describe("SettingsPage", () => {
	beforeEach(loadDashboardScenario);
	afterEach(() => {
		resetLocalStore();
		setSkipDeleteWarning(false);
	});

	it("renders the theme options and the export data section", async () => {
		renderSettings();

		await screen.findByText(SETTINGS_STRINGS.DATA_SECTION_TITLE);
		expect(screen.getByText(SETTINGS_STRINGS.PAGE_TITLE)).toBeInTheDocument();
		expect(screen.getByText(THEME_STRINGS.SECTION_TITLE)).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: /light theme/i }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: /dark theme/i }),
		).toBeInTheDocument();
	});

	it("focuses Cancel, the safe choice, when the dialog opens", async () => {
		renderSettings();

		fireEvent.click(
			await screen.findByRole("button", {
				name: SETTINGS_STRINGS.DELETE_BUTTON,
			}),
		);
		const dialog = await screen.findByRole("dialog", {
			name: DELETE_MODAL_STRINGS.TITLE,
		});
		await waitFor(() => {
			expect(
				within(dialog).getByRole("button", {
					name: DELETE_MODAL_STRINGS.CANCEL_BUTTON,
				}),
			).toHaveFocus();
		});
	});

	it("handles modal cancel button and Escape key press", async () => {
		renderSettings();

		const clearBtn = await screen.findByRole("button", {
			name: SETTINGS_STRINGS.DELETE_BUTTON,
		});

		// Open modal and close via Cancel button
		fireEvent.click(clearBtn);
		await screen.findByText(DELETE_MODAL_STRINGS.TITLE);
		fireEvent.click(
			screen.getByRole("button", { name: DELETE_MODAL_STRINGS.CANCEL_BUTTON }),
		);
		await waitFor(() => {
			expect(
				screen.queryByText(DELETE_MODAL_STRINGS.TITLE),
			).not.toBeInTheDocument();
		});

		// Open modal and close via Escape key
		fireEvent.click(clearBtn);
		await screen.findByText(DELETE_MODAL_STRINGS.TITLE);
		fireEvent.keyDown(window, { key: "Escape" });
		await waitFor(() => {
			expect(
				screen.queryByText(DELETE_MODAL_STRINGS.TITLE),
			).not.toBeInTheDocument();
		});
		expect(getExportData()).not.toBeNull();
	});

	it("clears the loaded export data after confirmation", async () => {
		renderSettings();

		fireEvent.click(
			await screen.findByRole("button", {
				name: SETTINGS_STRINGS.DELETE_BUTTON,
			}),
		);
		await screen.findByText(DELETE_MODAL_STRINGS.TITLE);

		fireEvent.click(
			screen.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON }),
		);

		await screen.findByText(SETTINGS_STRINGS.DELETE_SUCCESS);
		await screen.findByText(SETTINGS_STRINGS.DATA_NONE);
		expect(
			screen.queryByRole("button", { name: SETTINGS_STRINGS.DELETE_BUTTON }),
		).not.toBeInTheDocument();
		expect(getExportData()).toBeNull();
	});

	it('remembers "don\'t show this again" and skips the warning next time', async () => {
		renderSettings();

		fireEvent.click(
			await screen.findByRole("button", {
				name: SETTINGS_STRINGS.DELETE_BUTTON,
			}),
		);
		fireEvent.click(
			await screen.findByLabelText(DELETE_MODAL_STRINGS.DONT_ASK_AGAIN),
		);
		fireEvent.click(
			screen.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON }),
		);
		await screen.findByText(SETTINGS_STRINGS.DELETE_SUCCESS);
		expect(getSkipDeleteWarning()).toBe(true);
		expect(
			screen.getByLabelText(DELETE_MODAL_STRINGS.SETTINGS_ASK_LABEL),
		).not.toBeChecked();
	});

	it("deletes without the warning when it was switched off", async () => {
		setSkipDeleteWarning(true);
		renderSettings();

		fireEvent.click(
			await screen.findByRole("button", {
				name: SETTINGS_STRINGS.DELETE_BUTTON,
			}),
		);
		await screen.findByText(SETTINGS_STRINGS.DELETE_SUCCESS);
		expect(
			screen.queryByText(DELETE_MODAL_STRINGS.TITLE),
		).not.toBeInTheDocument();
		expect(getExportData()).toBeNull();
	});

	it("turns the warning back on from the settings", async () => {
		setSkipDeleteWarning(true);
		renderSettings();

		const ask = await screen.findByLabelText(
			DELETE_MODAL_STRINGS.SETTINGS_ASK_LABEL,
		);
		expect(ask).not.toBeChecked();
		fireEvent.click(ask);
		expect(getSkipDeleteWarning()).toBe(false);

		fireEvent.click(
			await screen.findByRole("button", {
				name: SETTINGS_STRINGS.DELETE_BUTTON,
			}),
		);
		expect(
			await screen.findByText(DELETE_MODAL_STRINGS.TITLE),
		).toBeInTheDocument();
	});

	it("shows the learning goal, defaulting to finishing what you start, and changes it", async () => {
		renderSettings();
		expect(
			await screen.findByLabelText(
				SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS.finish,
			),
		).toBeChecked();
		expect(screen.getAllByRole("radio")).toHaveLength(3);
		act(() => setLearningGoal("consistency"));
		const consistency = await screen.findByLabelText(
			SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS.consistency,
		);
		expect(consistency).toBeChecked();

		fireEvent.click(
			screen.getByLabelText(SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS.finish),
		);
		expect(getLearningGoal()).toBe("finish");
	});

	it("says the goal applies to this tab only when the browser blocks storage", async () => {
		vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
			throw new DOMException("blocked", "SecurityError");
		});
		try {
			renderSettings();
			expect(
				await screen.findByText(SETTINGS_STRINGS.LEARNING_GOAL.NOT_SAVED),
			).toBeInTheDocument();
		} finally {
			vi.restoreAllMocks();
		}
	});

	it("shows no storage warning when the goal can be saved", async () => {
		renderSettings();
		await screen.findByText(SETTINGS_STRINGS.LEARNING_GOAL.SECTION_TITLE);
		expect(
			screen.queryByText(SETTINGS_STRINGS.LEARNING_GOAL.NOT_SAVED),
		).not.toBeInTheDocument();
	});
});

describe("SettingsPage font width", () => {
	beforeEach(() => {
		loadDashboardScenario();
		localStorage.removeItem("lc_font_width");
	});
	afterEach(() => {
		resetLocalStore();
		localStorage.removeItem("lc_font_width");
		document.documentElement.style.removeProperty("--font-width");
	});

	it("saves the width, applies it app-wide and previews it", async () => {
		renderSettings();

		const slider = await screen.findByRole("slider", {
			name: new RegExp(`^${SETTINGS_STRINGS.FONT_WIDTH.SLIDER_LABEL}`),
		});
		expect(slider).toHaveValue("0");

		fireEvent.change(slider, { target: { value: "100" } });

		expect(localStorage.getItem("lc_font_width")).toBe("100");
		expect(
			document.documentElement.style.getPropertyValue("--font-width"),
		).toBe("100");
		const preview = screen.getByTestId("font-width-preview");
		expect(preview.querySelector("p:last-child")).toHaveStyle({
			fontVariationSettings: '"HEXP" 100',
		});

		fireEvent.click(screen.getByRole("button", { name: /reset to default/i }));
		expect(slider).toHaveValue("0");
	});
});
