// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type RefObject, useEffect, useState } from "react";
import type { AccuracyTrendResult } from "../../../data/analytics";
import { CONFIDENCE_LOW_MAX } from "../../../data/analytics/accuracy";
import { TREND_MIN_PER_HALF } from "../../../data/analytics/trend";
import { useAccuracyTrend } from "../../../data/useAnalytics";
import { chartColors } from "../../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import {
	formatDate,
	formatDayMonth,
	formatMonth,
	formatMonthYear,
	formatPercent,
	formatPoints,
} from "./chartUtils";
import { InsightCard, InsightMessage, useChartTooltip } from "./InsightCard";
import { SECTION_IDS } from "./SectionHeading";
import { getBrowserTimeZone } from "./timeZone";

const S = DASHBOARD_STRINGS.INSIGHTS;
type Period = AccuracyTrendResult["periods"][number];
type Granularity = AccuracyTrendResult["granularity"];

const HEIGHT = 224;
const PLOT_TOP = 10;
const PLOT_BOTTOM = 178;
const PLOT_LEFT = 38;
const PLOT_RIGHT_PAD = 10;
/** Used until the real width is measured, and where nothing can measure it. */
const FALLBACK_WIDTH = 640;
/** Room one label on the time axis needs, so neighbours never touch. */
const LABEL_ROOM = { week: 44, month: 30 };

/** The width of an element, kept up to date as it is resized. */
function useElementWidth(ref: RefObject<HTMLElement | null>): number {
	const [width, setWidth] = useState(FALLBACK_WIDTH);
	useEffect(() => {
		const el = ref.current;
		if (!el || typeof ResizeObserver === "undefined") return;
		const update = () => {
			if (el.clientWidth > 0) setWidth(el.clientWidth);
		};
		update();
		const observer = new ResizeObserver(update);
		observer.observe(el);
		return () => observer.disconnect();
	}, [ref]);
	return width;
}

/** "July 2026", or "Week of 6 Jul 2026". */
function periodName(period: Period, granularity: Granularity): string {
	return granularity === "month"
		? formatMonthYear(period.start)
		: S.TREND_WEEK_OF(formatDate(period.start));
}

/**
 * Runs of periods the line joins: periods with enough first tries, in
 * order. A period without any first try ends a run, so the line never
 * crosses a break; one with thin evidence is skipped over.
 */
export function trendRuns(periods: Period[]): number[][] {
	const runs: number[][] = [];
	let run: number[] = [];
	periods.forEach((period, i) => {
		if (period.firstTryCount === 0) {
			if (run.length > 0) runs.push(run);
			run = [];
		} else if (period.confidenceLevel !== "LOW") run.push(i);
	});
	if (run.length > 0) runs.push(run);
	return runs;
}

