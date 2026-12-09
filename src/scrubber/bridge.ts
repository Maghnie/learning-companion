// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import type { FilteredOutput } from "./types";
import {
	getProblems,
	parseTimestamp,
	pluralize,
	type Row,
	toNonEmptyString,
} from "./values";

/**
 * Resolution tables ("bridges") for the payload
 * (schemas/schema-design.md). User-state files carry numeric ids, event
 * files carry slugs; these tables connect the two. Pure: reads already
 * scrubbed rows, never guesses — anything it cannot tie down is left out.
 *
 * The scrubber needs every file before it can resolve anything (files
 * arrive in any order), so toGraph.ts builds this first and emits nodes
 * second.
 */

export const FILES = {
	courses: "courses_courseuserstate.json",
	lessons: "courses_lessonuserstate.json",
	practiceSets: "practice_practiceuserstate.json",
	events: "stg_events__student_action.json",
	recommendations: [
		"courses_courseuserrecommendation.json",
		"courses_courseuserrecommendationfallback.json",
	],
} as const;

/** A `started_course` event within this many ms of `started_ts` is a match. */
export const STARTED_TS_TOLERANCE_MS = 2000;

export interface ContentLocation {
	course_slug: string;
	chapter_slug: string;
	/** Omitted when no matched event carried a content slug. */
	content_slug?: string;
}

export type SlugSource =
	| "recommendation"
	| "version_upgrade"
	| "started_ts_match";

export interface CourseResolution {
	slug: string;
	/** Omitted when neither an event nor a recommendation row named it. */
	name?: string;
	slug_source: SlugSource;
}

export interface Bridge {
	/** lesson_info_id → where the lesson sits */
	lessons: Map<number, ContentLocation>;
	/** practice_set_id → where the practice set sits */
	practiceSets: Map<number, ContentLocation>;
	/** course_info_id → slug/name; each slug belongs to at most one id */
	courses: Map<number, CourseResolution>;
	/** reverse of `courses` */
	courseIdBySlug: Map<string, number>;
	/** answered_solvable events whose problem is in no lesson or practice set */
	unbridgedAnsweredEvents: number;
	/** bridge conflicts, one line each, naming the id and the candidates */
	warnings: string[];
}

export function buildBridge(outputs: FilteredOutput[]): Bridge {
	const getRows = (filename: string): Row[] =>
		outputs
			.filter((o) => o.filename === filename)
			.flatMap((o) => o.data as Row[]);

	const events = getRows(FILES.events);
	const warnings = new Set<string>();

	const answered = events.filter((e) => e.action === "answered_solvable");
	const lessonNames = mapProblemNamesById(
		getRows(FILES.lessons),
		"lesson_info_id",
		(p) =>
			typeof p.asset_id === "string" ? toLessonProblemName(p.asset_id) : null,
	);
	const practiceNames = mapProblemNamesById(
		getRows(FILES.practiceSets),
		"practice_set_id",
		(p) => toNonEmptyString(p.problem_name),
	);

	const eventsByName = new Map<string, Row[]>();
	for (const event of answered) {
		const name = toNonEmptyString(event.problem_name);
		if (name === null) continue;
		const list = eventsByName.get(name);
		if (list) list.push(event);
		else eventsByName.set(name, [event]);
	}

	const lessons = locate(lessonNames, eventsByName, "Lesson", warnings);
	const practiceSets = locate(
		practiceNames,
		eventsByName,
		"PracticeSet",
		warnings,
	);

	const knownNames = new Set<string>();
	for (const names of [...lessonNames.values(), ...practiceNames.values()]) {
		for (const name of names) knownNames.add(name);
	}
	const unbridgedAnsweredEvents = answered.filter((e) => {
		const name = toNonEmptyString(e.problem_name);
		return name === null || !knownNames.has(name);
	}).length;

	const { courses, courseIdBySlug } = resolveCourses(
		getRows(FILES.courses),
		FILES.recommendations.flatMap(getRows),
		events,
		warnings,
	);

	return {
		lessons,
		practiceSets,
		courses,
		courseIdBySlug,
		unbridgedAnsweredEvents,
		warnings: [...warnings],
	};
}

/** Lesson asset ids are the event's problem_name plus a `_Solvable` suffix. */
export function toLessonProblemName(assetId: string): string | null {
	return toNonEmptyString(assetId.trim().replace(/_Solvable$/, ""));
}

function mapProblemNamesById(
	rows: Row[],
	idColumn: string,
	nameOf: (problem: Row) => string | null,
): Map<number, Set<string>> {
	const result = new Map<number, Set<string>>();
	for (const row of rows) {
		const id = toId(row[idColumn]);
		if (id === null) continue;
		const names = result.get(id) ?? new Set<string>();
		for (const problem of getProblems(row)) {
			// Practice entries without a problem_name don't contribute.
			const name = nameOf(problem);
			if (name !== null) names.add(name);
		}
		result.set(id, names);
	}
	return result;
}

/**
 * Picks each id's (course_slug, chapter_slug) from the answered events of its
 * problems. Several candidates: most events wins, ties go to the
 * alphabetically first pair, and the conflict is reported.
 */
