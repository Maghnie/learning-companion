// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * One scrubbed payload, indexed for the analytics. Built once per payload.
 * Events keep a reference to their node's properties instead of copying
 * them; only the derived fields (parsed timestamp, chapter) are added.
 */

import type { GraphPayload, NodeProperties } from "../../scrubber/graphTypes";
import { toChapterTitle } from "../../scrubber/toGraph";
import { parseTimestamp, toNonEmptyString } from "../../scrubber/values";

export interface Course {
	courseInfoId: number;
	/** Null when no export file names the course. */
	name: string | null;
	/** Null when the scrubber could not resolve it. */
	slug: string | null;
}

export interface Chapter {
	courseSlug: string;
	chapterSlug: string;
	title: string;
	isDefaultChapter: boolean;
	/** The course with this chapter's course slug, when one is resolved. */
	course: Course | null;
}

/** The action of an answered problem: one event per try. */
export const ANSWERED_ACTION = "answered_solvable";

export interface StudentActionEvent {
	/** The payload node's properties, not a copy. */
	properties: NodeProperties;
	action: string;
	answerWasCorrect: boolean | null;
	/**
	 * True for the earliest answer to a problem; false for a retry and for
	 * every event that is not an answer. An answer that names no problem
	 * cannot be told from a retry, so it counts as a first try.
	 */
	isFirstTry: boolean;
	/** Epoch milliseconds. */
	createdAt: number;
	courseSlug: string | null;
	chapter: Chapter | null;
}

/** ENROLLED_IN and COMPLETED edges onto one course, folded together. Times in epoch ms. */
export interface Enrollment {
	course: Course;
	percentComplete: number | null;
	startedTs: number | null;
	lastActiveTs: number | null;
	completedAt: number | null;
}

/**
 * The problems of one lesson or practice set the learner attempted, from
 * its progress record: how many are recorded, and for how many the learner
 * opened the solution.
 */
export interface ProblemProgress {
	/** Null when the content could not be matched to a chapter. */
	chapter: Chapter | null;
	problemsRecorded: number;
	solutionsViewed: number;
}

export interface LearnerIndex {
	courses: Map<number, Course>;
	/** Courses that have a slug, by slug. */
	courseBySlug: Map<string, Course>;
	/** By toChapterKey(courseSlug, chapterSlug). */
	chapters: Map<string, Chapter>;
	events: StudentActionEvent[];
	/** In the order of each course's first edge. */
	enrollments: Enrollment[];
	/** Chapters of the lessons and practice sets the learner attempted. */
	attemptedChapters: Chapter[];
	/** One per attempted lesson or practice set whose edge carries problem counts. */
	problemProgress: ProblemProgress[];
}

/** @example toChapterKey("logic-puzzles", "none") === "logic-puzzles/none" */
export function toChapterKey(courseSlug: string, chapterSlug: string): string {
	return `${courseSlug}/${chapterSlug}`;
}

/**
 * The problem an event belongs to: its course, content and problem name.
 * Null when the event names no problem.
 */
export function toProblemKey(event: StudentActionEvent): string | null {
	const name = toNonEmptyString(event.properties.problem_name);
	if (name === null) return null;
	return JSON.stringify([
		event.courseSlug,
		toNonEmptyString(event.properties.content_slug),
		name,
	]);
}

/** Orders events by time; events at the same moment by their id. */
export function compareByTime(
	a: StudentActionEvent,
	b: StudentActionEvent,
): number {
	return (
		a.createdAt - b.createdAt ||
		String(a.properties.student_action_id).localeCompare(
			String(b.properties.student_action_id),
		)
	);
}

/** Sets `isFirstTry` on the earliest answer to each problem. */
function markFirstTries(events: StudentActionEvent[]): void {
	const earliest = new Map<string, StudentActionEvent>();
	for (const event of events) {
		if (event.action !== ANSWERED_ACTION) continue;
		const key = toProblemKey(event);
		if (key === null) {
			event.isFirstTry = true;
			continue;
		}
		const first = earliest.get(key);
		if (first === undefined || compareByTime(event, first) < 0)
			earliest.set(key, event);
	}
	for (const event of earliest.values()) event.isFirstTry = true;
}

function toNumber(value: unknown): number | null {
	return typeof value === "number" ? value : null;
}

/** The part of a `<Type>:<key>` node id after the type. */
function getIdKey(nodeId: string): string {
	return nodeId.slice(nodeId.indexOf(":") + 1);
}

