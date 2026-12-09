// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import type { StudyRhythmResult } from "../../../data/analytics";
import { CONFIDENCE_LOW_MAX } from "../../../data/analytics/accuracy";
import { useStudyRhythm } from "../../../data/useAnalytics";
import { chartColors } from "../../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { BucketTable } from "./BucketTable";
import { CalendarGrid, emptyLook } from "./CalendarGrid";
import {
	formatDate,
	formatPercent,
	formatPoints,
	formatWeekday,
	joinList,
} from "./chartUtils";
import { DateRangeControl, useDateRange } from "./DateRange";
import {
	InsightCard,
	InsightMessage,
	LegendItem,
	useChartTooltip,
} from "./InsightCard";
import { SECTION_IDS } from "./SectionHeading";
import { getBrowserTimeZone } from "./timeZone";

const S = DASHBOARD_STRINGS.INSIGHTS;
type Rhythm = StudyRhythmResult;
type Day = Rhythm["days"][number];
type Weekday = Rhythm["weekdays"][number];

/** Diverging bins, in percentage points from the average: matches DAILY_LEGEND. */
export function deviationFill(diff: number): string {
	if (diff <= -0.1) return chartColors.below2;
	if (diff <= -0.03) return chartColors.below1;
	if (diff < 0.03) return chartColors.neutral;
	if (diff < 0.1) return chartColors.above1;
	return chartColors.above2;
}

const LEGEND_FILLS = [
	chartColors.below2,
	chartColors.below1,
	chartColors.neutral,
	chartColors.above1,
	chartColors.above2,
];

function DayTooltip({ day, average }: { day: Day; average: number }) {
	return (
		<div className="space-y-0.5">
			<p className="font-semibold">{formatDate(day.date)}</p>
			<p>
				{S.FIRST_TRIES(day.firstTryCount)}
				{day.accuracy !== null &&
					` · ${S.TOOLTIP_RIGHT(formatPercent(day.accuracy), formatPoints(day.accuracy - average))}`}
			</p>
			{day.confidenceLevel === "LOW" && <p>{S.TOOLTIP_THIN}</p>}
			{day.standsOut !== "NONE" && <p>{S.TOOLTIP_STANDS_OUT}</p>}
		</div>
	);
}

const ROW = 26;
const PLOT_LEFT = 44;
const PLOT_RIGHT = 376;

