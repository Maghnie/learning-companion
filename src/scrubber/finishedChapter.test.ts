// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import rawSchema from "../../schemas/export-schema.json" with { type: "json" };
import { FILES } from "./bridge";
import { parseExportFile } from "./parse";
import type { ExportSchema } from "./types";

const schema = rawSchema as ExportSchema;

const toJsonLines = (rows: Record<string, unknown>[]) =>
	rows.map((r) => JSON.stringify(r)).join("\n");

/** Scrubs raw rows the way the load pipeline does. */
function scrub(filename: string, rows: Record<string, unknown>[]) {
	return parseExportFile(filename, toJsonLines(rows), schema).output;
}

const recommendation = (extra: Record<string, unknown>) => ({
	course_info_id: 147,
	course_slug: "knowledge-and-uncertainty",
	course_name: "Bayesian Probability",
	current_chapter_number: 1,
	current_chapter_slug: "introduction-98",
	current_chapter_percent_complete: 66,
	user_id: 22565963,
	recommended_content: [{ content_name: "What's the Fastest Language?" }],
	...extra,
});

describe("finished chapters and the current chapter", () => {
	it("drops the current chapter from recommendation rows: nothing reads it", () => {
		const [row] = scrub(FILES.recommendations[0], [recommendation({})]).data;
		expect(row).toEqual({
			course_info_id: 147,
			course_slug: "knowledge-and-uncertainty",
			course_name: "Bayesian Probability",
		});
	});

	it("keeps finished_chapter events", () => {
		const { data } = scrub(FILES.events, [
			{
				student_action_id: "a1",
				action: "finished_chapter",
				course_slug: "puzzles-100",
				chapter_slug: "chapter-1",
				created_at: "2026-04-23T02:56:33",
				user_agent: "secret",
			},
		]);
		expect(data).toHaveLength(1);
		expect(data[0]).not.toHaveProperty("user_agent");
	});
});
