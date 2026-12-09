// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Keeps the shared contract fixtures (fixtures/contracts/) consistent with
 * graph-payload-schema.json and the payload rules in schemas/schema-design.md.
 */
import fs from "node:fs";
import path from "node:path";
import Ajv from "ajv";
import { describe, expect, it } from "vitest";
import graphPayloadSchema from "../schemas/graph-payload-schema.json" with {
	type: "json",
};
import type { GraphPayload } from "./scrubber/graphTypes";
import { toChapterTitle } from "./scrubber/toGraph";

const REPO_ROOT = path.resolve(__dirname, "..");

function readRepoFile(relativePath: string): string {
	return fs.readFileSync(path.join(REPO_ROOT, relativePath), "utf-8");
}

// The hand-written reference payload and the scrubber's golden payload for
// the sample export (src/scrubber/goldenPayload.test.ts) pass the same checks.
const PAYLOAD_FIXTURES = [
	"fixtures/contracts/graph-payload-2.0.0.example.json",
	"fixtures/contracts/graph-payload-2.0.0.sample.json",
];

interface ChapterTitleCase {
	slug: string;
	title: string;
	is_default_chapter: boolean;
}
const chapterTitleCases = JSON.parse(
	readRepoFile("fixtures/contracts/chapter-titles.json"),
) as ChapterTitleCase[];

describe("fixtures/contracts/chapter-titles.json", () => {
	it("follows the chapter title rule", () => {
		expect(chapterTitleCases.length).toBeGreaterThanOrEqual(6);
		for (const { slug, title, is_default_chapter } of chapterTitleCases) {
			expect(toChapterTitle(slug)).toEqual({ title, is_default_chapter });
		}
	});

	it("covers the default chapter, a numbered chapter and a single word", () => {
		const slugs = chapterTitleCases.map((c) => c.slug);
		expect(slugs).toEqual(
			expect.arrayContaining(["none", "chapter-1", "introduction"]),
		);
	});
});

describe.each(PAYLOAD_FIXTURES)("%s", (fixturePath) => {
	const examplePayload = JSON.parse(readRepoFile(fixturePath)) as GraphPayload;
	const nodesById = new Map(examplePayload.nodes.map((n) => [n.id, n]));

	it("validates against schemas/graph-payload-schema.json", () => {
		const ajv = new Ajv({ allErrors: true });
		ajv.addFormat(
			"date-time",
			(value: string) => !Number.isNaN(Date.parse(value)),
		);
		const validate = ajv.compile(graphPayloadSchema);
		expect(validate(examplePayload), ajv.errorsText(validate.errors)).toBe(
			true,
		);
	});

	it("keys every node as <type>:<natural key>", () => {
		for (const node of examplePayload.nodes) {
			expect(node.id.startsWith(`${node.type}:`)).toBe(true);
		}
	});

	it("keys every edge as <type>:<source>:<target> and only references existing nodes", () => {
		for (const edge of examplePayload.edges) {
			expect(edge.id).toBe(`${edge.type}:${edge.source}:${edge.target}`);
			expect(nodesById.has(edge.source)).toBe(true);
			expect(nodesById.has(edge.target)).toBe(true);
		}
	});

	it("derives Chapter ids and titles from course_slug and chapter_slug", () => {
		const chapters = examplePayload.nodes.filter((n) => n.type === "Chapter");
		expect(chapters.length).toBeGreaterThan(0);
		for (const chapter of chapters) {
			const { course_slug, chapter_slug, title, is_default_chapter } =
				chapter.properties;
			expect(chapter.id).toBe(`Chapter:${course_slug}/${chapter_slug}`);
			expect(toChapterTitle(String(chapter_slug))).toEqual({
				title,
				is_default_chapter,
			});
		}
	});

	it("points PART_OF edges from child to parent only", () => {
		const allowed = new Set([
			"Chapter->Course",
			"Lesson->Chapter",
			"PracticeSet->Chapter",
		]);
		const partOf = examplePayload.edges.filter((e) => e.type === "PART_OF");
		expect(partOf.length).toBeGreaterThan(0);
		for (const edge of partOf) {
			const pair = `${nodesById.get(edge.source)?.type}->${nodesById.get(edge.target)?.type}`;
			expect(allowed.has(pair)).toBe(true);
		}
	});

	it("only links a Chapter to a Course whose slug matches its course_slug", () => {
		for (const edge of examplePayload.edges) {
			const source = nodesById.get(edge.source);
			const target = nodesById.get(edge.target);
			if (edge.type !== "PART_OF" || source?.type !== "Chapter") continue;
			expect(target?.properties.slug).toBe(source.properties.course_slug);
		}
	});

	it("covers the cases the contract calls out", () => {
		const courses = examplePayload.nodes.filter((n) => n.type === "Course");
		const hasPartOf = (id: string) =>
			examplePayload.edges.some((e) => e.type === "PART_OF" && e.source === id);

		// a resolved and an unresolved course
		expect(courses.some((c) => typeof c.properties.slug === "string")).toBe(
			true,
		);
		expect(courses.some((c) => !("slug" in c.properties))).toBe(true);
		// a default chapter and a chapter whose course is unresolved
		const chapters = examplePayload.nodes.filter((n) => n.type === "Chapter");
		expect(chapters.some((c) => c.properties.is_default_chapter === true)).toBe(
			true,
		);
		expect(chapters.some((c) => !hasPartOf(c.id))).toBe(true);
		// lessons and practice sets both with and without a chapter
		for (const type of ["Lesson", "PracticeSet"]) {
			const ofType = examplePayload.nodes.filter((n) => n.type === type);
			expect(ofType.some((n) => hasPartOf(n.id))).toBe(true);
			expect(ofType.some((n) => !hasPartOf(n.id))).toBe(true);
		}
		// answered events in more than one chapter, and aggregate warnings
		const answeredChapters = new Set(
			examplePayload.nodes
				.filter(
					(n) =>
						n.type === "StudentActionEvent" &&
						n.properties.action === "answered_solvable",
				)
				.map((n) => `${n.properties.course_slug}/${n.properties.chapter_slug}`),
		);
		expect(answeredChapters.size).toBeGreaterThan(1);
		expect(examplePayload.warnings?.length).toBeGreaterThan(0);
	});
});
