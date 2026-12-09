// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/// <reference types="vitest/config" />
/// <reference types="vite/client" />

import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import vercelConfig from "./vercel.json" with { type: "json" };

// The security headers live in vercel.json, which serves production; `vite
// preview` (and so e2e) sends the same ones. The dev server does not: its
// HMR client needs inline scripts and a WebSocket.
const securityHeaders = Object.fromEntries(
	vercelConfig.headers
		.find((rule) => rule.source === "/(.*)")
		?.headers.map(({ key, value }) => [key, value]) ?? [],
);

/**
 * Fails the build when a CSS url() was not bundled. Vite only warns about a
 * path it cannot resolve ("didn't resolve at build time") and ships it as
 * written; the server then answers the missing file with index.html, so the
 * font or image silently fails to load. Bundled ones come out as /assets/....
 */
function requireBundledCssUrls(): Plugin {
	return {
		name: "require-bundled-css-urls",
		apply: "build",
		generateBundle(_options, bundle) {
			const unresolved: string[] = [];
			for (const file of Object.values(bundle)) {
				if (file.type !== "asset" || !file.fileName.endsWith(".css")) continue;
				const css = String(file.source);
				for (const [, raw] of css.matchAll(/url\(\s*([^)]*?)\s*\)/g)) {
					const url = raw.replace(/^["']|["']$/g, "");
					if (!/^(\/assets\/|data:|#)/.test(url))
						unresolved.push(`${file.fileName}: ${url}`);
				}
			}
			if (unresolved.length > 0)
				this.error(
					`CSS references files that were not bundled (check the path relative to the CSS file):\n  ${unresolved.join("\n  ")}`,
				);
		},
	};
}

export default defineConfig({
	plugins: [react(), tailwindcss(), requireBundledCssUrls()],
	// The CSP (vercel.json) allows images only from the app's own origin, so
	// no asset may be inlined as a data: URI.
	build: { assetsInlineLimit: 0 },
	server: {
		port: 5173,
		fs: {
			// Vite's defaults, plus data/: local real exports, which must never
			// be reachable from the dev server.
			deny: [
				".env",
				".env.*",
				"*.{crt,pem}",
				"**/.git/**",
				`${path.resolve(import.meta.dirname, "data")}/**`,
			],
		},
	},
	preview: {
		port: 4173,
		headers: securityHeaders,
	},
	test: {
		environmentOptions: {
			jsdom: {
				url: "http://localhost:3000",
			},
		},
		globals: true,
		setupFiles: ["./src/setupTests.ts"],
		exclude: ["**/node_modules/**", "**/e2e/**", "**/.stryker-tmp/**"],
		// Every test file gets a fresh environment, and a jsdom one is slow to
		// build, so only the files that render (*.test.tsx) get jsdom. The rest
		// run in Node; a .ts test that needs the DOM opts in with a
		// `// @vitest-environment jsdom` comment near the top of the file.
		projects: [
			{
				extends: true,
				test: {
					name: "node",
					environment: "node",
					include: ["**/*.test.ts"],
				},
			},
			{
				extends: true,
				test: {
					name: "dom",
					environment: "jsdom",
					include: ["**/*.test.tsx"],
				},
			},
		],
		// `npm run test:coverage`. Measures the app's own source only: tests
		// and test helpers are left out.
		coverage: {
			provider: "v8",
			include: ["src/**/*.{ts,tsx}"],
			exclude: [
				"src/**/*.test.{ts,tsx}",
				"src/setupTests.ts",
				"src/data/testUtils.ts",
				"src/vite-env.d.ts",
				"src/app/main.tsx",
			],
			reporter: ["text-summary", "html", "json-summary"],
			reportsDirectory: "reports/coverage",
			// Just below the measured coverage, so a drop fails CI. Raise them
			// as coverage grows.
			thresholds: {
				statements: 91,
				branches: 86,
				functions: 92,
				lines: 92,
			},
		},
	},
});
