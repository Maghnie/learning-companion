// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
	formatReport,
	measurePayload,
	resolveExportPath,
} from "./measure-payload";

const REPO_ROOT = path.resolve(__dirname, "..");
// The bridge bundle: small, and built to hit every course-resolution case.
const SAMPLE_ZIP = path.join(REPO_ROOT, "fixtures/bridge_export.zip");

describe("resolveExportPath", () => {
	it("reads relative paths from the repo root", () => {
		expect(resolveExportPath("data/data_heavy.zip")).toBe(
			path.join(REPO_ROOT, "data/data_heavy.zip"),
		);
		expect(resolveExportPath("fixtures/bridge_export.zip")).toBe(SAMPLE_ZIP);
	});

	it("keeps absolute paths", () => {
		// From the OS temp dir: "/tmp/..." is only absolute on POSIX; Windows
		// resolves it against the current drive ("C:\tmp\...").
		const absolute = path.join(os.tmpdir(), "export.zip");
		expect(resolveExportPath(absolute)).toBe(absolute);
	});
});

describe("measure-payload on the bridge export", () => {
	it("reports counts, course resolution and dropped files", async () => {
		const zip = fs.readFileSync(SAMPLE_ZIP);
		const report = await measurePayload(
			zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength),
		);

		expect(report.nodeCounts).toMatchObject({
			Course: 4,
			Chapter: 5,
			Lesson: 5,
		});
		expect(report.edgeCounts.PART_OF).toBeGreaterThan(0);
		expect(report.payloadBytes).toBeGreaterThan(0);
		expect(report.courses.map((c) => c.slug_source)).toEqual([
			"recommendation",
			"version_upgrade",
			"started_ts_match",
			null,
		]);
		expect(report.droppedFiles).toEqual([
			"categories_categoryuserstate.json",
			"stats_userprobleminteraction.json",
		]);
		expect(report.warnings).not.toContainEqual(
			expect.stringContaining("Schema not found"),
		);

		const text = formatReport(report);
		expect(text).toContain(
			"| 103 | logic-puzzles | Logic Puzzles | started_ts_match |",
		);
		expect(text).toContain("| 104 | – | – | **unresolved** |");
		expect(text).toContain(
			"### Courses (4: 1 recommendation, 1 started_ts_match, 1 unresolved, 1 version_upgrade)",
		);
	});
});
