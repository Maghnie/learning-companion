// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useRetryOutcomes } from "../../../data/useAnalytics";
import { chartColors } from "../../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { InsightCard, InsightMessage, LegendItem } from "./InsightCard";
import { SECTION_IDS } from "./SectionHeading";

const S = DASHBOARD_STRINGS.INSIGHTS;

interface Segment {
	label: string;
	count: number;
	fill: string;
}

/** One bar of first-try misses, split by what happened next. */
function Bars({ segments, total }: { segments: Segment[]; total: number }) {
	return (
		<div
			className="flex h-6 w-full gap-0.5"
			role="img"
			aria-label={segments.map((s) => `${s.label}: ${s.count}`).join(", ")}
		>
			{segments
				.filter((s) => s.count > 0)
				.map((s) => (
					<div
						key={s.label}
						title={`${s.label}: ${s.count}`}
						className="first:rounded-l last:rounded-r min-w-1"
						style={{
							width: `${(s.count / total) * 100}%`,
							backgroundColor: s.fill,
						}}
					/>
				))}
		</div>
	);
}

export function RetryOutcomes({
	courseSlug,
	courseName,
}: {
	/** Null for all courses. */
	courseSlug: string | null;
	courseName?: string;
}) {
	const { data: r, error } = useRetryOutcomes(courseSlug);

	let body: React.ReactNode;
	let prompt: React.ReactNode;
	if (error) body = <InsightMessage>{S.ERROR}</InsightMessage>;
	else if (!r || r.firstTryMissCount === 0)
		body = (
			<div className="space-y-3">
				<InsightMessage>{S.RETRY_EMPTY}</InsightMessage>
				{r && r.problemsRecorded > 0 && (
					<p className="text-sm text-text-secondary">
						{S.RETRY_SOLUTIONS(r.solutionsViewed, r.problemsRecorded)}
					</p>
				)}
			</div>
		);
	else {
		const total = r.firstTryMissCount;
		const segments: Segment[] = [
			{
				label: S.RETRY_SOLVED,
				count: r.solvedOnRetryCount,
				fill: chartColors.seq[2],
			},
			{
				label: S.RETRY_UNSOLVED,
				count: r.retriedUnsolvedCount,
				fill: chartColors.below1,
			},
			{
				label: S.RETRY_LEFT,
				count: r.notRetriedCount,
				fill: chartColors.below2,
			},
		];
		body = (
			<div className="space-y-4">
				<p className="text-sm text-text-primary">
					{S.RETRY_SUMMARY(
						total,
						r.solvedOnRetryCount + r.retriedUnsolvedCount,
						r.solvedOnRetryCount,
					)}
				</p>
				<Bars segments={segments} total={total} />
				<div className="flex flex-wrap gap-x-5 gap-y-2">
					{segments.map((s) => (
						<LegendItem
							key={s.label}
							label={`${s.label}: ${s.count}`}
							fill={s.fill}
						/>
					))}
				</div>
				{r.problemsRecorded > 0 && (
					<p className="text-sm text-text-secondary">
						{S.RETRY_SOLUTIONS(r.solutionsViewed, r.problemsRecorded)}
					</p>
				)}
			</div>
		);
		prompt = S.RETRY_PROMPT;
	}

	return (
		<InsightCard
			ariaLabel={DASHBOARD_STRINGS.ARIA.RETRY_SECTION}
			title={S.RETRY_TITLE}
			id={SECTION_IDS.RETRY}
			description={
				courseSlug && courseName
					? S.COURSE_SCOPE(courseName)
					: S.ALL_COURSES_SCOPE
			}
			prompt={prompt}
		>
			{body}
		</InsightCard>
	);
}
