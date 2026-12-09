// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CoursePicker, type CoursePickerOption } from "./CoursePicker";
import { DASHBOARD_STRINGS } from "./dashboard-strings";

const courses: CoursePickerOption[] = [
	{
		courseSlug: "trigonometric-functions",
		label: "Trigonometric Functions",
		interactionCount: 14,
		confidenceLevel: "HIGH",
	},
	{
		courseSlug: "puzzle-science",
		label: "Scientific Thinking",
		interactionCount: 2,
		confidenceLevel: "LOW",
	},
];

describe("CoursePicker", () => {
	it("lists every course with its interaction count under an accessible label", () => {
		render(
			<CoursePicker
				courses={courses}
				selectedSlug="trigonometric-functions"
				onSelect={() => {}}
			/>,
		);

		const select = screen.getByRole("combobox", {
			name: DASHBOARD_STRINGS.COURSE_PICKER_LABEL,
		});
		expect(select).toHaveValue("trigonometric-functions");
		expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual([
			DASHBOARD_STRINGS.COURSE_PICKER_ALL,
			"Trigonometric Functions (14 answered)",
			"Scientific Thinking (2 answered)",
		]);
		expect(
			screen.queryByText(DASHBOARD_STRINGS.CONFIDENCE_BADGE_THIN),
		).not.toBeInTheDocument();
	});

	it("shows the thin-evidence badge for a LOW-confidence selection", () => {
		render(
			<CoursePicker
				courses={courses}
				selectedSlug="puzzle-science"
				onSelect={() => {}}
			/>,
		);

		expect(
			screen.getByText(DASHBOARD_STRINGS.CONFIDENCE_BADGE_THIN),
		).toBeInTheDocument();
	});

	it("reports the chosen course slug", () => {
		const onSelect = vi.fn();
		render(
			<CoursePicker
				courses={courses}
				selectedSlug="trigonometric-functions"
				onSelect={onSelect}
			/>,
		);

		fireEvent.change(screen.getByRole("combobox"), {
			target: { value: "puzzle-science" },
		});
		expect(onSelect).toHaveBeenCalledWith("puzzle-science");
	});
});
