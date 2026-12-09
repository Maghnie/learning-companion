// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type ReactNode, useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { type LearningGoal, useLearningGoal } from "../../data/learningGoal";
import { useCourseAccuracies } from "../../data/useAnalytics";
import { ArrowLeftIcon, ArrowUpIcon } from "../../ui/icons/Icons";
import { CourseOverview } from "./CourseOverview";
import { CoursePicker, type CoursePickerOption } from "./CoursePicker";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { AccuracyTrend } from "./insights/AccuracyTrend";
import { ActivityCalendar } from "./insights/ActivityCalendar";
import { DailyAccuracyCalendar } from "./insights/DailyAccuracyCalendar";
import { RetryOutcomes } from "./insights/RetryOutcomes";
import { useScrollToHash } from "./insights/SectionHeading";
import { TimeOfDayClock } from "./insights/TimeOfDayClock";
import { getBrowserTimeZone } from "./insights/timeZone";
import { formatCourseLabel } from "./labels";
import { MasteryInsightsPanel } from "./MasteryInsightsPanel";

export const COURSE_SEARCH_PARAM = "course";

type DashboardSection =
	| "overview"
	| "insights"
	| "trend"
	| "activity"
	| "clock"
	| "daily"
	| "retry";

/** The order the sections take when no goal puts one first. */
const BASE_ORDER: DashboardSection[] = [
	"overview",
	"insights",
	"trend",
	"activity",
	"clock",
	"daily",
	"retry",
];

/** The sections each goal puts first, in order; the rest follow in BASE_ORDER. */
const GOAL_PRIORITY: Record<LearningGoal, DashboardSection[]> = {
	consistency: ["activity", "daily", "retry"],
	finish: ["overview", "insights"],
	temporal: ["clock", "trend", "activity", "daily"],
};

/** @returns Every section, the goal's first and then the rest. */
function orderSections(goal: LearningGoal): DashboardSection[] {
	const first = GOAL_PRIORITY[goal];
	return [...first, ...BASE_ORDER.filter((id) => !first.includes(id))];
}

export function DashboardPage() {
	const goal = useLearningGoal();

	const { data: courseAccuracies, error: courseAccuraciesError } =
		useCourseAccuracies();

	const courseOptions = useMemo<CoursePickerOption[]>(
		() =>
			(courseAccuracies ?? [])
				.map((item) => ({
					courseSlug: item.courseSlug,
					label: formatCourseLabel({
						name: item.course?.name,
						slug: item.courseSlug || item.course?.slug,
						courseInfoId: item.course?.courseInfoId,
					}),
					interactionCount: item.interactionCount,
					confidenceLevel: item.confidenceLevel,
				}))
				.sort((a, b) => b.interactionCount - a.interactionCount),
		[courseAccuracies],
	);

	// The URL is the source of truth for the selection, so a reload or a
	// shared link restores it. No course in the URL, or an unknown one,
	// means all courses.
	const [searchParams, setSearchParams] = useSearchParams();
	const requestedSlug = searchParams.get(COURSE_SEARCH_PARAM);
	const selectedCourse =
		courseOptions.find((c) => c.courseSlug === requestedSlug) ?? null;
	const selectedSlug = selectedCourse?.courseSlug ?? null;
	const hasData = courseOptions.length > 0;

	const handleSelectCourse = (courseSlug: string | null) => {
		setSearchParams(
			(params) => {
				const next = new URLSearchParams(params);
				if (courseSlug === null) next.delete(COURSE_SEARCH_PARAM);
				else next.set(COURSE_SEARCH_PARAM, courseSlug);
				return next;
			},
			{ replace: true },
		);
	};

	useScrollToHash(hasData);

	const scope = { courseSlug: selectedSlug, courseName: selectedCourse?.label };
	const courseLabels = Object.fromEntries(
		courseOptions.map((c) => [c.courseSlug, c.label]),
	);

	// The course picker comes first, whatever the goal. The goal decides the
	// order of the sections below it: see GOAL_PRIORITY.
	const sectionsById: Record<DashboardSection, ReactNode> = {
		overview: <CourseOverview key="overview" selectedSlug={selectedSlug} />,
		insights: (
			<MasteryInsightsPanel
				key="insights"
				{...scope}
				courseLabels={courseLabels}
			/>
		),
		trend: <AccuracyTrend key="trend" {...scope} />,
		activity: <ActivityCalendar key="activity" {...scope} />,
		clock: <TimeOfDayClock key="clock" {...scope} />,
		daily: <DailyAccuracyCalendar key="daily" {...scope} />,
		retry: <RetryOutcomes key="retry" {...scope} />,
	};
	const sections = hasData
		? orderSections(goal).map((id) => sectionsById[id])
		: [];

	if (courseAccuraciesError) {
		return (
			<div
				role="alert"
				className="p-6 bg-surface border border-status-error/30 rounded-card my-6 space-y-3 shadow-sm"
			>
				<h2 className="text-lg font-semibold text-status-error">
					{DASHBOARD_STRINGS.PAGE_ERROR_TITLE}
				</h2>
				<p className="text-sm text-text-secondary">
					{courseAccuraciesError.message}
				</p>
			</div>
		);
	}

	return (
		<div className="space-y-6 my-2">
			<div className="border-b border-dashed border-surface-border pb-4">
				<h1 className="sketch-title text-2xl font-bold text-text-primary tracking-tight">
					{DASHBOARD_STRINGS.PAGE_TITLE}
				</h1>
			</div>

			{!hasData && (
				<section
					aria-label={DASHBOARD_STRINGS.ARIA.NO_DATA}
					className="bg-surface-raised p-6 rounded-card text-center space-y-3"
				>
					<p className="text-sm text-text-secondary">
						{DASHBOARD_STRINGS.NO_DATA_MESSAGE}
					</p>
					<Link
						to="/load"
						className="inline-flex items-center gap-2 text-sm font-medium text-accent hover:text-accent-hover"
					>
						<ArrowLeftIcon className="hidden lg:block w-5 h-5" />
						<ArrowUpIcon className="lg:hidden w-5 h-5" />
						{DASHBOARD_STRINGS.NO_DATA_LINK}
					</Link>
				</section>
			)}

			{hasData && (
				<div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
					<p className="text-sm text-text-secondary">
						{DASHBOARD_STRINGS.INSIGHTS.TIME_ZONE(getBrowserTimeZone())}
					</p>
					<CoursePicker
						courses={courseOptions}
						selectedSlug={selectedSlug}
						onSelect={handleSelectCourse}
					/>
				</div>
			)}

			{sections}
		</div>
	);
}
