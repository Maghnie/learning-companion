// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { Link } from "react-router-dom";
import type { Enrollment } from "../../data/analytics";
import { useCourseCompletions } from "../../data/useAnalytics";
import { chartColors } from "../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { formatDate } from "./insights/chartUtils";
import {
	LegendItem,
	ReflectionPrompt,
	useChartTooltip,
} from "./insights/InsightCard";
import { SECTION_IDS, SectionHeading } from "./insights/SectionHeading";
import { toLocalDate } from "./insights/timeZone";
import { formatCourseLabel } from "./labels";

/** At or below this share done, a course counts as barely started. */
const BARELY = 10;

function toPercent(item: Enrollment): number {
	return Math.max(0, Math.min(100, item.percentComplete ?? 0));
}

/** One horizontal bar per course, most complete first. */
function CourseBars({
	courses,
	selectedSlug,
}: {
	courses: Enrollment[];
	selectedSlug: string | null;
}) {
	const { containerRef, show, hide, element } = useChartTooltip();
	const rows = [...courses].sort((a, b) => toPercent(b) - toPercent(a));
	return (
		<div className="space-y-3 pt-1">
			<div ref={containerRef} className="relative">
				<ul className="space-y-1">
					{rows.map((item) => {
						const name = formatCourseLabel(item.course);
						const percent = toPercent(item);
						const completed = Boolean(item.completedAt) || percent >= 100;
						const dimmed =
							selectedSlug !== null && item.course.slug !== selectedSlug;
						const tooltip = (
							<div className="space-y-0.5">
								<p className="font-semibold">{name}</p>
								<p>
									{percent}%{" "}
									{completed
										? DASHBOARD_STRINGS.COURSE_STATUS_COMPLETED.toLowerCase()
										: DASHBOARD_STRINGS.COURSE_STATUS_IN_PROGRESS.toLowerCase()}
								</p>
								{item.startedTs !== null && (
									<p>
										{DASHBOARD_STRINGS.COURSE_STARTED_ON}{" "}
										{formatDate(toLocalDate(item.startedTs))}
									</p>
								)}
							</div>
						);
						return (
							<li
								key={item.course.courseInfoId}
								className={`grid grid-cols-[minmax(0,1fr)_3.5rem] sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_3.5rem] items-center gap-x-3 gap-y-0.5 py-0.5 transition-opacity ${dimmed ? "opacity-40" : ""}`}
								onPointerEnter={(e) => show(e, tooltip)}
								onPointerMove={(e) => show(e, tooltip)}
								onPointerLeave={hide}
							>
								<span
									className={`col-span-2 sm:col-span-1 text-xs text-start sm:text-end truncate ${item.course.slug === selectedSlug ? "font-semibold text-text-primary" : "text-text-secondary"}`}
								>
									{name}
								</span>
								<div
									className="h-3.5 rounded-sm border border-surface-border bg-surface-muted overflow-hidden"
									role="progressbar"
									aria-valuenow={percent}
									aria-valuemin={0}
									aria-valuemax={100}
									aria-label={`${name} progress`}
								>
									<div
										className="h-full min-w-0.5"
										style={{
											width: `${percent}%`,
											backgroundColor:
												percent <= BARELY
													? chartColors.neutral
													: chartColors.line,
										}}
									/>
								</div>
								<span className="text-xs tabular-nums text-text-primary whitespace-nowrap">
									{percent}%
									{completed && (
										<span
											className="ms-1 text-status-success"
											title={DASHBOARD_STRINGS.COURSE_STATUS_COMPLETED}
										>
											✓
											<span className="sr-only">
												{DASHBOARD_STRINGS.COURSE_STATUS_COMPLETED}
											</span>
										</span>
									)}
								</span>
							</li>
						);
					})}
				</ul>
				{element}
			</div>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-2 ps-1">
				<LegendItem
					label={DASHBOARD_STRINGS.COURSE_LEGEND_STARTED(BARELY)}
					fill={chartColors.line}
				/>
				<LegendItem
					label={DASHBOARD_STRINGS.COURSE_LEGEND_BARELY(BARELY)}
					fill={chartColors.neutral}
				/>
				<span className="text-xs text-text-secondary">
					<span className="text-status-success">✓</span>{" "}
					{DASHBOARD_STRINGS.COURSE_STATUS_COMPLETED}
				</span>
			</div>
		</div>
	);
}

export function CourseOverview({
	selectedSlug = null,
}: {
	/** Highlighted; the others are dimmed. Null for all courses. */
	selectedSlug?: string | null;
}) {
	const { data, error } = useCourseCompletions();

	const courses = data ?? [];
	// Breadth vs depth: courses enrolled in but barely begun.
	const barelyStarted = courses.filter(
		(c) => !c.completedAt && (c.percentComplete ?? 0) <= BARELY,
	).length;

	return (
		<section
			aria-label={DASHBOARD_STRINGS.ARIA.COURSE_SECTION}
			className="bg-surface-raised p-4 sm:p-6 rounded-card shadow-sm flex flex-col justify-between"
		>
			<div className="space-y-4">
				<div>
					<SectionHeading id={SECTION_IDS.COURSES}>
						{DASHBOARD_STRINGS.COURSE_OVERVIEW_TITLE}
					</SectionHeading>
					<p className="text-sm text-text-secondary mt-1">
						{DASHBOARD_STRINGS.COURSE_OVERVIEW_DESCRIPTION}
					</p>
				</div>

				{error && (
					<div
						role="alert"
						className="p-4 bg-surface rounded-button border border-status-error/30 space-y-2 text-center"
					>
						<p className="text-sm font-medium text-status-error">
							{DASHBOARD_STRINGS.COURSE_OVERVIEW_ERROR}
						</p>
						<p className="text-xs text-text-secondary">{error.message}</p>
					</div>
				)}

				{!error && courses.length === 0 && (
					<div className="p-6 text-center text-sm text-text-muted bg-surface-muted rounded-button space-y-3">
						<p>{DASHBOARD_STRINGS.COURSE_OVERVIEW_EMPTY}</p>
						<Link
							to="/load"
							className="inline-block px-4 py-2 bg-primary hover:bg-primary-hover active:bg-primary-dark text-text-inverted text-xs font-medium rounded-button transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2 shadow-sm"
						>
							{DASHBOARD_STRINGS.LOAD_EXPORT_CTA}
						</Link>
					</div>
				)}

				{!error && courses.length > 0 && (
					<CourseBars courses={courses} selectedSlug={selectedSlug} />
				)}

				{!error && barelyStarted >= 2 && (
					<div className="text-sm text-text-secondary bg-surface-muted rounded-button p-3 space-y-1">
						<p className="text-text-primary">
							{DASHBOARD_STRINGS.COURSE_BARELY_STARTED(
								barelyStarted,
								courses.length,
								BARELY,
							)}
						</p>
						<ReflectionPrompt>
							{DASHBOARD_STRINGS.COURSE_BARELY_STARTED_PROMPT}
						</ReflectionPrompt>
					</div>
				)}
			</div>
		</section>
	);
}
