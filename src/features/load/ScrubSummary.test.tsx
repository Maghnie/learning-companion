// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { FilteredOutput } from "../../scrubber";
import { LOAD_STRINGS } from "./load-strings";
import { ScrubSummary } from "./ScrubSummary";

const filteredOutputs = [
	{ filename: "courses_courseuserstate.json", data: [{}, {}], warnings: [] },
] as unknown as FilteredOutput[];

describe("ScrubSummary", () => {
	it("shows the retained and removed sections", () => {
		render(
			<ScrubSummary filteredOutputs={filteredOutputs} isSampleData={false} />,
		);
		expect(screen.getByText(LOAD_STRINGS.KEPT_COLUMNS_LABEL)).toBeVisible();
		expect(screen.getByText("courses_courseuserstate.json")).toBeVisible();
		expect(screen.getByText(LOAD_STRINGS.DROPPED_PII_LABEL)).toBeVisible();
	});

	it("labels demo data as Demo mode", () => {
		render(<ScrubSummary filteredOutputs={[]} isSampleData />);
		expect(screen.getByText("Demo mode")).toBeVisible();
	});
});
