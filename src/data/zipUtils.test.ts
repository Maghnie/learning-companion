// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { LOAD_ERRORS } from "./load-errors";
import {
	extractJsonFilesFromZip,
	listInputEntries,
	readEntryText,
} from "./zipUtils";

/** Reads the selection as the pipeline does, keeping each listed file's text. */
async function readSelection(files: File[]) {
	const results = [];
	for (const entry of await listInputEntries(files)) {
		results.push({
			filename: entry.filename,
			jsonText: await readEntryText(entry),
		});
	}
	return results;
}

describe("zipUtils", () => {
	it("extracts json files from a zip archive", async () => {
		const zip = new JSZip();
		zip.file(
			"production/courses_courseuserstate.json",
			'{"course_info_id": 1}\n',
		);
		zip.file(
			"analytics/stg_events__student_action.json",
			'{"action": "test"}\n',
		);

		const zipContent = await zip.generateAsync({ type: "arraybuffer" });
		const extracted = await extractJsonFilesFromZip(zipContent);

		expect(extracted).toHaveLength(2);
		expect(extracted).toEqual([
			{
				filename: "courses_courseuserstate.json",
				jsonText: '{"course_info_id": 1}\n',
			},
			{
				filename: "stg_events__student_action.json",
				jsonText: '{"action": "test"}\n',
			},
		]);
	});

	it("processes a mix of zip and json files", async () => {
		const zip = new JSZip();
		zip.file("courses_lessonuserstate.json", '{"key": "value"}');
		const zipContent = await zip.generateAsync({ type: "blob" });
		const zipFile = new File([zipContent], "export.zip", {
			type: "application/zip",
		});

		const jsonFile = new File(
			['{"json_key": 123}'],
			"practice_practiceuserstate.json",
			{
				type: "application/json",
			},
		);

		const results = await readSelection([zipFile, jsonFile]);

		expect(results).toHaveLength(2);
		expect(results).toEqual([
			{
				filename: "courses_lessonuserstate.json",
				jsonText: '{"key": "value"}',
			},
			{
				filename: "practice_practiceuserstate.json",
				jsonText: '{"json_key": 123}',
			},
		]);
	});

	it("processes multi-line NDJSON / pretty-printed JSON records without throwing errors", async () => {
		const multilineJson = `{\n  "account_type": "student",\n  "action": "started_course"\n}\n{\n  "account_type": "student",\n  "action": "finished_lesson"\n}`;
		const jsonFile = new File(
			[multilineJson],
			"stg_events__student_action.json",
			{
				type: "application/json",
			},
		);

		const results = await readSelection([jsonFile]);
		expect(results).toHaveLength(1);
		expect(results[0]).toEqual({
			filename: "stg_events__student_action.json",
			jsonText: multilineJson,
		});
	});

	it("skips CSV files, even one named like a listed file", async () => {
		const zip = new JSZip();
		zip.file(
			"production/courses_courseuserstate.csv",
			"course_info_id,percent_complete\n101,50\n",
		);
		const zipContent = await zip.generateAsync({ type: "arraybuffer" });

		expect(await extractJsonFilesFromZip(zipContent)).toEqual([]);
	});

	it("skips files the schema does not list, without reading them", async () => {
		// A read of a skipped file would reject.
		const makeUnreadableFile = (name: string) => {
			const file = new File(["x"], name);
			file.text = () => Promise.reject(new Error(`read ${name}`));
			return file;
		};
		expect(
			await listInputEntries([
				makeUnreadableFile("auth_user.json"),
				makeUnreadableFile("notes.txt"),
			]),
		).toEqual([]);

		const zip = new JSZip();
		zip.file("production/courses_courseuserstate.json", '{"a": 1}\n');
		zip.file("production/stats_userprobleminteraction.csv", "a,b\n1,2\n");
		zip.file("production/auth_user.json", "NOT JSON");
		zip.file("readme.txt", "hello");
		const zipContent = await zip.generateAsync({ type: "arraybuffer" });

		const extracted = await extractJsonFilesFromZip(zipContent);
		expect(extracted.map((f) => f.filename)).toEqual([
			"courses_courseuserstate.json",
		]);

		const loose = await readSelection([
			new File(["NOT JSON"], "auth_user.json"),
			new File(["hello"], "notes.txt"),
		]);
		expect(loose).toEqual([]);
	});

	it("throws helpful error when input file exceeds maximum allowed file size limit", async () => {
		const oversizedFile = new File(["a"], "courses_courseuserstate.json", {
			type: "application/json",
		});
		Object.defineProperty(oversizedFile, "size", {
			value: 201 * 1024 * 1024,
		});

		await expect(listInputEntries([oversizedFile])).rejects.toThrow(
			LOAD_ERRORS.FILE_TOO_LARGE("courses_courseuserstate.json", 200),
		);
	});
});
