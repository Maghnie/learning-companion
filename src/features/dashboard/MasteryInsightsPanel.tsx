// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type ReactNode, useId, useState } from "react";
import {
	type Chapter,
	type ChapterAccuracyResult,
	isBetterLately,
	type ThenNowResult,
} from "../../data/analytics";
import { DEFAULT_MASTERY_INSIGHTS_LIMIT } from "../../data/analytics/queries";
import {
	useChapterTrends,
	useComfortZone,
	useMasteryInsights,
} from "../../data/useAnalytics";
import { DASHBOARD_STRINGS } from "./dashboard-strings";
import { formatDate, formatPercent } from "./insights/chartUtils";
import { SECTION_IDS, SectionHeading } from "./insights/SectionHeading";
import { getBrowserTimeZone, toLocalDate } from "./insights/timeZone";
import { formatCourseLabel } from "./labels";

const LIMIT_OPTIONS = [3, 5, 10, 15, 20];

const TONES = {
	warning: {
		dot: "bg-status-warning",
		badge: "bg-status-warning/10 text-status-warning border-status-warning/20",
		text: "text-status-warning",
		bar: "bg-status-warning",
	},
	success: {
		dot: "bg-status-success",
		badge: "bg-status-success/10 text-status-success border-status-success/20",
		text: "text-status-success",
		bar: "bg-status-success",
	},
};

/** One list of levels: the weak ones or the solid ones. */
function AreaList({
	tone,
	title,
	badge,
	subtitle,
	empty,
	items,
	label,
	timeZone,
	trends,
	markChapter = () => null,
	footer,
}: {
	tone: keyof typeof TONES;
	title: string;
	badge: string;
	subtitle: string;
	empty: string;
	items: ChapterAccuracyResult[];
	label: (chapter: Chapter) => string;
	timeZone: string;
	/** Then and now, for the chapters with enough problems. */
	trends: Map<Chapter, ThenNowResult>;
	/** A small badge beside a chapter's name, or null for none. */
	markChapter?: (chapter: Chapter) => string | null;
	footer?: ReactNode;
}) {
	const colors = TONES[tone];
	return (
		<div className="bg-surface-border/20 p-3 sm:p-4 rounded-card space-y-3">
			<div className="flex items-center justify-between gap-2">
				<h3 className="text-sm font-semibold text-text-primary flex items-center gap-2">
					<span className={`h-2.5 w-2.5 rounded-full ${colors.dot}`} />
					{title}
				</h3>
				<span
					className={`shrink-0 whitespace-nowrap text-[10px] font-medium uppercase px-2 py-0.5 rounded-full border ${colors.badge}`}
				>
					{badge}
				</span>
			</div>
			<p className="text-xs text-text-muted">{subtitle}</p>

			{items.length === 0 ? (
				<p className="text-xs text-text-secondary italic py-2">{empty}</p>
			) : (
				<ul className="space-y-2.5 pt-1">
					{items.map((item) => {
						const percent = Math.round((item.accuracy ?? 0) * 100);
						const { courseSlug, chapterSlug } = item.chapter;
						const mark = markChapter(item.chapter);
						const thenNow = trends.get(item.chapter);
						return (
							<li
								key={`${courseSlug}/${chapterSlug}`}
								className="p-2.5 bg-surface rounded-sm flex flex-col gap-1.5"
							>
								<div className="flex items-center justify-between gap-2 text-xs font-medium">
									<span className="text-text-primary truncate">
										{label(item.chapter)}
									</span>
									{mark && (
										<span className="ml-auto shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-primary-light text-primary border border-primary/20">
											{mark}
										</span>
									)}
									<span className={`${colors.text} font-semibold`}>
										{percent}%
									</span>
								</div>
								<div className="w-full bg-surface-border rounded-full h-1.5 overflow-hidden">
									<div
										className={`${colors.bar} h-full rounded-full transition-all duration-300`}
										style={{ width: `${percent}%` }}
									/>
								</div>
								<div className="flex items-center justify-between text-[11px] text-text-muted">
									<span>
										{DASHBOARD_STRINGS.PROBLEMS(item.interactionCount)}
									</span>
									<span>
										{DASHBOARD_STRINGS.CONFIDENCE[item.confidenceLevel]}
									</span>
								</div>
								<div className="flex flex-wrap items-center justify-between gap-x-3 text-[11px] text-text-muted">
									{thenNow && (
										<span>
											{DASHBOARD_STRINGS.THEN_NOW(
												formatPercent(thenNow.earlier.accuracy),
												formatPercent(thenNow.recent.accuracy),
											)}
										</span>
									)}
									{item.lastAttemptedAt !== null && (
										<span className="ml-auto">
											{DASHBOARD_STRINGS.LAST_ANSWERED(
												formatDate(toLocalDate(item.lastAttemptedAt, timeZone)),
											)}
										</span>
									)}
								</div>
							</li>
						);
					})}
				</ul>
			)}
			{footer}
		</div>
	);
}

