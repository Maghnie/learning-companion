// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { HelpPage } from "./HelpPage";
import { HELP_STRINGS } from "./help-strings";

function renderPage(path = "/help") {
	return render(
		<MemoryRouter initialEntries={[path]}>
			<HelpPage />
		</MemoryRouter>,
	);
}

const openCount = (c: HTMLElement) =>
	c.querySelectorAll("details[open]").length;

describe("HelpPage", () => {
	it("lists every question, all collapsed", () => {
		const { container } = renderPage();
		for (const faq of HELP_STRINGS.FAQS) {
			expect(screen.getByText(faq.question)).toBeInTheDocument();
		}
		expect(openCount(container)).toBe(0);
	});

	it("has unique question ids", () => {
		const ids = HELP_STRINGS.FAQS.map((f) => f.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it("expands and collapses all", () => {
		const { container } = renderPage();
		fireEvent.click(screen.getByText(HELP_STRINGS.EXPAND_ALL));
		expect(openCount(container)).toBe(HELP_STRINGS.FAQS.length);
		fireEvent.click(screen.getByText(HELP_STRINGS.COLLAPSE_ALL));
		expect(openCount(container)).toBe(0);
	});

	it("opens the question named in the URL hash", () => {
		const { container } = renderPage("/help#get-export");
		expect(container.querySelector("details#get-export")).toHaveAttribute(
			"open",
		);
		expect(openCount(container)).toBe(1);
	});
});