export function buildLearnerIndex(payload: GraphPayload): LearnerIndex {
	const courses = new Map<number, Course>();
	const courseBySlug = new Map<string, Course>();
	const getCourse = (id: number) => {
		let course = courses.get(id);
		if (!course) {
			course = { courseInfoId: id, name: null, slug: null };
			courses.set(id, course);
		}
		return course;
	};
	for (const node of payload.nodes) {
		if (node.type !== "Course") continue;
		const id = toNumber(node.properties.course_info_id);
		if (id === null) continue;
		const course = getCourse(id);
		course.name = toNonEmptyString(node.properties.name);
		course.slug = toNonEmptyString(node.properties.slug);
		if (course.slug) courseBySlug.set(course.slug, course);
	}

	const chapters = new Map<string, Chapter>();
	const getChapter = (courseSlug: unknown, chapterSlug: unknown) => {
		const course = toNonEmptyString(courseSlug);
		const slug = toNonEmptyString(chapterSlug);
		if (course === null || slug === null) return null;
		const key = toChapterKey(course, slug);
		let chapter = chapters.get(key);
		if (!chapter) {
			const { title, is_default_chapter } = toChapterTitle(slug);
			chapter = {
				courseSlug: course,
				chapterSlug: slug,
				title,
				isDefaultChapter: is_default_chapter,
				course: courseBySlug.get(course) ?? null,
			};
			chapters.set(key, chapter);
		}
		return chapter;
	};

	// The chapter of each lesson and practice set, by node id.
	const contentChapter = new Map<string, Chapter>();
	for (const edge of payload.edges) {
		if (edge.type !== "PART_OF" || !edge.target.startsWith("Chapter:"))
			continue;
		const key = getIdKey(edge.target);
		const slash = key.indexOf("/");
		const chapter = getChapter(key.slice(0, slash), key.slice(slash + 1));
		if (chapter) contentChapter.set(edge.source, chapter);
	}

	const events: StudentActionEvent[] = [];
	for (const node of payload.nodes) {
		if (node.type !== "StudentActionEvent") continue;
		const props = node.properties;
		const createdAt = parseTimestamp(props.created_at);
		const action = toNonEmptyString(props.action);
		if (createdAt === null || action === null) continue;
		events.push({
			properties: props,
			action,
			answerWasCorrect:
				typeof props.answer_was_correct === "boolean"
					? props.answer_was_correct
					: null,
			isFirstTry: false,
			createdAt,
			courseSlug: toNonEmptyString(props.course_slug),
			chapter: getChapter(props.course_slug, props.chapter_slug),
		});
	}
	markFirstTries(events);

	const enrollments = new Map<number, Enrollment>();
	const attempted = new Set<string>();
	const problemProgress: ProblemProgress[] = [];
	for (const edge of payload.edges) {
		if (edge.type === "PART_OF") continue;
		const props = edge.properties ?? {};
		if (edge.target.startsWith("Course:")) {
			const id = Number(getIdKey(edge.target));
			if (!Number.isInteger(id)) continue;
			let enrollment = enrollments.get(id);
			if (!enrollment) {
				enrollment = {
					course: getCourse(id),
					percentComplete: null,
					startedTs: null,
					lastActiveTs: null,
					completedAt: null,
				};
				enrollments.set(id, enrollment);
			}
			if (edge.type === "ENROLLED_IN") applyEnrollment(enrollment, props);
			if (edge.type === "COMPLETED") applyCompletion(enrollment, props);
		} else if (/^(Lesson|PracticeSet):/.test(edge.target)) {
			attempted.add(edge.target);
			const recorded = toNumber(props.problems_recorded);
			if (edge.type !== "COMPLETED" && recorded !== null && recorded > 0)
				problemProgress.push({
					chapter: contentChapter.get(edge.target) ?? null,
					problemsRecorded: recorded,
					solutionsViewed: toNumber(props.solutions_viewed) ?? 0,
				});
		}
	}

	const attemptedChapters: Chapter[] = [];
	for (const id of attempted) {
		const chapter = contentChapter.get(id);
		if (chapter) attemptedChapters.push(chapter);
	}

	return {
		courses,
		courseBySlug,
		chapters,
		events,
		enrollments: [...enrollments.values()],
		attemptedChapters,
		problemProgress,
	};
}

/**
 * The export has no completion time for courses: a course at 100 % counts
 * as completed at its last activity, and so does one with a COMPLETED edge.
 * The latest such time wins.
 */
function complete(enrollment: Enrollment, at: number | null): void {
	if (
		enrollment.completedAt === null ||
		(at !== null && at > enrollment.completedAt)
	)
		enrollment.completedAt = at;
}

function applyEnrollment(enrollment: Enrollment, props: NodeProperties): void {
	const percent = toNumber(props.percent_complete);
	if (percent !== null) enrollment.percentComplete = Math.trunc(percent);
	enrollment.startedTs =
		parseTimestamp(props.started_ts) ?? enrollment.startedTs;
	enrollment.lastActiveTs =
		parseTimestamp(props.last_active_ts) ?? enrollment.lastActiveTs;
	if (percent !== null && percent >= 100)
		complete(enrollment, enrollment.lastActiveTs);
}

function applyCompletion(enrollment: Enrollment, props: NodeProperties): void {
	complete(
		enrollment,
		parseTimestamp(props.last_active_ts) ?? enrollment.lastActiveTs,
	);
}
