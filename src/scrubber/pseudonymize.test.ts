// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
	generatePseudonymToken,
	getPseudonymousUserNodeId,
} from "./pseudonymize";

describe("pseudonymize", () => {
	it("generates a new random token on every call", () => {
		expect(generatePseudonymToken()).toMatch(
			/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
		);
		expect(generatePseudonymToken()).not.toBe(generatePseudonymToken());
	});

	it("formats the User node id", () => {
		expect(getPseudonymousUserNodeId("tok")).toBe("User:tok");
	});
});
