// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// @vitest-environment jsdom
// Runs the scrubber in an emulated Web Worker; in the Node environment that
// drops the coverage of every module the worker loads.
import { describe, expect, it } from "vitest";
import { LOAD_ERRORS } from "./load-errors";
import { processExport, startPipelineWorker } from "./pipelineClient";
import { getSessionUserNodeId } from "./store";

const makeCourseFile = (id: number) =>
	new File(
		[`{"course_info_id": ${id}, "percent_complete": 10}\n`],
		"courses_courseuserstate.json",
		{ type: "application/json" },
	);

describe("processExport", () => {
	it("scrubs in the worker with this session's pseudonym", async () => {
		const progress: number[] = [];
		const result = await processExport({ files: [makeCourseFile(7)] }, (p) =>
			progress.push(p.percent),
		);
		expect(result.payload.nodes.map((n) => n.id)).toEqual(
			expect.arrayContaining([getSessionUserNodeId(), "Course:7"]),
		);
		expect(progress.at(-1)).toBe(100);
	});

	it("gives overlapping runs their own results", async () => {
		const [first, second] = await Promise.all([
			processExport({ files: [makeCourseFile(1)] }, () => {}),
			processExport({ files: [makeCourseFile(2)] }, () => {}),
		]);
		expect(first.payload.nodes.map((n) => n.id)).toContain("Course:1");
		expect(second.payload.nodes.map((n) => n.id)).toContain("Course:2");
		expect(second.payload.nodes.map((n) => n.id)).not.toContain("Course:1");
	});

	it("rejects with the pipeline's message", async () => {
		await expect(
			processExport({ files: [new File(["hello"], "notes.txt")] }, () => {}),
		).rejects.toThrow(LOAD_ERRORS.NO_VALID_FILES);
	});

	it("replaces a worker that failed between runs instead of waiting on it", async () => {
		const failed = startPipelineWorker();
		failed.dispatchEvent(new Event("error"));
		expect(startPipelineWorker()).not.toBe(failed);
		const result = await processExport(
			{ files: [makeCourseFile(3)] },
			() => {},
		);
		expect(result.payload.nodes.map((n) => n.id)).toContain("Course:3");
	});
});
