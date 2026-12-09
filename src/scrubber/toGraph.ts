// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	type Bridge,
	buildBridge,
	type ContentLocation,
	FILES,
} from "./bridge";
import {
	type EdgeType,
	GRAPH_SCHEMA_VERSION,
	type GraphEdge,
	type GraphNode,
	type GraphPayload,
	type JSONPrimitive,
	type NodeProperties,
	type NodeType,
} from "./graphTypes";
import type { FilteredOutput } from "./types";
import {
	getProblems,
	isPlainObject,
	pluralize,
	type Row,
	toNonEmptyString,
} from "./values";

/** Items the bridge could not resolve, counted for the warnings and the UI. */
export interface UnresolvedCounts {
	/** Course nodes without a slug */
	courses: number;
	/** Lesson nodes without a chapter */
	lessons: number;
	/** PracticeSet nodes without a chapter */
	practiceSets: number;
	/** answered_solvable events that match no lesson or practice set */
	answeredEvents: number;
	/** bridge conflicts (one warning each) */
	conflicts: number;
}

export interface GraphBuildResult {
	payload: GraphPayload;
	unresolved: UnresolvedCounts;
}

/**
 * Builds the payload from the scrubbed files, with `userNodeId` (the
 * pseudonym) as the learner. Two passes, because files arrive in any order
 * and a node's slugs can come from any other file: the resolution tables
 * (bridge.ts) are built from every file first, then rows become nodes and
 * edges.
 */
export function buildGraph(
	outputs: FilteredOutput[],
	userNodeId: string,
): GraphBuildResult {
	const bridge = buildBridge(outputs);
	const nodes = new Map<string, GraphNode>();
	const edges = new Map<string, GraphEdge>();
	const warnings: string[] = [];
	const missing = {
		courses: new Set<string>(),
		lessons: new Set<string>(),
		practiceSets: new Set<string>(),
	};

	upsertNode(nodes, userNodeId, "User", {});

	for (const output of outputs) {
		if (output.warnings) warnings.push(...output.warnings);
		// Skip files that produced no data.
		if (output.data.length === 0) continue;

		const mapper = FILE_MAPPERS[output.filename];
		if (!mapper) {
			warnings.push(`No graph mapping for file: ${output.filename}`);
			continue;
		}

		output.data.forEach((record, index) => {
			mapper({
				record,
				index,
				userNodeId,
				nodes,
				edges,
				warnings,
				filename: output.filename,
				bridge,
				missing,
			});
		});
	}

	linkChaptersToCourses(nodes, edges, bridge);

	const unresolved: UnresolvedCounts = {
		courses: missing.courses.size,
		lessons: missing.lessons.size,
		practiceSets: missing.practiceSets.size,
		answeredEvents: bridge.unbridgedAnsweredEvents,
		conflicts: bridge.warnings.length,
	};
	warnings.push(...bridge.warnings, ...describeUnresolved(unresolved));

	const payload: GraphPayload = {
		schema_version: GRAPH_SCHEMA_VERSION,
		generated_at: new Date().toISOString(),
		nodes: Array.from(nodes.values()),
		edges: Array.from(edges.values()),
	};
	if (warnings.length > 0) payload.warnings = warnings;
	return { payload, unresolved };
}

/** One aggregate line per kind, never one per row (schema-design.md). */
function describeUnresolved(counts: UnresolvedCounts): string[] {
	const lines: string[] = [];
	if (counts.courses > 0) {
		lines.push(
			`${pluralize(counts.courses, "course")} could not be matched to a slug`,
		);
	}
	if (counts.lessons > 0) {
		lines.push(
			`${pluralize(counts.lessons, "lesson")} could not be matched to a chapter`,
		);
	}
	if (counts.practiceSets > 0) {
		lines.push(
			`${pluralize(counts.practiceSets, "practice set")} could not be matched to a chapter`,
		);
	}
	if (counts.answeredEvents > 0) {
		lines.push(
			`${pluralize(counts.answeredEvents, "answered event")} could not be matched to a lesson or practice set`,
		);
	}
	return lines;
}

