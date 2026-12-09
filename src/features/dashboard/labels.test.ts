// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { formatCourseLabel, humanizeSlug } from "./labels";

describe("humanizeSlug", () => {
	it("title-cases each word of a slug", () => {
		expect(humanizeSlug("puzzle-science")).toBe("Puzzle Science");
		expect(humanizeSlug("unit_circle")).toBe("Unit Circle");
	});
});

describe("formatCourseLabel", () => {
	it("uses the name", () => {
		expect(
			formatCourseLabel({
				name: "Scientific Thinking",
				slug: "puzzle-science",
			}),
		).toBe("Scientific Thinking");
	});

	it("falls back to the humanized slug when the name is missing or a placeholder", () => {
		expect(formatCourseLabel({ name: null, slug: "puzzle-science" })).toBe(
			"Puzzle Science",
		);
		expect(
			formatCourseLabel({
				name: "Untitled course",
				slug: "puzzle-science",
				courseInfoId: 1,
			}),
		).toBe("Puzzle Science");
	});

	it("falls back to Course #<id> when neither name nor slug is known", () => {
		expect(formatCourseLabel({ name: "", slug: "", courseInfoId: 134 })).toBe(
			"Course #134",
		);
	});
});