export function MasteryInsightsPanel({
	courseSlug,
	courseName,
	courseLabels = {},
	timeZone = getBrowserTimeZone(),
}: {
	/** Null for all courses. */
	courseSlug: string | null;
	courseName?: string;
	/** Course names by slug, for labelling chapters over all courses. */
	courseLabels?: Record<string, string>;
	/** Defaults to the browser's. */
	timeZone?: string;
}) {
	const [limit, setLimit] = useState(DEFAULT_MASTERY_INSIGHTS_LIMIT);
	const limitId = useId();
	const { data, error } = useMasteryInsights(courseSlug, limit);
	const { data: comfortZone } = useComfortZone(courseSlug, limit);
	const { data: chapterTrends } = useChapterTrends({ courseSlug, timeZone });
	const trends = chapterTrends ?? new Map<Chapter, ThenNowResult>();
	// Over all courses, a chapter name alone is ambiguous: add its course.
	const label = (chapter: Chapter) =>
		courseSlug
			? chapter.title
			: `${chapter.title} · ${courseLabels[chapter.courseSlug] ?? formatCourseLabel({ slug: chapter.courseSlug })}`;
	const comfortChapters = new Set((comfortZone ?? []).map((c) => c.chapter));
	const isComfortZone = (chapter: Chapter) => comfortChapters.has(chapter);
	const isImproving = (chapter: Chapter) => {
		const thenNow = trends.get(chapter);
		return thenNow !== undefined && isBetterLately(thenNow);
	};

	if (error) {
		return (
			<section
				aria-label={DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION}
				className="bg-surface p-6 rounded-card border border-status-error/30 shadow-sm"
			>
				<p className="text-sm font-medium text-status-error">
					{DASHBOARD_STRINGS.MASTERY_INSIGHTS_ERROR}
				</p>
			</section>
		);
	}

	const weakAreas = data.improvementSuggestions;
	const solidAreas = data.strengthenSuggestions;
	return (
		<section
			aria-label={DASHBOARD_STRINGS.ARIA.INSIGHTS_SECTION}
			className="bg-surface-raised p-4 sm:p-6 rounded-card shadow-sm space-y-6"
		>
			<div>
				<SectionHeading id={SECTION_IDS.NEXT}>
					{DASHBOARD_STRINGS.MASTERY_INSIGHTS_TITLE}
				</SectionHeading>
				<p className="text-sm font-medium text-text-primary mt-1">
					{courseSlug && courseName
						? courseName
						: DASHBOARD_STRINGS.COURSE_PICKER_ALL}
				</p>
				<p className="text-xs text-text-secondary mt-1">
					{DASHBOARD_STRINGS.MASTERY_INSIGHTS_DESCRIPTION}
				</p>
				<div className="flex items-center gap-2 mt-3">
					<label htmlFor={limitId} className="text-xs text-text-secondary">
						{DASHBOARD_STRINGS.MASTERY_INSIGHTS_LIMIT_LABEL}
					</label>
					<select
						id={limitId}
						value={limit}
						onChange={(e) => setLimit(Number(e.target.value))}
						className="px-2 py-1 bg-surface text-xs text-text-primary rounded-button border border-surface-border focus:outline-hidden focus:ring-2 focus:ring-primary"
					>
						{LIMIT_OPTIONS.map((n) => (
							<option key={n} value={n}>
								{n}
							</option>
						))}
					</select>
				</div>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
				<AreaList
					tone="warning"
					title={DASHBOARD_STRINGS.WEAK_AREAS_TITLE}
					badge={DASHBOARD_STRINGS.WEAK_AREAS_BADGE}
					subtitle={DASHBOARD_STRINGS.WEAK_AREAS_SUBTITLE}
					empty={DASHBOARD_STRINGS.WEAK_AREAS_EMPTY}
					items={weakAreas}
					label={label}
					timeZone={timeZone}
					trends={trends}
					markChapter={(chapter) =>
						isImproving(chapter) ? DASHBOARD_STRINGS.BETTER_LATELY_BADGE : null
					}
					footer={
						weakAreas.some((item) => isImproving(item.chapter)) && (
							<p className="text-xs text-text-secondary">
								{DASHBOARD_STRINGS.BETTER_LATELY_NOTE}
							</p>
						)
					}
				/>
				<AreaList
					tone="success"
					title={DASHBOARD_STRINGS.SOLID_AREAS_TITLE}
					badge={DASHBOARD_STRINGS.SOLID_AREAS_BADGE}
					subtitle={DASHBOARD_STRINGS.SOLID_AREAS_SUBTITLE}
					empty={DASHBOARD_STRINGS.SOLID_AREAS_EMPTY}
					items={solidAreas}
					label={label}
					timeZone={timeZone}
					trends={trends}
					markChapter={(chapter) =>
						isComfortZone(chapter) ? DASHBOARD_STRINGS.COMFORT_ZONE_BADGE : null
					}
					footer={
						solidAreas.some((item) => isComfortZone(item.chapter)) && (
							<p className="text-xs text-text-secondary">
								{DASHBOARD_STRINGS.COMFORT_ZONE_NOTE}
							</p>
						)
					}
				/>
			</div>
		</section>
	);
}
