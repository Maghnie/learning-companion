// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import "@testing-library/jest-dom/vitest";
import { defineWebWorkers } from "@vitest/web-worker/pure";
import { beforeEach, vi } from "vitest";

// Workers get messages by reference: Node's structuredClone drops a jsdom
// File's name, which a browser's keeps. Real cloning is covered by e2e.
defineWebWorkers({ clone: "none" });

// No test reaches the network; tests that fetch mock what they need.
beforeEach(() => {
	globalThis.fetch = vi.fn((url: string | URL | Request) =>
		String(url).startsWith("http")
			? Promise.reject(new Error(`Unexpected network request: ${url}`))
			: Promise.resolve(new Response(null, { status: 404 })),
	);
});
