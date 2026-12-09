// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useId } from "react";
import type { ConfidenceLevel } from "../../data/analytics";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { ThinEvidenceBadge } from "./ThinEvidenceBadge";

export interface CoursePickerOption {
	courseSlug: string;
	label: string;
	interactionCount: number;
	confidenceLevel: ConfidenceLevel;
}

export interface CoursePickerProps {
	/** Already sorted (most interactions first). */
	courses: CoursePickerOption[];
	/** Null for all courses. */
	selectedSlug: string | null;
	onSelect: (courseSlug: string | null) => void;
}

export function CoursePicker({
	courses,
	selectedSlug,
	onSelect,
}: CoursePickerProps) {
	const selectId = useId();
	const selected = courses.find((c) => c.courseSlug === selectedSlug);

	return (
		<section
			aria-label={DASHBOARD_STRINGS.ARIA.COURSE_PICKER}
			// min-w-0: a long course name in the select must not widen the
			// page on a phone; the select shrinks to fit instead.
			className="flex flex-wrap items-center gap-3 min-w-0 max-w-full"
		>
			<div>
				<label htmlFor={selectId} className="text-sm font-medium text-accent">
					{DASHBOARD_STRINGS.COURSE_PICKER_LABEL}
				</label>
			</div>

			<div className="flex items-center gap-2 min-w-0">
				{selected?.confidenceLevel === "LOW" && <ThinEvidenceBadge />}
				<select
					id={selectId}
					value={selectedSlug ?? ""}
					onChange={(e) => onSelect(e.target.value || null)}
					className="min-w-0 max-w-full px-3 py-2 bg-surface text-sm text-text-primary rounded-button border border-surface-border focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2"
				>
					<option value="">{DASHBOARD_STRINGS.COURSE_PICKER_ALL}</option>
					{courses.map((course) => (
						<option key={course.courseSlug} value={course.courseSlug}>
							{`${course.label} (${course.interactionCount} ${DASHBOARD_STRINGS.COURSE_PICKER_ANSWERED})`}
						</option>
					))}
				</select>
			</div>
		</section>
	);
}
