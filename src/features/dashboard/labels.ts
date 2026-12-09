// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { DASHBOARD_STRINGS } from "./dashboard-strings";

// Placeholder names some export rows carry instead of a real name; they
// read worse than the fallbacks below, so they are treated as missing.
const PLACEHOLDER_COURSE_NAMES = new Set(["untitled course"]);

export interface CourseLabelInput {
	name?: string | null;
	slug?: string | null;
	courseInfoId?: number | null;
}

/** "puzzle-science" -> "Puzzle Science". */
export function humanizeSlug(slug: string): string {
	return slug
		.split(/[-_\s]+/)
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");
}

/** Course name, else the humanized slug, else "Course #<id>". */
export function formatCourseLabel(course: CourseLabelInput): string {
	const name = course.name?.trim();
	if (name && !PLACEHOLDER_COURSE_NAMES.has(name.toLowerCase())) return name;
	const slug = course.slug?.trim();
	if (slug) return humanizeSlug(slug);
	if (course.courseInfoId != null) return `Course #${course.courseInfoId}`;
	return DASHBOARD_STRINGS.COURSE_UNTITLED;
}