/**
 * Words that, followed by a number, make up a whole chapter name
 * ("chapter-6" is "Chapter 6"). After any other slug a trailing number only
 * tells Brilliant's slugs apart and is dropped ("introduction-98" is
 * "Introduction").
 */
const NUMBERED_CHAPTER_WORDS = new Set([
	"chapter",
	"level",
	"part",
	"unit",
	"day",
	"week",
	"module",
	"section",
	"stage",
]);

/**
 * Chapter title rule (schema-design.md): `none` means the course has no
 * chapters and becomes "General". Any other slug loses a trailing `-<digits>`
 * unless the rest is a single word of NUMBERED_CHAPTER_WORDS, then is split
 * on `-` with the first character of each part upper-cased.
 */
export function toChapterTitle(chapterSlug: string): {
	title: string;
	is_default_chapter: boolean;
} {
	if (chapterSlug === "none")
		return { title: "General", is_default_chapter: true };
	const words = chapterSlug.split("-");
	if (
		words.length > 1 &&
		/^\d+$/.test(words[words.length - 1]) &&
		!(words.length === 2 && NUMBERED_CHAPTER_WORDS.has(words[0].toLowerCase()))
	)
		words.pop();
	const title = words
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
	return { title, is_default_chapter: false };
}

interface MapperArgs {
	record: Row;
	index: number;
	userNodeId: string;
	nodes: Map<string, GraphNode>;
	edges: Map<string, GraphEdge>;
	warnings: string[];
	filename: string;
	bridge: Bridge;
	/** ids of emitted nodes the bridge could not resolve */
	missing: {
		courses: Set<string>;
		lessons: Set<string>;
		practiceSets: Set<string>;
	};
}
type Mapper = (args: MapperArgs) => void;

function toJSONPrimitive(value: unknown): JSONPrimitive {
	if (value === null || value === undefined) return null;
	if (
		typeof value === "string" ||
		typeof value === "number" ||
		typeof value === "boolean"
	) {
		return value;
	}
	// Unreachable: export-schema.json allows only scalar columns.
	return String(value);
}

/** Projects a subset of `record`'s own keys into NodeProperties, skipping absent keys. */
function pickProperties(record: Row, keys: string[]): NodeProperties {
	const props: NodeProperties = {};
	for (const key of keys) {
		if (key in record) props[key] = toJSONPrimitive(record[key]);
	}
	return props;
}

/**
 * Counts from a lesson's or practice set's allowlisted `progress_data.problems`:
 * how many problems are recorded, and for how many the learner opened the
 * solution. Only counts reach the payload, never the problems themselves.
 * Empty when the row has no problem list.
 */
function countProblemProgress(record: Row): NodeProperties {
	const progress = record.progress_data;
	if (!isPlainObject(progress) || !Array.isArray(progress.problems)) return {};
	const problems = getProblems(record);
	return {
		problems_recorded: problems.length,
		solutions_viewed: problems.filter((p) => p.viewed_solution === true).length,
	};
}

/** Creates a node, or shallow-merges properties into an existing one with the same id. */
function upsertNode(
	nodes: Map<string, GraphNode>,
	id: string,
	type: NodeType,
	newProperties: NodeProperties,
): GraphNode {
	const existing = nodes.get(id);
	if (existing) {
		existing.properties = { ...existing.properties, ...newProperties };
		return existing;
	}
	const node: GraphNode = { id, type, properties: newProperties };
	nodes.set(id, node);
	return node;
}

/** Adds an edge; a later row for the same (type, source, target) replaces it. */
function addEdge(
	edges: Map<string, GraphEdge>,
	type: EdgeType,
	source: string,
	target: string,
	edgeProperties?: NodeProperties,
): void {
	const id = `${type}:${source}:${target}`;
	edges.set(id, {
		id,
		type,
		source,
		target,
		...(edgeProperties ? { properties: edgeProperties } : {}),
	});
}

function toChapterNodeId(courseSlug: string, chapterSlug: string): string {
	return `Chapter:${courseSlug}/${chapterSlug}`;
}

