// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { LOAD_ERRORS } from "./load-errors";
import { type PipelineInput, runPipeline } from "./pipeline";

const run = (input: PipelineInput) => runPipeline(input, "User:test", () => {});

describe("runPipeline format errors", () => {
	it("throws helpful error for zip with expected folder structure containing malformed JSON", async () => {
		const zip = new JSZip();
		zip.file(
			"production/courses_courseuserstate.json",
			"{ course_info_id: 101, unquoted_key: bad_json }",
		);
		zip.file(
			"analytics/stg_events__student_action.json",
			"NOT VALID JSON AT ALL",
		);
		const zipContent = await zip.generateAsync({ type: "arraybuffer" });

		await expect(run({ zip: zipContent })).rejects.toThrow(
			LOAD_ERRORS.MALFORMED_JSON("courses_courseuserstate.json"),
		);
	});

	it("gives CSV or HTML content in a .json file the malformed-JSON error", async () => {
		// CSV disguised as .json
		const fakeJsonCsv = new File(
			["action,category_id,id,problem_id\n1,101,1001,5\n"],
			"courses_courseuserstate.json",
			{ type: "application/json" },
		);

		await expect(run({ files: [fakeJsonCsv] })).rejects.toThrow(
			LOAD_ERRORS.MALFORMED_JSON("courses_courseuserstate.json"),
		);

		// HTML disguised as .json
		const fakeJsonHtml = new File(
			["<!DOCTYPE html><html><body><h1>Forbidden</h1></body></html>"],
			"courses_lessonuserstate.json",
			{ type: "application/json" },
		);

		await expect(run({ files: [fakeJsonHtml] })).rejects.toThrow(
			LOAD_ERRORS.MALFORMED_JSON("courses_lessonuserstate.json"),
		);
	});
});

describe("runPipeline faulty records", () => {
	it("rejects the whole load when a record is not a JSON object", async () => {
		const file = new File(
			['{"course_info_id": 1}\n42\n{"course_info_id": 2}\n'],
			"courses_courseuserstate.json",
		);

		await expect(run({ files: [file] })).rejects.toThrow(
			LOAD_ERRORS.INVALID_RECORDS(
				"courses_courseuserstate.json",
				"Record 2 is not a JSON object.",
			),
		);
	});

	it("rejects the whole load when a nested value is malformed", async () => {
		const valid = new File(
			['{"course_info_id": 1}\n'],
			"courses_courseuserstate.json",
		);
		const faulty = new File(
			['{"lesson_info_id": 1, "progress_data": {"problems": "not a list"}}\n'],
			"courses_lessonuserstate.json",
		);

		await expect(run({ files: [valid, faulty] })).rejects.toThrow(
			LOAD_ERRORS.INVALID_RECORDS(
				"courses_lessonuserstate.json",
				"progress_data.problems: 1 value is not a list.",
			),
		);
	});
});

describe("runPipeline", () => {
	it("reads the files one at a time and reports each, ending at 100 %", async () => {
		const zip = new JSZip();
		zip.file("courses_courseuserstate.json", '{"course_info_id": 1}\n');
		zip.file("courses_lessonuserstate.json", '{"lesson_info_id": 2}\n');
		zip.file("auth_user.json", '{"email": "a@b.c"}\n');
		const progress: { percent: number; currentFile?: string }[] = [];
		const result = await runPipeline(
			{ zip: await zip.generateAsync({ type: "arraybuffer" }) },
			"User:test",
			({ percent, currentFile }) => progress.push({ percent, currentFile }),
		);

		expect(result.filteredOutputs.map((o) => o.filename)).toEqual([
			"courses_courseuserstate.json",
			"courses_lessonuserstate.json",
		]);
		expect(progress).toEqual([
			{ percent: 0, currentFile: undefined },
			{ percent: 0, currentFile: "courses_courseuserstate.json" },
			{ percent: 50, currentFile: "courses_lessonuserstate.json" },
			{ percent: 100, currentFile: undefined },
		]);
	});

	it("rejects a selection with no listed files", async () => {
		await expect(
			run({ files: [new File(["{}"], "auth_user.json")] }),
		).rejects.toThrow(LOAD_ERRORS.NO_VALID_FILES);
	});
});
