// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import schema from "../../schemas/export-schema.json" with { type: "json" };

import type { EdgeType, NodeType } from "./graphTypes";
import { parseExportFile } from "./parse";
import { buildGraph } from "./toGraph";
import type { FilteredOutput } from "./types";

const REPO_ROOT = path.resolve(__dirname, "../..");
/** The small bundle built to hit every bridge case, not the demo sample. */
const BRIDGE_EXPORT_DIR = path.join(REPO_ROOT, "fixtures/bridge_export");

const MANIFEST_FILES = [
	{
		filename: "courses_courseuserstate.json",
		dir: "production",
		expectedCount: 4,
	},
	{
		filename: "courses_courseuserrecommendation.json",
		dir: "production",
		expectedCount: 2,
	},
	{
		filename: "courses_lessonuserstate.json",
		dir: "production",
		expectedCount: 5,
	},
	{
		filename: "practice_practiceuserstate.json",
		dir: "production",
		expectedCount: 3,
	},
	{
		filename: "stg_events__student_action.json",
		dir: "analytics",
		// 21 rows minus viewed_solvable and advanced_to_next_step (action allowlist)
		expectedCount: 19,
	},
];

const PII_FIELDS = [
	"email",
	"first_name",
	"last_name",
	"ip_address",
	"user_agent",
	"latitude",
	"longitude",
	"lat",
	"long",
	"stripe_id",
	"primary",
	"verified",
	"ident",
	"user_id",
	"phone",
	"address",
	"birthday",
	"gender",
	"age",
	"ssn",
	"social_security",
	"credit_card",
];

describe("Bridge Export Bundle", () => {
	it("parses all bridge export files without scrubber errors or warnings", () => {
		const outputs: FilteredOutput[] = [];

		for (const item of MANIFEST_FILES) {
			const filePath = path.join(BRIDGE_EXPORT_DIR, item.dir, item.filename);
			expect(fs.existsSync(filePath)).toBe(true);

			const jsonText = fs.readFileSync(filePath, "utf-8");
			const output = parseExportFile(item.filename, jsonText, schema).output;

			expect(output.warnings).toBeUndefined();
			expect(output.data).toHaveLength(item.expectedCount);
			outputs.push(output);
		}

		// Build graph payload from all outputs
		const userNodeId = "User:test-sample-token";
		const payload = buildGraph(outputs, userNodeId).payload;

		// The bridge cases the sample is built to cover; no row-level warnings.
		expect(payload.warnings).toEqual([
			"PracticeSet 301 matches more than one chapter: computer-science-fundamentals/control-flow (2 events), computer-science-fundamentals/basics-of-programming (1 event); using computer-science-fundamentals/control-flow",
			"1 course could not be matched to a slug",
			"1 lesson could not be matched to a chapter",
			"1 practice set could not be matched to a chapter",
			"2 answered events could not be matched to a lesson or practice set",
		]);
		expect(payload.schema_version).toBe("2.0.0");

		// Node Types verification
		const nodeTypes = new Set(payload.nodes.map((n) => n.type));
		const expectedNodeTypes: NodeType[] = [
			"User",
			"Course",
			"Lesson",
			"PracticeSet",
			"Chapter",
			"StudentActionEvent",
		];
		for (const nodeType of expectedNodeTypes) {
			expect(nodeTypes.has(nodeType)).toBe(true);
		}
		expect(
			payload.nodes.find((n) => n.id === "Chapter:logic-puzzles/none")
				?.properties,
		).toMatchObject({ title: "General", is_default_chapter: true });
		const slugSources = payload.nodes
			.filter((n) => n.type === "Course")
			.map((n) => n.properties.slug_source ?? null);
		expect(slugSources).toEqual([
			"recommendation",
			"version_upgrade",
			"started_ts_match",
			null,
		]);

		// Edge Types verification
		const edgeTypes = new Set(payload.edges.map((e) => e.type));
		const expectedEdgeTypes: EdgeType[] = [
			"ENROLLED_IN",
			"COMPLETED",
			"ATTEMPTED",
			"PRACTICED",
			"PART_OF",
		];
		for (const edgeType of expectedEdgeTypes) {
			expect(edgeTypes.has(edgeType)).toBe(true);
		}

		// Non-derivation and PII verification
		for (const node of payload.nodes) {
			for (const pii of PII_FIELDS) {
				expect(node.properties).not.toHaveProperty(pii);
			}
		}
		for (const edge of payload.edges) {
			if (edge.properties) {
				for (const pii of PII_FIELDS) {
					expect(edge.properties).not.toHaveProperty(pii);
				}
			}
		}
	});
});