/** First-try accuracy per period: dots with their 99% intervals, joined in time. */
function TrendChart({
	periods,
	granularity,
	average,
}: {
	periods: Period[];
	granularity: Granularity;
	average: number;
}) {
	const { containerRef, show, hide, element } = useChartTooltip();
	const width = useElementWidth(containerRef);
	const [hovered, setHovered] = useState<number | null>(null);

	const band = (width - PLOT_LEFT - PLOT_RIGHT_PAD) / periods.length;
	const x = (i: number) => PLOT_LEFT + (i + 0.5) * band;
	const solid = periods.filter(
		(p) => p.accuracy !== null && p.confidenceLevel !== "LOW",
	);
	const low = Math.min(
		average,
		...solid.map((p) => p.accuracyLow ?? p.accuracy ?? 1),
	);
	const domainMin = Math.max(0, Math.floor((low - 0.02) * 10) / 10);
	const y = (share: number) =>
		PLOT_BOTTOM -
		((Math.max(domainMin, share) - domainMin) / (1 - domainMin)) *
			(PLOT_BOTTOM - PLOT_TOP);
	// Round steps: every 10 points on a narrow axis, every 20 on a wide one.
	const step = 1 - domainMin > 0.5 ? 0.2 : 0.1;
	const ticks: number[] = [];
	for (let t = 1; t >= domainMin - 1e-9; t -= step)
		ticks.push(Number(t.toFixed(2)));
	const labelEvery = Math.max(1, Math.ceil(LABEL_ROOM[granularity] / band));
	const markRadius = Math.max(2.5, Math.min(4.5, band / 2 - 1));

	return (
		<div ref={containerRef} className="relative">
			<svg
				viewBox={`0 0 ${width} ${HEIGHT}`}
				width="100%"
				height={HEIGHT}
				className="block touch-none"
				role="img"
				aria-label={`${S.TREND_TITLE} ${S.TREND_HINT(
					S.TREND_PERIOD[granularity],
					CONFIDENCE_LOW_MAX + 1,
				)}`}
			>
				{ticks.map((t) => (
					<g key={t}>
						<line
							x1={PLOT_LEFT}
							x2={width - PLOT_RIGHT_PAD}
							y1={y(t)}
							y2={y(t)}
							stroke={chartColors.grid}
						/>
						<text
							x={PLOT_LEFT - 6}
							y={y(t)}
							textAnchor="end"
							dominantBaseline="central"
							fontSize={10}
							className="fill-text-muted"
						>
							{formatPercent(t)}
						</text>
					</g>
				))}
				{periods.map(
					(period, i) =>
						i % labelEvery === 0 && (
							<g key={period.start}>
								<text
									x={x(i)}
									y={PLOT_BOTTOM + 16}
									textAnchor="middle"
									fontSize={10}
									className="fill-text-muted"
								>
									{granularity === "month"
										? formatMonth(period.start)
										: formatDayMonth(period.start)}
								</text>
								{/* The year, under the first label and wherever it changes. */}
								{(i === 0 ||
									period.start.slice(0, 4) !==
										periods[i - labelEvery].start.slice(0, 4)) && (
									<text
										x={x(i)}
										y={PLOT_BOTTOM + 30}
										textAnchor="middle"
										fontSize={10}
										className="fill-text-muted"
									>
										{period.start.slice(0, 4)}
									</text>
								)}
							</g>
						),
				)}
				<line
					x1={PLOT_LEFT}
					x2={width - PLOT_RIGHT_PAD}
					y1={y(average)}
					y2={y(average)}
					stroke="currentColor"
					className="text-text-muted"
					strokeWidth={1.5}
				/>
				{hovered !== null && (
					<line
						x1={x(hovered)}
						x2={x(hovered)}
						y1={PLOT_TOP}
						y2={PLOT_BOTTOM}
						stroke={chartColors.neutral}
						strokeDasharray="3 3"
					/>
				)}
				{trendRuns(periods).map((run) => (
					<polyline
						key={run[0]}
						points={run
							.map((i) => `${x(i)},${y(periods[i].accuracy as number)}`)
							.join(" ")}
						fill="none"
						stroke={chartColors.line}
						strokeWidth={2}
						strokeLinejoin="round"
						strokeLinecap="round"
					/>
				))}
				{periods.map((period, i) => {
					if (period.accuracy === null) return null;
					const thin = period.confidenceLevel === "LOW";
					return (
						<g key={period.start} pointerEvents="none">
							{!thin &&
								period.accuracyLow !== null &&
								period.accuracyHigh !== null && (
									<line
										x1={x(i)}
										x2={x(i)}
										y1={y(period.accuracyLow)}
										y2={y(period.accuracyHigh)}
										stroke={chartColors.line}
										strokeOpacity={0.45}
										strokeWidth={2}
										strokeLinecap="round"
									/>
								)}
							<circle
								cx={x(i)}
								cy={y(period.accuracy)}
								r={thin ? Math.min(3, markRadius) : markRadius}
								fill={thin ? chartColors.neutral : chartColors.line}
								stroke="currentColor"
								className="text-surface"
								strokeWidth={thin ? 1.5 : 2}
							/>
						</g>
					);
				})}
				{periods.map((period, i) => {
					const tooltip = (
						<div className="space-y-0.5">
							<p className="font-semibold">{periodName(period, granularity)}</p>
							{period.accuracy === null ? (
								<p>{S.TREND_TOOLTIP_NONE}</p>
							) : (
								<>
									<p>
										{S.FIRST_TRIES(period.firstTryCount)}
										{" · "}
										{S.TOOLTIP_RIGHT(
											formatPercent(period.accuracy),
											formatPoints(period.accuracy - average),
										)}
									</p>
									{period.confidenceLevel === "LOW" ? (
										<p>{S.TOOLTIP_THIN}</p>
									) : (
										period.accuracyLow !== null &&
										period.accuracyHigh !== null && (
											<p>
												{S.TOOLTIP_LIKELY(
													formatPercent(period.accuracyLow),
													formatPercent(period.accuracyHigh),
												)}
											</p>
										)
									)}
								</>
							)}
						</div>
					);
					const enter = (e: React.PointerEvent) => {
						setHovered(i);
						show(e, tooltip);
					};
					return (
						<rect
							key={period.start}
							data-period={period.start}
							x={PLOT_LEFT + i * band}
							y={0}
							width={band}
							height={HEIGHT}
							fill="transparent"
							onPointerEnter={enter}
							onPointerMove={enter}
							onPointerLeave={() => {
								setHovered(null);
								hide();
							}}
						/>
					);
				})}
			</svg>
			{element}
		</div>
	);
}

