// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The `test` every e2e spec uses. Around each test it checks that:
 * - every request, the worker's included, stays on the app's origin;
 * - nothing breaks the Content Security Policy (vercel.json, served by
 *   `vite preview` too);
 * - every script, stylesheet, font and image loads as itself. A missing file
 *   does not 404 here: the server answers any unknown path with index.html
 *   (the SPA rewrite), so a broken path would otherwise only show as a page
 *   with no font or artwork.
 */
import { test as base, expect } from "@playwright/test";

const ASSET_TYPES = new Set(["script", "stylesheet", "font", "image"]);

export const test = base.extend<{ guards: undefined }>({
	guards: [
		async ({ context, baseURL }, use) => {
			const outsideRequests: string[] = [];
			const cspViolations: string[] = [];
			const brokenAssets: string[] = [];
			const origin = new URL(baseURL as string).origin;
			context.on("request", (request) => {
				const url = new URL(request.url());
				if (url.protocol.startsWith("http") && url.origin !== origin)
					outsideRequests.push(request.url());
			});
			context.on("console", (message) => {
				if (message.text().includes("Content Security Policy"))
					cspViolations.push(message.text());
			});
			context.on("response", (response) => {
				const request = response.request();
				if (!ASSET_TYPES.has(request.resourceType())) return;
				const type = response.headers()["content-type"] ?? "";
				if (response.status() >= 400 || type.startsWith("text/html"))
					brokenAssets.push(
						`${request.resourceType()} ${request.url()} → ${response.status()} ${type}`,
					);
			});

			await use(undefined);

			expect(outsideRequests, "requests outside the app's origin").toEqual([]);
			expect(cspViolations, "Content Security Policy violations").toEqual([]);
			expect(brokenAssets, "assets that did not load as themselves").toEqual(
				[],
			);
		},
		{ auto: true },
	],
});

export { expect };