/** Chapter ids are composite: chapter slugs repeat across courses. */
function ensureChapter(
	nodes: Map<string, GraphNode>,
	courseSlug: string,
	chapterSlug: string,
): string {
	const id = toChapterNodeId(courseSlug, chapterSlug);
	if (!nodes.has(id)) {
		upsertNode(nodes, id, "Chapter", {
			course_slug: courseSlug,
			chapter_slug: chapterSlug,
			...toChapterTitle(chapterSlug),
		});
	}
	return id;
}

/** Slug properties of a bridged Lesson/PracticeSet. */
function toLocationProperties(location: ContentLocation): NodeProperties {
	return {
		...(location.content_slug ? { content_slug: location.content_slug } : {}),
		course_slug: location.course_slug,
		chapter_slug: location.chapter_slug,
	};
}

function linkToChapter(
	nodes: Map<string, GraphNode>,
	edges: Map<string, GraphEdge>,
	childId: string,
	location: ContentLocation,
): void {
	const chapterId = ensureChapter(
		nodes,
		location.course_slug,
		location.chapter_slug,
	);
	addEdge(edges, "PART_OF", childId, chapterId);
}

/**
 * Chapter → Course once every Course node exists. A chapter whose course
 * is unresolved keeps its course_slug and gets no edge.
 */
function linkChaptersToCourses(
	nodes: Map<string, GraphNode>,
	edges: Map<string, GraphEdge>,
	bridge: Bridge,
): void {
	for (const node of nodes.values()) {
		if (node.type !== "Chapter") continue;
		const courseId = bridge.courseIdBySlug.get(
			String(node.properties.course_slug),
		);
		if (courseId === undefined) continue;
		const courseNodeId = `Course:${courseId}`;
		if (!nodes.has(courseNodeId)) continue;
		addEdge(edges, "PART_OF", node.id, courseNodeId);
	}
}

// Per-file mappers. The learner is ENROLLED_IN a course, ATTEMPTED a lesson
// or PRACTICED a practice set (and COMPLETED one, once a completion time
// shows up), and ATTEMPTED each event. PART_OF (child -> parent) comes from
// the bridge.

const mapCourseUserState: Mapper = ({
	record,
	index,
	userNodeId,
	nodes,
	edges,
	warnings,
	filename,
	bridge,
	missing,
}) => {
	const courseInfoId = record.course_info_id;
	if (typeof courseInfoId !== "number") {
		warnings.push(`${filename}[${index}]: missing course_info_id, row skipped`);
		return;
	}
	const courseNodeId = `Course:${courseInfoId}`;
	const resolved = bridge.courses.get(courseInfoId);
	upsertNode(nodes, courseNodeId, "Course", {
		...pickProperties(record, ["course_info_id", "course_version_id"]),
		...(resolved
			? {
					slug: resolved.slug,
					...(resolved.name ? { name: resolved.name } : {}),
					slug_source: resolved.slug_source,
				}
			: {}),
	});
	if (!resolved) missing.courses.add(courseNodeId);

	addEdge(
		edges,
		"ENROLLED_IN",
		userNodeId,
		courseNodeId,
		pickProperties(record, [
			"percent_complete",
			"started_ts",
			"last_active_ts",
		]),
	);

	if (
		typeof record.percent_complete === "number" &&
		record.percent_complete >= 100
	) {
		addEdge(
			edges,
			"COMPLETED",
			userNodeId,
			courseNodeId,
			pickProperties(record, ["last_active_ts"]),
		);
	}
};

const mapLessonUserState: Mapper = ({
	record,
	index,
	userNodeId,
	nodes,
	edges,
	warnings,
	filename,
	bridge,
	missing,
}) => {
	const lessonInfoId = record.lesson_info_id;
	if (typeof lessonInfoId !== "number") {
		warnings.push(`${filename}[${index}]: missing lesson_info_id, row skipped`);
		return;
	}
	const lessonNodeId = `Lesson:${lessonInfoId}`;
	const location = bridge.lessons.get(lessonInfoId);
	upsertNode(nodes, lessonNodeId, "Lesson", {
		...pickProperties(record, ["lesson_info_id", "lesson_version_id"]),
		...(location ? toLocationProperties(location) : {}),
	});
	if (location) linkToChapter(nodes, edges, lessonNodeId, location);
	else missing.lessons.add(lessonNodeId);

	addEdge(edges, "ATTEMPTED", userNodeId, lessonNodeId, {
		...pickProperties(record, [
			"blocks_completed",
			"blocks_total",
			"started_ts",
			"last_active_ts",
		]),
		...countProblemProgress(record),
	});

	if (toNonEmptyString(record.completed_ts) !== null) {
		addEdge(
			edges,
			"COMPLETED",
			userNodeId,
			lessonNodeId,
			pickProperties(record, ["completed_ts", "node_completed_ts"]),
		);
	}
};