function PeriodTable({
	periods,
	granularity,
}: {
	periods: Period[];
	granularity: Granularity;
}) {
	return (
		<table className="w-full text-sm text-left">
			<thead className="text-xs text-text-muted">
				<tr>
					<th className="py-1 pr-3 font-medium">{S.TREND_TABLE_PERIOD}</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.TABLE_FIRST_TRIES}
					</th>
					<th className="py-1 pr-3 font-medium text-right">
						{S.TABLE_ACCURACY}
					</th>
					<th className="py-1 font-medium">{S.TABLE_RANGE}</th>
				</tr>
			</thead>
			<tbody className="text-text-secondary">
				{periods.map((period) => (
					<tr key={period.start} className="border-t border-surface-border">
						<td className="py-1 pr-3">{periodName(period, granularity)}</td>
						<td className="py-1 pr-3 text-right tabular-nums">
							{period.firstTryCount}
						</td>
						<td className="py-1 pr-3 text-right tabular-nums">
							{formatPercent(period.accuracy)}
						</td>
						<td className="py-1 tabular-nums">
							{period.accuracyLow === null || period.accuracyHigh === null
								? "–"
								: `${formatPercent(period.accuracyLow)}–${formatPercent(period.accuracyHigh)}`}
						</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}

const VERDICTS = {
	UP: S.TREND_UP,
	DOWN: S.TREND_DOWN,
	NONE: S.TREND_NONE,
};
const PROMPTS = {
	UP: S.TREND_PROMPT_UP,
	DOWN: S.TREND_PROMPT_DOWN,
	NONE: S.TREND_PROMPT_NONE,
};

export interface AccuracyTrendProps {
	/** Null for all courses. */
	courseSlug: string | null;
	courseName?: string;
	/** Defaults to the browser's. */
	timeZone?: string;
}

/** First-try accuracy over time, and the earlier half of the problems against the later half. */
export function AccuracyTrend({
	courseSlug,
	courseName,
	timeZone = getBrowserTimeZone(),
}: AccuracyTrendProps) {
	const { data: trend, error } = useAccuracyTrend({ courseSlug, timeZone });
	const average = trend?.accuracy ?? null;

	let body: React.ReactNode;
	let table: React.ReactNode;
	let prompt: React.ReactNode;
	if (error) body = <InsightMessage>{S.ERROR}</InsightMessage>;
	else if (!trend || average === null)
		body = <InsightMessage>{S.TREND_EMPTY}</InsightMessage>;
	else {
		const { periods, granularity, thenNow } = trend;
		body = (
			<div className="space-y-4">
				<p className="text-xs text-text-muted">
					{S.TREND_HINT(S.TREND_PERIOD[granularity], CONFIDENCE_LOW_MAX + 1)}
				</p>
				<TrendChart
					periods={periods}
					granularity={granularity}
					average={average}
				/>
				<div className="text-sm text-text-secondary space-y-1">
					{thenNow === null ? (
						<p>{S.TREND_TOO_EARLY(TREND_MIN_PER_HALF * 2)}</p>
					) : (
						<>
							<p>
								{S.TREND_THEN(
									thenNow.earlier.firstTryCount,
									formatDate(thenNow.earlier.fromDate),
									formatDate(thenNow.earlier.toDate),
									formatPercent(thenNow.earlier.accuracy),
								)}
							</p>
							<p>
								{S.TREND_NOW(
									thenNow.recent.firstTryCount,
									formatDate(thenNow.recent.fromDate),
									formatDate(thenNow.recent.toDate),
									formatPercent(thenNow.recent.accuracy),
								)}
							</p>
							<p>{VERDICTS[thenNow.direction]}</p>
						</>
					)}
				</div>
			</div>
		);
		table = <PeriodTable periods={periods} granularity={granularity} />;
		if (thenNow !== null) prompt = PROMPTS[thenNow.direction];
	}

	return (
		<InsightCard
			ariaLabel={DASHBOARD_STRINGS.ARIA.TREND_SECTION}
			id={SECTION_IDS.TREND}
			title={S.TREND_TITLE}
			description={
				<>
					{courseSlug && courseName
						? `${S.COURSE_SCOPE(courseName)} `
						: `${S.ALL_COURSES_SCOPE} `}
					{trend &&
						average !== null &&
						`${S.TREND_DESCRIPTION(
							S.TREND_PERIOD[trend.granularity],
							formatPercent(average),
						)} `}
					{courseSlug ? S.TREND_HARDER : S.ALL_COURSES_COMPARE}
				</>
			}
			table={table}
			prompt={prompt}
		>
			{body}
		</InsightCard>
	);
}
