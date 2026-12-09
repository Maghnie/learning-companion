// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { findRendererPids, hashOutput } from "./measure-load";

const SAMPLE_ZIP = path.resolve(__dirname, "../public/sample_export.zip");

function loadSampleZip(): ArrayBuffer {
	const buffer = fs.readFileSync(SAMPLE_ZIP);
	return buffer.buffer.slice(
		buffer.byteOffset,
		buffer.byteOffset + buffer.byteLength,
	);
}

describe("hashOutput", () => {
	it("does not depend on when the export is scrubbed", async () => {
		const first = await hashOutput(loadSampleZip());
		await new Promise((resolve) => setTimeout(resolve, 5));
		expect(await hashOutput(loadSampleZip())).toBe(first);
	});

	it("changes when the scrubbed data changes", async () => {
		const zip = await JSZip.loadAsync(loadSampleZip());
		zip.remove("analytics/stg_events__student_action.json");
		const fewerEvents = await zip.generateAsync({ type: "arraybuffer" });
		expect(await hashOutput(fewerEvents)).not.toBe(
			await hashOutput(loadSampleZip()),
		);
	});
});

describe("findRendererPids", () => {
	const ps = [
		"  10     1 node scripts/run-ts.mjs",
		"  11    10 /chrome --headless",
		"  12    11 /chrome --type=renderer --lang=en",
		"  13    11 /chrome --type=gpu-process",
		"  14    13 /chrome --type=renderer",
		"  20     1 /chrome --type=renderer",
	].join("\n");

	it("finds renderers anywhere below the root, and no others", () => {
		expect(findRendererPids(ps, 10)).toEqual([12, 14]);
	});
});
