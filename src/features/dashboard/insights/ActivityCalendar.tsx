// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import type { StudyRhythmResult } from "../../../data/analytics";
import {
	DEFAULT_MIN_BREAK_DAYS,
	daysBetween,
} from "../../../data/analytics/rhythm";
import { useStudyRhythm } from "../../../data/useAnalytics";
import { chartColors } from "../../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { CalendarGrid, emptyLook } from "./CalendarGrid";
import { earlierDate, formatDate, laterDate, parseDate } from "./chartUtils";
import { DateRangeControl, useDateRange } from "./DateRange";
import { InsightCard, InsightMessage, LegendItem } from "./InsightCard";
import { SECTION_IDS } from "./SectionHeading";
import { getBrowserTimeZone, todayIn } from "./timeZone";

const S = DASHBOARD_STRINGS.INSIGHTS;
type Day = StudyRhythmResult["days"][number];

/** Lower bounds of the answer-count bins, matching ACTIVITY_LEGEND_BINS. */
const BINS = [1, 10, 25, 50];

export function activityFill(day: Day | undefined): {
	fill: string;
	stroke?: string;
} {
	if (!day) return { fill: chartColors.empty };
	if (day.answeredCount === 0)
		return { fill: chartColors.empty, stroke: chartColors.seq[0] };
	let bin = 0;
	for (let i = 0; i < BINS.length; i++)
		if (day.answeredCount >= BINS[i]) bin = i;
	return { fill: chartColors.seq[bin] };
}

function MonthTable({ days }: { days: Day[] }) {
	const months = new Map<string, { active: number; answers: number }>();
	for (const day of days) {
		const key = day.date.slice(0, 7);
		const month = months.get(key) ?? { active: 0, answers: 0 };
		month.active++;
		month.answers += day.answeredCount;
		months.set(key, month);
	}
	const format = new Intl.DateTimeFormat("en-GB", {
		month: "long",
		year: "numeric",
		timeZone: "UTC",
	});
	return (
		<table className="w-full text-sm text-left">
			<thead className="text-xs text-text-muted">
				<tr>
					<th className="py-1 pr-3 font-medium">{S.ACTIVITY_TABLE_MONTH}</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.ACTIVITY_TABLE_DAYS}
					</th>
					<th className="py-1 font-medium text-right">
						{S.ACTIVITY_TABLE_ANSWERS}
					</th>
				</tr>
			</thead>
			<tbody className="text-text-secondary">
				{[...months].map(([key, m]) => (
					<tr key={key} className="border-t border-surface-border">
						<td className="py-1 pr-3">
							{format.format(parseDate(`${key}-01`))}
						</td>
						<td className="py-1 pr-3 text-right tabular-nums">{m.active}</td>
						<td className="py-1 text-right tabular-nums">{m.answers}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

export function ActivityCalendar({
	courseSlug = null,
	timeZone = getBrowserTimeZone(),
}: {
	/** Null for all courses. */
	courseSlug?: string | null;
	timeZone?: string;
}) {
	const { range, setRange } = useDateRange(timeZone);
	const { data: rhythm, error } = useStudyRhythm({
		courseSlug,
		timeZone,
		from: range.from,
		to: range.to,
	});
	// All time, for the bounds of the learner's data (shared with other charts).
	const { data: bounds } = useStudyRhythm({ courseSlug, timeZone });

	let body: React.ReactNode;
	let table: React.ReactNode;
	if (error) body = <InsightMessage>{S.ERROR}</InsightMessage>;
	else if (!rhythm || !bounds?.firstDate || !bounds.lastDate)
		body = <InsightMessage>{S.ACTIVITY_EMPTY}</InsightMessage>;
	else {
		// The calendar spans the chosen range, or the data when unbounded.
		const start = range.from ?? rhythm.firstDate ?? bounds.firstDate;
		const end = range.to ?? rhythm.lastDate ?? bounds.lastDate;
		// Days counted run up to today at most: the rest of the year is ahead…
		const today = todayIn(timeZone);
		// …and from the first activity at the earliest: days before the
		// learner ever started are not days off.
		const span = Math.max(
			0,
			daysBetween(laterDate(start, bounds.firstDate), earlierDate(end, today)) +
				1,
		);
		const byDate = new Map(rhythm.days.map((d) => [d.date, d]));
		const longest = rhythm.breaks[0];
		body = (
			<div className="space-y-3">
				<CalendarGrid
					start={start}
					end={end}
					label={`${S.ACTIVITY_TITLE} ${S.ACTIVITY_SUMMARY(rhythm.activeDayCount, span)}`}
					getLook={({ date }) => {
						const day = byDate.get(date);
						const tooltip = (
							<>
								<span className="font-semibold">{formatDate(date)}</span>
								{" · "}
								{!day
									? S.ACTIVITY_TOOLTIP_NONE
									: day.answeredCount === 0
										? S.ACTIVITY_TOOLTIP_VISIT
										: S.ANSWERS(day.answeredCount)}
							</>
						);
						return day ? { ...activityFill(day), tooltip } : emptyLook(tooltip);
					}}
				/>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
					<LegendItem label={S.ACTIVITY_LEGEND_NONE} fill={chartColors.empty} />
					<LegendItem
						label={S.ACTIVITY_LEGEND_VISIT}
						fill={chartColors.empty}
						stroke={chartColors.seq[0]}
					/>
					<span className="text-xs text-text-muted">
						{S.ACTIVITY_LEGEND_TITLE}
					</span>
					{S.ACTIVITY_LEGEND_BINS.map((label, i) => (
						<LegendItem key={label} label={label} fill={chartColors.seq[i]} />
					))}
				</div>
				{rhythm.activeDayCount === 0 ? (
					<InsightMessage>
						{S.RANGE_EMPTY(
							formatDate(bounds.firstDate),
							formatDate(bounds.lastDate),
						)}
					</InsightMessage>
				) : (
					<div className="text-sm text-text-secondary space-y-1">
						<p>{S.ACTIVITY_SUMMARY(rhythm.activeDayCount, span)}</p>
						<p>
							{longest
								? S.ACTIVITY_BREAKS(
										S.ACTIVITY_BREAK(
											longest.days,
											formatDate(longest.fromDate),
											formatDate(longest.toDate),
										),
									)
								: S.ACTIVITY_NO_BREAKS(DEFAULT_MIN_BREAK_DAYS)}
						</p>
					</div>
				)}
			</div>
		);
		table = <MonthTable days={rhythm.days} />;
	}

	return (
		<InsightCard
			ariaLabel={DASHBOARD_STRINGS.ARIA.ACTIVITY_SECTION}
			id={SECTION_IDS.ACTIVITY}
			title={S.ACTIVITY_TITLE}
			controls={
				<DateRangeControl
					range={range}
					onChange={setRange}
					timeZone={timeZone}
				/>
			}
			table={table}
			prompt={rhythm?.activeDayCount ? S.ACTIVITY_PROMPT : undefined}
		>
			{body}
		</InsightCard>
	);
}
