// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Pins the security headers vercel.json sends (and vite preview reuses): e2e
 * notices a page breaking the policy, but not a policy that was loosened.
 */
import { describe, expect, it } from "vitest";
import vercelConfig from "../vercel.json" with { type: "json" };

const headers = Object.fromEntries(
	(
		vercelConfig.headers.find((rule) => rule.source === "/(.*)")?.headers ?? []
	).map(({ key, value }) => [key.toLowerCase(), value]),
);

/** The policy as directive name → sources. */
function parseCsp(policy: string): Map<string, string[]> {
	return new Map(
		policy
			.split(";")
			.map((part) => part.trim().split(/\s+/))
			.filter(([name]) => name)
			.map(([name, ...sources]) => [name.toLowerCase(), sources]),
	);
}

describe("security headers (vercel.json)", () => {
	const csp = parseCsp(headers["content-security-policy"] ?? "");

	it("apply to every path", () => {
		expect(headers["content-security-policy"]).toBeDefined();
	});

	it("keep the CSP's strict directives", () => {
		expect(csp.get("default-src")).toEqual(["'self'"]);
		expect(csp.get("frame-ancestors")).toEqual(["'none'"]);
		expect(csp.get("object-src")).toEqual(["'none'"]);
		expect(csp.get("base-uri")).toEqual(["'self'"]);
		expect(csp.get("form-action")).toEqual(["'self'"]);
	});

	it("allow no inline code, eval, wildcard or other origin in any directive", () => {
		for (const [directive, sources] of csp) {
			for (const source of sources)
				expect(
					source,
					`${directive} allows ${source}; only 'self' and 'none' are allowed`,
				).toMatch(/^'(self|none)'$/);
		}
	});

	it("keep the other headers", () => {
		expect(headers["x-content-type-options"]).toBe("nosniff");
		expect(headers["referrer-policy"]).toBe("no-referrer");
		for (const feature of [
			"camera",
			"microphone",
			"geolocation",
			"payment",
			"usb",
		])
			expect(headers["permissions-policy"]).toContain(`${feature}=()`);
	});
});
