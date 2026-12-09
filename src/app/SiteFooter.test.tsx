// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { APP_STRINGS } from "./app-strings";
import { SiteFooter } from "./SiteFooter";

const S = APP_STRINGS.FOOTER;

describe("SiteFooter", () => {
	it("credits the maker and links her name", () => {
		render(<SiteFooter />);
		expect(screen.getByRole("contentinfo")).toHaveTextContent(
			`${S.DESIGNED_BY} ${S.AUTHOR_NAME}`,
		);
		expect(screen.getByRole("link", { name: S.AUTHOR_NAME })).toHaveAttribute(
			"href",
			"https://maghnie.com",
		);
	});

	it("shows the note about the artist when NKF is clicked", () => {
		render(<SiteFooter />);
		const nkf = screen.getByRole("button", { name: S.ARTIST_INITIALS });
		expect(screen.queryByRole("tooltip")).toBeNull();

		fireEvent.click(nkf);
		expect(screen.getByRole("tooltip")).toHaveTextContent(
			"The wonderful artist, thinker, and human, Najlaa Kamel Farhat",
		);
		expect(nkf).toHaveAttribute("aria-expanded", "true");
		expect(nkf).toHaveAccessibleDescription(S.ARTIST_NOTE);

		fireEvent.click(nkf);
		expect(screen.queryByRole("tooltip")).toBeNull();
	});

	it("closes the note on Escape or a click elsewhere", () => {
		render(<SiteFooter />);
		const nkf = screen.getByRole("button", { name: S.ARTIST_INITIALS });

		fireEvent.click(nkf);
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("tooltip")).toBeNull();

		fireEvent.click(nkf);
		fireEvent.pointerDown(document.body);
		expect(screen.queryByRole("tooltip")).toBeNull();
	});
});