/** Accuracy per weekday as dots with their 99% intervals, against the average. */
function WeekdayDots({
	weekdays,
	average,
}: {
	weekdays: Weekday[];
	average: number;
}) {
	const { containerRef, show, hide, element } = useChartTooltip();
	const answered = weekdays.filter((w) => w.firstTryCount > 0);
	const low = Math.min(
		average,
		...answered.map((w) => w.accuracyLow ?? w.accuracy ?? 1),
	);
	const domainMin = Math.max(0, Math.floor((low - 0.02) * 20) / 20);
	const x = (share: number) =>
		PLOT_LEFT +
		((share - domainMin) / (1 - domainMin)) * (PLOT_RIGHT - PLOT_LEFT);
	const height = 7 * ROW + 22;
	// Round steps: every 10 points on a wide axis, every 5 on a narrow one.
	const step = 1 - domainMin > 0.3 ? 0.1 : 0.05;
	const ticks: number[] = [];
	for (let t = 1; t >= domainMin - 1e-9; t -= step)
		ticks.unshift(Number(t.toFixed(2)));
	return (
		<div ref={containerRef} className="relative">
			<svg
				viewBox={`0 0 400 ${height}`}
				className="w-full max-w-lg block"
				role="img"
				aria-label={`${S.DAILY_WEEKDAYS}. ${S.DAILY_WEEKDAYS_HINT}`}
			>
				{ticks.map((t) => (
					<g key={t}>
						<line
							x1={x(t)}
							x2={x(t)}
							y1={4}
							y2={7 * ROW}
							stroke={chartColors.grid}
						/>
						<text
							x={x(t)}
							y={7 * ROW + 16}
							textAnchor="middle"
							fontSize={10}
							className="fill-text-muted"
						>
							{formatPercent(t)}
						</text>
					</g>
				))}
				<line
					x1={x(average)}
					x2={x(average)}
					y1={0}
					y2={7 * ROW + 4}
					stroke="currentColor"
					className="text-text-muted"
					strokeWidth={1.5}
				/>
				{weekdays.map((w, i) => {
					const y = i * ROW + ROW / 2 + 2;
					const thin = w.confidenceLevel === "LOW";
					const color =
						w.standsOut === "ABOVE"
							? chartColors.above2
							: w.standsOut === "BELOW"
								? chartColors.below2
								: chartColors.line;
					const tooltip = (
						<div className="space-y-0.5">
							<p className="font-semibold">{formatWeekday(w.weekday)}</p>
							<p>
								{S.FIRST_TRIES(w.firstTryCount)}
								{w.accuracy !== null &&
									` · ${S.TOOLTIP_RIGHT(formatPercent(w.accuracy), formatPoints(w.accuracy - average))}`}
							</p>
							{w.accuracyLow !== null && w.accuracyHigh !== null && (
								<p>
									{S.TOOLTIP_LIKELY(
										formatPercent(w.accuracyLow),
										formatPercent(w.accuracyHigh),
									)}
								</p>
							)}
						</div>
					);
					return (
						<g
							key={w.weekday}
							onPointerEnter={(e) => show(e, tooltip)}
							onPointerMove={(e) => show(e, tooltip)}
							onPointerLeave={hide}
						>
							<rect
								x={0}
								y={y - ROW / 2}
								width={400}
								height={ROW}
								fill="transparent"
							/>
							<text
								x={0}
								y={y}
								dominantBaseline="central"
								fontSize={11}
								className="fill-text-secondary"
							>
								{formatWeekday(w.weekday).slice(0, 3)}
							</text>
							{w.accuracy === null ? (
								<text
									x={PLOT_LEFT}
									y={y}
									dominantBaseline="central"
									fontSize={10}
									className="fill-text-muted"
								>
									{S.ACTIVITY_TOOLTIP_NONE}
								</text>
							) : (
								<>
									{w.accuracyLow !== null && w.accuracyHigh !== null && (
										<line
											x1={x(w.accuracyLow)}
											x2={x(w.accuracyHigh)}
											y1={y}
											y2={y}
											stroke={color}
											strokeOpacity={thin ? 0.35 : 0.6}
											strokeWidth={2}
											strokeLinecap="round"
										/>
									)}
									<circle
										cx={x(w.accuracy)}
										cy={y}
										r={thin ? 3 : 5}
										fill={thin ? chartColors.neutral : color}
										stroke="currentColor"
										className="text-surface"
										strokeWidth={2}
									/>
								</>
							)}
						</g>
					);
				})}
			</svg>
			{element}
		</div>
	);
}

export interface DailyAccuracyCalendarProps {
	/** Null for all courses. */
	courseSlug: string | null;
	courseName?: string;
	timeZone?: string;
}

