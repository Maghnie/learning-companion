// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Runs the scrubber on a local export zip and prints what it would keep:
 * node/edge counts per type, payload size, timings, warnings, and how every
 * course was resolved.
 *
 *   npm run measure:payload -- data/data_heavy.zip
 *
 * A relative path is read from the repo root (where the gitignored `data/`
 * directory lives), whatever directory npm runs the script from.
 * Everything happens locally; nothing is uploaded or written. Raw exports
 * contain PII: never commit them. The printed report holds only scrubbed
 * data (counts, public course slugs/names) and is meant to be pasted into
 * the PR.
 */
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";
import schema from "../schemas/export-schema.json" with { type: "json" };
import { extractJsonFilesFromZip, isListedFile } from "../src/data/zipUtils";
import type { GraphPayload } from "../src/scrubber/graphTypes";
import { parseExportFile } from "../src/scrubber/parse";
import { buildGraph, type UnresolvedCounts } from "../src/scrubber/toGraph";
import type { ExportSchema } from "../src/scrubber/types";

const REPO_ROOT = path.resolve(
	path.dirname(fileURLToPath(import.meta.url)),
	"..",
);

/** Absolute paths are kept; relative ones are taken from the repo root. */
export function resolveExportPath(zipPath: string): string {
	return path.resolve(REPO_ROOT, zipPath);
}

export interface PayloadReport {
	nodeCounts: Record<string, number>;
	edgeCounts: Record<string, number>;
	payloadBytes: number;
	scrubMs: number;
	buildMs: number;
	unresolved: UnresolvedCounts;
	/** export files the manifest does not allow; dropped unread */
	droppedFiles: string[];
	warnings: string[];
	courses: {
		course_info_id: number;
		slug: string | null;
		name: string | null;
		slug_source: string | null;
	}[];
}

export async function measurePayload(zip: ArrayBuffer): Promise<PayloadReport> {
	const files = await extractJsonFilesFromZip(zip);

	const scrubStart = performance.now();
	const outputs = files.map(
		(f) =>
			parseExportFile(f.filename, f.jsonText, schema as ExportSchema).output,
	);
	const buildStart = performance.now();
	const { payload, unresolved } = buildGraph(outputs, "User:measure-payload");
	const buildEnd = performance.now();

	const droppedFiles = Object.values((await JSZip.loadAsync(zip)).files)
		.filter((f) => !f.dir)
		.map((f) => f.name.split("/").pop() ?? f.name)
		.filter((name) => !isListedFile(name));

	return {
		nodeCounts: countBy(payload.nodes.map((n) => n.type)),
		edgeCounts: countBy(payload.edges.map((e) => e.type)),
		payloadBytes: new TextEncoder().encode(JSON.stringify(payload)).length,
		scrubMs: buildStart - scrubStart,
		buildMs: buildEnd - buildStart,
		unresolved,
		droppedFiles: droppedFiles.sort(),
		warnings: payload.warnings ?? [],
		courses: buildCourseTable(payload),
	};
}

function countBy(values: string[]): Record<string, number> {
	const counts: Record<string, number> = {};
	for (const value of [...values].sort())
		counts[value] = (counts[value] ?? 0) + 1;
	return counts;
}

function buildCourseTable(payload: GraphPayload): PayloadReport["courses"] {
	const toText = (value: unknown) => (typeof value === "string" ? value : null);
	return payload.nodes
		.filter((n) => n.type === "Course")
		.map((n) => ({
			course_info_id: Number(n.properties.course_info_id),
			slug: toText(n.properties.slug),
			name: toText(n.properties.name),
			slug_source: toText(n.properties.slug_source),
		}))
		.sort((a, b) => a.course_info_id - b.course_info_id);
}

/** Markdown, ready to paste into a PR comment. */
export function formatReport(report: PayloadReport): string {
	const table = (header: string[], rows: (string | number)[][]) =>
		[
			`| ${header.join(" | ")} |`,
			`|${header.map(() => "---").join("|")}|`,
			...rows.map((r) => `| ${r.join(" | ")} |`),
		].join("\n");
	const sumCounts = (counts: Record<string, number>) =>
		Object.values(counts).reduce((a, b) => a + b, 0);
	const bySource = countBy(
		report.courses.map((c) => c.slug_source ?? "unresolved"),
	);

	return [
		"### Payload",
		table(
			["", "value"],
			[
				[
					"JSON size",
					`${(report.payloadBytes / 1024).toFixed(1)} KiB (${report.payloadBytes} bytes)`,
				],
				["scrub time", `${report.scrubMs.toFixed(0)} ms`],
				["graph build time", `${report.buildMs.toFixed(0)} ms`],
			],
		),
		"",
		`### Nodes (${sumCounts(report.nodeCounts)})`,
		table(["type", "count"], Object.entries(report.nodeCounts)),
		"",
		`### Edges (${sumCounts(report.edgeCounts)})`,
		table(["type", "count"], Object.entries(report.edgeCounts)),
		"",
		"### Unresolved",
		table(["kind", "count"], Object.entries(report.unresolved)),
		"",
		`### Courses (${report.courses.length}: ${Object.entries(bySource)
			.map(([source, n]) => `${n} ${source}`)
			.join(", ")})`,
		table(
			["course_info_id", "slug", "name", "slug_source"],
			report.courses.map((c) => [
				c.course_info_id,
				c.slug ?? "–",
				c.name ?? "–",
				c.slug_source ?? "**unresolved**",
			]),
		),
		"",
		`### Warnings (${report.warnings.length})`,
		...(report.warnings.length > 0
			? report.warnings.map((w) => `- ${w}`)
			: ["none"]),
		"",
		`### Files dropped unread (not in the manifest): ${report.droppedFiles.length}`,
		report.droppedFiles.join(", ") || "none",
		"",
	].join("\n");
}

export async function main(args: string[]): Promise<number> {
	const [zipPath] = args;
	if (!zipPath) {
		console.error(
			"usage: npm run measure:payload -- <export.zip, relative to the repo root>",
		);
		return 2;
	}
	const resolved = resolveExportPath(zipPath);
	if (!fs.existsSync(resolved)) {
		console.error(`No such file: ${resolved}`);
		return 1;
	}
	const buffer = fs.readFileSync(resolved);
	const report = await measurePayload(
		buffer.buffer.slice(
			buffer.byteOffset,
			buffer.byteOffset + buffer.byteLength,
		),
	);
	console.log(formatReport(report));
	return 0;
}
