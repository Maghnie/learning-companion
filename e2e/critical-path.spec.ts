// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import path from "node:path";
import type { Page } from "@playwright/test";
import { APP_STRINGS } from "../src/app/app-strings";
import { LOAD_ERRORS } from "../src/data/load-errors";
import { DASHBOARD_STRINGS } from "../src/features/dashboard/dashboard-strings";
import { LOAD_STRINGS } from "../src/features/load/load-strings";
import { SETTINGS_STRINGS } from "../src/features/settings/settings-strings";
import { DELETE_MODAL_STRINGS } from "../src/ui/delete-modal-strings";
import { expect, test } from "./test";

const SAMPLE_ZIP = path.resolve(
	import.meta.dirname,
	"../public/sample_export.zip",
);

test("pages are served with the security headers", async ({ request }) => {
	for (const url of ["/", "/dashboard"]) {
		const headers = (await request.get(url)).headers();
		expect(headers["content-security-policy"]).toContain("default-src 'self'");
		expect(headers["content-security-policy"]).toContain(
			"frame-ancestors 'none'",
		);
		expect(headers["x-content-type-options"]).toBe("nosniff");
		expect(headers["referrer-policy"]).toBe("no-referrer");
		expect(headers["permissions-policy"]).toContain("camera=()");
	}
});

/**
 * Loads an export through `start`: it is analyzed at once, the summary stays
 * on the Load page, and the navbar points to the dashboard, which this opens
 * (through the tray menu on a phone).
 */
async function analyze(page: Page, start: () => Promise<void>) {
	await start();
	await expect(
		page.getByRole("heading", { name: LOAD_STRINGS.SUMMARY_HEADING }),
	).toBeVisible({ timeout: 15_000 });
	await expect(page).toHaveURL(/\/load/);
	// On a phone the links, and the hint with them, are in the tray menu.
	const menu = page.getByRole("button", { name: APP_STRINGS.MENU_LABEL });
	if (await menu.isVisible()) await menu.click();
	await expect(
		page.getByRole("status").filter({ hasText: APP_STRINGS.ANALYSIS_READY }),
	).toBeVisible();
	await page.getByRole("link", { name: "Dashboard", exact: true }).click();
	await expect(page).toHaveURL(/\/dashboard/);
	await expect(
		page.getByRole("status").filter({ hasText: APP_STRINGS.ANALYSIS_READY }),
	).toBeHidden();
}

/** The sample export's default course and its strongest level. */
async function expectSampleDashboard(page: Page) {
	await expect(
		page.getByRole("heading", { level: 1, name: DASHBOARD_STRINGS.PAGE_TITLE }),
	).toBeVisible();
	// All courses first; then one course scopes the charts.
	const picker = page.getByRole("combobox", {
		name: DASHBOARD_STRINGS.COURSE_PICKER_LABEL,
	});
	await expect(picker).toHaveValue("");
	await picker.selectOption("computer-science-fundamentals");
	await expect(page).toHaveURL(/course=computer-science-fundamentals/);
	const insights = page.getByRole("region", {
		name: DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION,
	});
	await expect(insights.getByText("Basics Of Programming")).toBeVisible();
	await expect(insights.getByText("98%")).toBeVisible();
}

test("sample data → dashboard, then offline second load, leave warning, reload clears", async ({
	page,
	context,
}) => {
	await page.goto("/load");
	await analyze(page, () =>
		page.getByRole("button", { name: LOAD_STRINGS.SAMPLE_DATA_BUTTON }).click(),
	);
	await expectSampleDashboard(page);

	// Offline, the loaded app keeps working: navigate, process an export again.
	await context.setOffline(true);
	await page.getByRole("link", { name: "Data", exact: true }).click();
	await expect(
		page.getByText(LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE),
	).toBeVisible();
	// The summary of the loaded data is still there, download included.
	await expect(
		page.getByRole("heading", { name: LOAD_STRINGS.SUMMARY_HEADING }),
	).toBeVisible();
	await expect(
		page.getByRole("button", { name: LOAD_STRINGS.DOWNLOAD_BUTTON }),
	).toBeVisible();
	await page
		.getByRole("button", { name: LOAD_STRINGS.DELETE_DATA_BUTTON })
		.click();
	await page
		.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON })
		.click();
	await analyze(page, () =>
		page.getByTestId("file-input").setInputFiles(SAMPLE_ZIP),
	);
	await expectSampleDashboard(page);
	await context.setOffline(false);

	// With data loaded, leaving asks first; accepting reloads into an empty tab.
	const dialogs: string[] = [];
	page.on("dialog", (dialog) => {
		dialogs.push(dialog.type());
		void dialog.accept();
	});
	await page.reload();
	expect(dialogs).toEqual(["beforeunload"]);
	await expect(page.getByText(DASHBOARD_STRINGS.NO_DATA_MESSAGE)).toBeVisible();
});