export function DailyAccuracyCalendar({
	courseSlug,
	courseName,
	timeZone = getBrowserTimeZone(),
}: DailyAccuracyCalendarProps) {
	const { range, setRange } = useDateRange(timeZone);
	const { data: rhythm, error } = useStudyRhythm({
		courseSlug,
		timeZone,
		from: range.from,
		to: range.to,
	});
	const { data: bounds } = useStudyRhythm({ courseSlug, timeZone });
	const average = rhythm?.accuracy ?? null;

	let body: React.ReactNode;
	let table: React.ReactNode;
	let prompt: React.ReactNode;
	if (error) body = <InsightMessage>{S.ERROR}</InsightMessage>;
	else if (
		!rhythm ||
		!bounds?.firstDate ||
		!bounds.lastDate ||
		bounds.accuracy === null
	)
		body = <InsightMessage>{S.DAILY_EMPTY}</InsightMessage>;
	else if (average === null)
		// Answers exist, just not in the chosen range.
		body = (
			<InsightMessage>
				{S.RANGE_EMPTY(
					formatDate(bounds.firstDate),
					formatDate(bounds.lastDate),
				)}
			</InsightMessage>
		);
	else {
		const answeredDays = rhythm.days.filter((d) => d.firstTryCount > 0);
		const start = range.from ?? answeredDays[0]?.date ?? bounds.firstDate;
		const end = range.to ?? answeredDays.at(-1)?.date ?? bounds.lastDate;
		const byDate = new Map(rhythm.days.map((d) => [d.date, d]));
		const days = (weekdays: Weekday[]) =>
			joinList(weekdays.map((w) => `${formatWeekday(w.weekday)}s`));
		const above = rhythm.weekdays.filter((w) => w.standsOut === "ABOVE");
		const below = rhythm.weekdays.filter((w) => w.standsOut === "BELOW");
		const daysAbove = answeredDays.filter((d) => d.standsOut === "ABOVE");
		const daysBelow = answeredDays.filter((d) => d.standsOut === "BELOW");
		body = (
			<div className="space-y-5">
				<div className="space-y-3">
					<CalendarGrid
						start={start}
						end={end}
						label={S.DAILY_TITLE}
						getLook={({ date }) => {
							const day = byDate.get(date);
							if (!day || day.accuracy === null)
								return emptyLook(
									<>
										<span className="font-semibold">{formatDate(date)}</span>
										{" · "}
										{day?.answeredCount
											? S.DAILY_TOOLTIP_RETRIES
											: S.DAILY_TOOLTIP_NONE}
									</>,
								);
							const thin = day.confidenceLevel === "LOW";
							return {
								fill: thin
									? chartColors.empty
									: deviationFill(day.accuracy - average),
								dot: thin ? chartColors.dot : undefined,
								stroke: day.standsOut === "NONE" ? undefined : "currentColor",
								tooltip: <DayTooltip day={day} average={average} />,
							};
						}}
					/>
					<div className="flex flex-wrap items-center gap-x-4 gap-y-2">
						{S.DAILY_LEGEND.map((label, i) => (
							<LegendItem key={label} label={label} fill={LEGEND_FILLS[i]} />
						))}
						<LegendItem
							label={S.DAILY_LEGEND_THIN(CONFIDENCE_LOW_MAX + 1)}
							fill={chartColors.empty}
							dot={chartColors.dot}
						/>
						<LegendItem label={S.DAILY_LEGEND_NONE} fill={chartColors.empty} />
						<LegendItem
							label={S.DAILY_LEGEND_STANDS_OUT}
							fill={chartColors.empty}
							stroke="currentColor"
						/>
					</div>
				</div>
				<div className="space-y-2">
					<h3 className="text-sm font-semibold text-text-primary">
						{S.DAILY_WEEKDAYS}
					</h3>
					<p className="text-xs text-text-muted">{S.DAILY_WEEKDAYS_HINT}</p>
					<WeekdayDots weekdays={rhythm.weekdays} average={average} />
				</div>
				<div className="text-sm text-text-secondary space-y-1">
					{above.length > 0 && <p>{S.DAILY_ABOVE(days(above))}</p>}
					{below.length > 0 && <p>{S.DAILY_BELOW(days(below))}</p>}
					{above.length + below.length === 0 && <p>{S.DAILY_NONE}</p>}
					{daysAbove.length + daysBelow.length > 0 && (
						<p>{S.DAILY_DAYS_STAND_OUT(daysAbove.length, daysBelow.length)}</p>
					)}
				</div>
			</div>
		);
		table = (
			<BucketTable
				heading={S.DAILY_TABLE_DAY}
				rows={rhythm.weekdays}
				label={(w) => formatWeekday(w.weekday)}
			/>
		);
		prompt = S.DAILY_PROMPT;
	}

	return (
		<InsightCard
			ariaLabel={DASHBOARD_STRINGS.ARIA.DAILY_SECTION}
			title={S.DAILY_TITLE}
			id={SECTION_IDS.DAILY}
			description={
				<>
					{courseSlug && courseName
						? `${S.COURSE_SCOPE(courseName)} `
						: `${S.ALL_COURSES_SCOPE} `}
					{average !== null &&
						`${S.DAILY_DESCRIPTION(formatPercent(average))} `}
					{courseSlug ? S.DAILY_SAME_COURSE : S.ALL_COURSES_COMPARE}
				</>
			}
			controls={
				<DateRangeControl
					range={range}
					onChange={setRange}
					timeZone={timeZone}
				/>
			}
			table={table}
			prompt={prompt}
		>
			{body}
		</InsightCard>
	);
}