const mapPracticeUserState: Mapper = ({
	record,
	index,
	userNodeId,
	nodes,
	edges,
	warnings,
	filename,
	bridge,
	missing,
}) => {
	const practiceSetId = record.practice_set_id;
	if (typeof practiceSetId !== "number") {
		warnings.push(
			`${filename}[${index}]: missing practice_set_id, row skipped`,
		);
		return;
	}
	const practiceSetNodeId = `PracticeSet:${practiceSetId}`;
	const location = bridge.practiceSets.get(practiceSetId);
	upsertNode(nodes, practiceSetNodeId, "PracticeSet", {
		...pickProperties(record, ["practice_set_id"]),
		...(location ? toLocationProperties(location) : {}),
	});
	if (location) linkToChapter(nodes, edges, practiceSetNodeId, location);
	else missing.practiceSets.add(practiceSetNodeId);

	addEdge(edges, "PRACTICED", userNodeId, practiceSetNodeId, {
		...pickProperties(record, [
			"problems_completed",
			"problems_total",
			"best_score",
			"started_ts",
			"last_active_ts",
		]),
		...countProblemProgress(record),
	});

	if (toNonEmptyString(record.completed_ts) !== null) {
		addEdge(
			edges,
			"COMPLETED",
			userNodeId,
			practiceSetNodeId,
			pickProperties(record, ["completed_ts", "best_score"]),
		);
	}
};

// `student_action_id` is this node's stable natural key. Every distinct
// (course_slug, chapter_slug) also yields a Chapter node, bridged or not.
// course_version_upgrade rows only feed the course bridge.
const mapStudentActionEvent: Mapper = ({
	record,
	index,
	userNodeId,
	nodes,
	edges,
	warnings,
	filename,
}) => {
	if (record.action === "course_version_upgrade") return;
	const studentActionId = record.student_action_id;
	if (toNonEmptyString(studentActionId) === null) {
		warnings.push(
			`${filename}[${index}]: missing student_action_id, row skipped`,
		);
		return;
	}
	if (toNonEmptyString(record.created_at) === null) {
		warnings.push(`${filename}[${index}]: missing created_at, row skipped`);
		return;
	}
	const eventNodeId = `StudentActionEvent:${studentActionId}`;
	upsertNode(nodes, eventNodeId, "StudentActionEvent", {
		...pickProperties(record, [
			"student_action_id",
			"action",
			"course_slug",
			"chapter_slug",
			"content_slug",
			"content_type",
			"answer_was_correct",
			"created_at",
			"problem_name",
			"learning_experience",
			"tries_made",
		]),
		// Only when the row has a value (most events carry neither).
		...pickProperties(
			record,
			["course_id", "course_name"].filter((key) => record[key] != null),
		),
	});

	addEdge(edges, "ATTEMPTED", userNodeId, eventNodeId);

	const courseSlug = toNonEmptyString(record.course_slug);
	const chapterSlug = toNonEmptyString(record.chapter_slug);
	if (courseSlug !== null && chapterSlug !== null) {
		ensureChapter(nodes, courseSlug, chapterSlug);
	}
};

// Recommendation rows are bridge input only (bridge.ts); no nodes.
const bridgeOnly: Mapper = () => {};

// Keyed by the export filename exactly as it appears in export-schema.json
// and in FilteredOutput.filename.
const FILE_MAPPERS: Record<string, Mapper> = {
	[FILES.courses]: mapCourseUserState,
	[FILES.lessons]: mapLessonUserState,
	[FILES.practiceSets]: mapPracticeUserState,
	[FILES.events]: mapStudentActionEvent,
	[FILES.recommendations[0]]: bridgeOnly,
	[FILES.recommendations[1]]: bridgeOnly,
};