function locate(
	namesById: Map<number, Set<string>>,
	eventsByName: Map<string, Row[]>,
	label: string,
	warnings: Set<string>,
): Map<number, ContentLocation> {
	const result = new Map<number, ContentLocation>();
	for (const [id, names] of namesById) {
		const chapters = new Map<
			string,
			{ location: ContentLocation; events: Row[] }
		>();
		for (const name of names) {
			for (const event of eventsByName.get(name) ?? []) {
				const course = toNonEmptyString(event.course_slug);
				const chapter = toNonEmptyString(event.chapter_slug);
				if (course === null || chapter === null) continue;
				const key = `${course}/${chapter}`;
				const entry = chapters.get(key) ?? {
					location: { course_slug: course, chapter_slug: chapter },
					events: [],
				};
				entry.events.push(event);
				chapters.set(key, entry);
			}
		}
		if (chapters.size === 0) continue;

		const ranked = [...chapters.entries()].sort(
			([keyA, a], [keyB, b]) =>
				b.events.length - a.events.length || compare(keyA, keyB),
		);
		const [chosenKey, chosen] = ranked[0];
		if (ranked.length > 1) {
			const candidates = ranked
				.map(([key, c]) => `${key} (${pluralize(c.events.length, "event")})`)
				.join(", ");
			warnings.add(
				`${label} ${id} matches more than one chapter: ${candidates}; using ${chosenKey}`,
			);
		}

		const contentSlug = findMostCommon(
			chosen.events.map((e) => toNonEmptyString(e.content_slug)),
		);
		result.set(
			id,
			contentSlug === null
				? chosen.location
				: { ...chosen.location, content_slug: contentSlug },
		);
	}
	return result;
}

function resolveCourses(
	courseRows: Row[],
	recommendationRows: Row[],
	events: Row[],
	warnings: Set<string>,
): Pick<Bridge, "courses" | "courseIdBySlug"> {
	const courses = new Map<number, CourseResolution>();
	const courseIdBySlug = new Map<string, number>();
	const recommendedNames = new Map<string, string>();

	// Never overwrites: the first source to name an id or a slug keeps it.
	const claim = (id: number, slug: string, source: SlugSource) => {
		const existing = courses.get(id);
		if (existing) {
			if (existing.slug !== slug) {
				warnings.add(
					`Course ${id} matches more than one slug: keeping "${existing.slug}" (${existing.slug_source}), ignoring "${slug}" (${source})`,
				);
			}
			return;
		}
		const owner = courseIdBySlug.get(slug);
		if (owner !== undefined) {
			warnings.add(
				`Course slug "${slug}" matches more than one course: keeping ${owner} (${courses.get(owner)?.slug_source}), ignoring ${id} (${source})`,
			);
			return;
		}
		courses.set(id, { slug, slug_source: source });
		courseIdBySlug.set(slug, id);
	};

	// (a) recommendation / fallback projection
	for (const row of recommendationRows) {
		const id = toId(row.course_info_id);
		const slug = toNonEmptyString(row.course_slug);
		if (id === null || slug === null) continue;
		claim(id, slug, "recommendation");
		const name = toNonEmptyString(row.course_name);
		if (name !== null && !recommendedNames.has(slug)) {
			recommendedNames.set(slug, name);
		}
	}

	// (b) course_version_upgrade events
	for (const event of events) {
		if (event.action !== "course_version_upgrade") continue;
		const id = toId(event.course_id);
		const slug = toNonEmptyString(event.course_slug);
		if (id !== null && slug !== null) claim(id, slug, "version_upgrade");
	}

	// (c) started_ts ↔ started_course. A course takes a slug only if exactly
	// one unclaimed slug starts within the tolerance, and no other course
	// picked the same slug this way.
	const starts = events
		.filter((e) => e.action === "started_course")
		.map((e) => ({
			slug: toNonEmptyString(e.course_slug),
			at: parseTimestamp(e.created_at),
		}));
	const proposals = new Map<string, number[]>();
	for (const row of courseRows) {
		const id = toId(row.course_info_id);
		const startedAt = parseTimestamp(row.started_ts);
		if (id === null || startedAt === null || courses.has(id)) continue;
		const candidates = new Set<string>();
		for (const { slug, at } of starts) {
			if (slug === null || at === null || courseIdBySlug.has(slug)) continue;
			if (Math.abs(at - startedAt) <= STARTED_TS_TOLERANCE_MS) {
				candidates.add(slug);
			}
		}
		if (candidates.size !== 1) continue;
		const [slug] = candidates;
		const ids = proposals.get(slug) ?? [];
		if (!ids.includes(id)) ids.push(id);
		proposals.set(slug, ids);
	}
	for (const [slug, ids] of proposals) {
		if (ids.length === 1) claim(ids[0], slug, "started_ts_match");
	}

	// Names: first non-null event course_name for the slug, else the
	// recommendation row.
	const eventNames = new Map<string, string>();
	for (const event of events) {
		const slug = toNonEmptyString(event.course_slug);
		const name = toNonEmptyString(event.course_name);
		if (slug !== null && name !== null && !eventNames.has(slug)) {
			eventNames.set(slug, name);
		}
	}
	for (const course of courses.values()) {
		const name =
			eventNames.get(course.slug) ?? recommendedNames.get(course.slug);
		if (name !== undefined) course.name = name;
	}

	return { courses, courseIdBySlug };
}

/** Integer ids; numeric strings are accepted because some exports quote them. */
function toId(value: unknown): number | null {
	if (typeof value === "number") return Number.isInteger(value) ? value : null;
	if (typeof value === "string" && /^\d+$/.test(value.trim())) {
		return Number(value);
	}
	return null;
}

/** Code-point order, so ties break the same way in every locale. */
function compare(a: string, b: string): number {
	return a < b ? -1 : a > b ? 1 : 0;
}

/** Most frequent non-null value; ties go to the alphabetically first. */
function findMostCommon(values: (string | null)[]): string | null {
	const counts = new Map<string, number>();
	for (const value of values) {
		if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
	}
	const ranked = [...counts].sort(
		([a, countA], [b, countB]) => countB - countA || compare(a, b),
	);
	return ranked.length > 0 ? ranked[0][0] : null;
}
