// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { ABOUT_SECTION_IDS, AboutPage } from "./AboutPage";
import { ABOUT_STRINGS } from "./about-strings";
import { EXAMPLE_HOURS } from "./exampleRhythm";

describe("AboutPage", () => {
	it("lists the principles and cites the source by DOI", () => {
		render(
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>,
		);
		for (const p of ABOUT_STRINGS.PRINCIPLES)
			expect(screen.getByText(p.title)).toBeInTheDocument();
		expect(
			screen.getByRole("link", {
				name: "https://doi.org/10.19173/irrodl.v13i1.1076",
			}),
		).toBeInTheDocument();
		for (const d of ABOUT_STRINGS.DEBATE)
			expect(screen.getByText(d.criticism)).toBeInTheDocument();
		for (const step of ABOUT_STRINGS.USE_STEPS)
			expect(screen.getByText(step.title)).toBeInTheDocument();
		for (const d of ABOUT_STRINGS.DATA_POINTS)
			expect(screen.getByText(d.title)).toBeInTheDocument();
	});

	it("links to each section by its id", () => {
		render(
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>,
		);
		for (const id of Object.values(ABOUT_SECTION_IDS)) {
			expect(document.getElementById(id)).not.toBeNull();
			expect(document.querySelector(`a[href="#${id}"]`)).not.toBeNull();
		}
		expect(
			screen.getByRole("heading", { name: ABOUT_STRINGS.FONT_TITLE }),
		).toBeInTheDocument();
	});

	it("credits the drawings' artist and links their licence", () => {
		render(
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>,
		);
		expect(
			screen.getByText(/coloured-pencil drawings by Najlaa Kamel Farhat/),
		).toBeInTheDocument();
		const licence = screen.getByRole("link", {
			name: ABOUT_STRINGS.DRAWINGS_LINK_LABEL,
		});
		expect(licence).toHaveAttribute("href", ABOUT_STRINGS.DRAWINGS_LINK_URL);
		expect(licence).toHaveAttribute("rel", expect.stringContaining("license"));
	});

	it("annotates the example dial, whose morning hours stand out", () => {
		expect(
			EXAMPLE_HOURS.filter((h) => h.standsOut === "ABOVE").map((h) => h.hour),
		).toEqual([8, 9]);
		expect(EXAMPLE_HOURS.some((h) => h.standsOut === "BELOW")).toBe(false);
		render(
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>,
		);
		for (const n of ABOUT_STRINGS.EXAMPLE_NOTES)
			expect(screen.getByText(n.text)).toBeInTheDocument();
	});

	it("highlights the marked phrases, without the marks", () => {
		const { container } = render(
			<MemoryRouter>
				<AboutPage />
			</MemoryRouter>,
		);
		const marked = [...container.querySelectorAll("mark")].map(
			(m) => m.textContent,
		);
		expect(marked).toEqual([
			"Beyond asking whether you are doing things right, double-loop learning asks whether you are doing the right things.",
			"desirable difficulties",
		]);
		expect(container.textContent).not.toContain("==");
	});
});
