// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The scrubber's output for the bridge export (fixtures/bridge_export.zip,
 * which exercises every bridge case), committed as
 * fixtures/contracts/graph-payload-2.0.0.sample.json; src/contracts.test.ts
 * checks it against the payload schema. After changing the scrubber or the
 * bridge export, regenerate it with
 *   UPDATE_GOLDEN=1 npx vitest run src/scrubber/goldenPayload.test.ts
 * and review the diff.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import schema from "../../schemas/export-schema.json" with { type: "json" };
import { extractJsonFilesFromZip } from "../data/zipUtils";
import type { GraphPayload } from "./graphTypes";
import { parseExportFile } from "./parse";
import { buildGraph } from "./toGraph";
import type { ExportSchema } from "./types";

const REPO_ROOT = path.resolve(__dirname, "../..");
const BRIDGE_ZIP = path.join(REPO_ROOT, "fixtures/bridge_export.zip");
const GOLDEN_PAYLOAD_PATH = path.join(
	REPO_ROOT,
	"fixtures/contracts/graph-payload-2.0.0.sample.json",
);

// Fixed so the file only changes when the payload does.
const USER_NODE_ID = "User:sample-pseudonym-token";
const GENERATED_AT = "2026-10-14T00:00:00.000Z";

/** Pretty JSON with one node, edge or warning per line, so diffs stay readable. */
function serialize(payload: GraphPayload): string {
	const list = (items: unknown[]) =>
		`[\n${items.map((item) => `    ${JSON.stringify(item)}`).join(",\n")}\n  ]`;
	const fields = Object.entries(payload).map(
		([key, value]) =>
			`  ${JSON.stringify(key)}: ${Array.isArray(value) ? list(value) : JSON.stringify(value)}`,
	);
	return `{\n${fields.join(",\n")}\n}\n`;
}

async function scrubBridgeExport(): Promise<GraphPayload> {
	const zip = fs.readFileSync(BRIDGE_ZIP);
	const files = await extractJsonFilesFromZip(
		zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength),
	);
	files.sort((a, b) => a.filename.localeCompare(b.filename));
	const outputs = files.map(
		(f) =>
			parseExportFile(f.filename, f.jsonText, schema as ExportSchema).output,
	);
	return {
		...buildGraph(outputs, USER_NODE_ID).payload,
		generated_at: GENERATED_AT,
	};
}

describe("golden payload (bridge export → graph-payload-2.0.0.sample.json)", () => {
	it("matches the committed golden file", async () => {
		const payload = await scrubBridgeExport();
		const serialized = serialize(payload);
		expect(JSON.parse(serialized)).toEqual(payload);
		if (process.env.UPDATE_GOLDEN === "1") {
			fs.writeFileSync(GOLDEN_PAYLOAD_PATH, serialized);
		}
		// A Windows checkout (core.autocrlf) turns the file's LFs into CRLFs.
		const golden = fs
			.readFileSync(GOLDEN_PAYLOAD_PATH, "utf-8")
			.replace(/\r\n/g, "\n");
		expect(serialized).toBe(golden);
	});

	it("is the same on a second run (idempotent ids)", async () => {
		const [first, second] = [
			await scrubBridgeExport(),
			await scrubBridgeExport(),
		];
		expect(second).toEqual(first);
	});
});
