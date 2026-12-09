// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/** The bundled font is loaded and in use. */
import { expect, test } from "./test";

test("the bundled Lexend font is loaded and in use", async ({ page }) => {
	await page.goto("/");
	await page.evaluate(() => document.fonts.ready);
	await page.waitForLoadState("networkidle");
	const lexend = await page.evaluate(() =>
		[...document.fonts]
			.filter((face) => face.family.replaceAll('"', "") === "Lexend")
			.map((face) => face.status),
	);
	expect(lexend).toContain("loaded");
	const bodyFont = await page.evaluate(
		() => getComputedStyle(document.body).fontFamily,
	);
	expect(bodyFont).toMatch(/^"?Lexend/);
});