test("offline from the start, a first load still opens the dashboard", async ({
	page,
	context,
}) => {
	// Everything a load needs, the worker included, is fetched at startup.
	await page.goto("/");
	await page.waitForLoadState("networkidle");

	await context.setOffline(true);
	await page.getByRole("link", { name: "Data", exact: true }).click();
	await analyze(page, () =>
		page.getByTestId("file-input").setInputFiles(SAMPLE_ZIP),
	);
	await expectSampleDashboard(page);
	await context.setOffline(false);
});

test("the dashboard fits a phone screen, with no sideways scroll", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/load");
	await analyze(page, () =>
		page.getByTestId("file-input").setInputFiles(SAMPLE_ZIP),
	);
	await expect(
		page.getByRole("heading", { level: 1, name: DASHBOARD_STRINGS.PAGE_TITLE }),
	).toBeVisible();
	await expect(page).toHaveTitle("Dashboard · Learning Companion");
	const overflow = await page.evaluate(
		() => document.documentElement.scrollWidth - window.innerWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
});

test("clearing the data empties the dashboard, offline too", async ({
	page,
	context,
}) => {
	await page.goto("/load");
	await analyze(page, () =>
		page.getByTestId("file-input").setInputFiles(SAMPLE_ZIP),
	);

	await context.setOffline(true);
	await page.getByRole("link", { name: "Data", exact: true }).click();
	await page
		.getByRole("button", { name: LOAD_STRINGS.DELETE_DATA_BUTTON })
		.click();
	await page
		.getByRole("button", { name: DELETE_MODAL_STRINGS.CONFIRM_BUTTON })
		.click();
	await expect(
		page.getByText(LOAD_STRINGS.DELETE_SUCCESS_NOTIFICATION),
	).toBeVisible();

	await page.getByRole("link", { name: "Dashboard", exact: true }).click();
	await expect(page.getByText(DASHBOARD_STRINGS.NO_DATA_MESSAGE)).toBeVisible();

	// Nothing loaded: leaving does not ask.
	const dialogs: string[] = [];
	page.on("dialog", (dialog) => {
		dialogs.push(dialog.type());
		void dialog.accept();
	});
	await context.setOffline(false);
	await page.reload();
	expect(dialogs).toEqual([]);
});

test("a malformed export shows the error and keeps nothing", async ({
	page,
}) => {
	await page.goto("/load");
	await page.getByTestId("file-input").setInputFiles({
		name: "stg_events__student_action.json",
		mimeType: "application/json",
		buffer: Buffer.from('{"student_action_id": "sa_1", "action": '),
	});
	await expect(
		page.getByRole("heading", { name: LOAD_STRINGS.ERROR_TITLE }),
	).toBeVisible({ timeout: 15_000 });
	await expect(
		page.getByText(
			LOAD_ERRORS.MALFORMED_JSON("stg_events__student_action.json"),
		),
	).toBeVisible();

	await page.getByRole("button", { name: LOAD_STRINGS.RETRY_BUTTON }).click();
	await expect(page.getByText(LOAD_STRINGS.DROPZONE_TITLE)).toBeVisible();
	await expect(
		page.getByText(LOAD_STRINGS.EXISTING_DATA_BANNER_TITLE),
	).toBeHidden();
});

test("the learning goal survives a reload and orders the dashboard", async ({
	page,
}) => {
	await page.goto("/settings");
	const temporal = page.getByLabel(
		SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS.temporal,
	);
	await temporal.check();
	await page.reload();
	await expect(temporal).toBeChecked();

	await page.goto("/load");
	await analyze(page, () =>
		page.getByTestId("file-input").setInputFiles(SAMPLE_ZIP),
	);
	const clock = page.getByRole("region", {
		name: DASHBOARD_STRINGS.ARIA.CLOCK_SECTION,
	});
	const overview = page.getByRole("region", {
		name: DASHBOARD_STRINGS.ARIA.COURSE_SECTION,
	});
	await expect(clock).toBeVisible();
	const [clockTop, overviewTop] = await Promise.all([
		clock.evaluate((el) => el.getBoundingClientRect().top),
		overview.evaluate((el) => el.getBoundingClientRect().top),
	]);
	expect(clockTop).toBeLessThan(overviewTop);
});
