// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useState } from "react";
import type { StudyRhythmResult } from "../../../data/analytics";
import { CONFIDENCE_LOW_MAX } from "../../../data/analytics/accuracy";
import { useStudyRhythm } from "../../../data/useAnalytics";
import { chartColors } from "../../../ui/theme/chartColors";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { BucketTable } from "./BucketTable";
import {
	busiestWindow,
	dialPoint,
	formatHour,
	formatPercent,
	formatPoints,
	hourRuns,
	hourWedge,
	joinList,
	smoothPath,
} from "./chartUtils";
import { InsightCard, InsightMessage, useChartTooltip } from "./InsightCard";
import { SECTION_IDS } from "./SectionHeading";
import { getBrowserTimeZone } from "./timeZone";

const S = DASHBOARD_STRINGS.INSIGHTS;

export type Hour = StudyRhythmResult["hours"][number];

/** The dials' viewBox side, and its centre. */
export const SIZE = 280;
export const C = SIZE / 2;
const DIAL = 104; // outer edge of the data
// Each hour's mark sits mid-hour: answers from 10:00 to 10:59 lie between
// the 10 and 11 ticks, as on a clock.
export const LABEL_R = 124;
const LABEL_HOURS = [0, 3, 6, 9, 12, 15, 18, 21];

/** Hour ticks and labels, like a clock face. */
function DialFace({ highlight }: { highlight: number | null }) {
	return (
		<g>
			{Array.from({ length: 24 }, (_, h) => {
				const major = h % 3 === 0;
				const a = dialPoint(C, DIAL + 6, h);
				const b = dialPoint(C, DIAL + (major ? 13 : 10), h);
				return (
					<line
						// biome-ignore lint/suspicious/noArrayIndexKey: fixed 24 hours
						key={h}
						x1={a.x}
						y1={a.y}
						x2={b.x}
						y2={b.y}
						stroke={h === highlight ? chartColors.line : chartColors.grid}
						strokeWidth={major ? 2 : 1}
						strokeLinecap="round"
					/>
				);
			})}
			{LABEL_HOURS.map((h) => {
				const p = dialPoint(C, LABEL_R, h);
				return (
					<text
						key={h}
						x={p.x}
						y={p.y}
						textAnchor="middle"
						dominantBaseline="central"
						className="fill-text-muted"
						fontSize={11}
					>
						{String(h).padStart(2, "0")}
					</text>
				);
			})}
		</g>
	);
}

function Ring({ r, strong = false }: { r: number; strong?: boolean }) {
	return (
		<circle
			cx={C}
			cy={C}
			r={r}
			fill="none"
			stroke={strong ? "currentColor" : chartColors.grid}
			className={strong ? "text-text-muted" : undefined}
			strokeWidth={strong ? 1.25 : 1}
			strokeOpacity={strong ? 0.7 : 1}
		/>
	);
}

function RingLabel({ r, children }: { r: number; children: string }) {
	// Along the 01:30 direction, between the hour labels.
	const p = dialPoint(C, r, 1.5);
	return (
		<text
			x={p.x + 3}
			y={p.y - 3}
			className="fill-text-muted stroke-surface"
			strokeWidth={3}
			paintOrder="stroke"
			pointerEvents="none"
			fontSize={10}
		>
			{children}
		</text>
	);
}

export interface DialProps {
	hours: Hour[];
	hovered: number | null;
	onHover: (hour: number | null, event?: React.PointerEvent) => void;
}

/** Hover targets: one wedge per hour across the whole dial. */
function HourTargets({ hovered, onHover }: Omit<DialProps, "hours">) {
	return (
		<g>
			{Array.from({ length: 24 }, (_, h) => (
				<path
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed 24 hours
					key={h}
					d={hourWedge(C, 12, DIAL + 14, h + 0.5)}
					fill={chartColors.grid}
					fillOpacity={hovered === h ? 0.45 : 0}
					onPointerEnter={(e) => onHover(h, e)}
					onPointerMove={(e) => onHover(h, e)}
					onPointerLeave={() => onHover(null)}
				/>
			))}
		</g>
	);
}

const VOLUME_ZERO = 36;

function VolumeDial({ hours, hovered, onHover }: DialProps) {
	const max = Math.max(1, ...hours.map((h) => h.answeredCount));
	const radius = (count: number) =>
		VOLUME_ZERO + (count / max) * (DIAL - VOLUME_ZERO);
	const points = hours.map((h) =>
		dialPoint(C, radius(h.answeredCount), h.hour + 0.5),
	);
	const half = Math.round(max / 2);
	return (
		<svg
			viewBox={`0 0 ${SIZE} ${SIZE}`}
			className="w-full max-w-[280px] mx-auto block touch-none"
			role="img"
			aria-label={`${S.CLOCK_VOLUME}: ${S.CLOCK_VOLUME_HINT}`}
		>
			<DialFace highlight={hovered} />
			<Ring r={VOLUME_ZERO} />
			<Ring r={radius(half)} />
			<Ring r={DIAL} />
			<RingLabel r={radius(half)}>{String(half)}</RingLabel>
			<RingLabel r={DIAL}>{String(max)}</RingLabel>
			<HourTargets hovered={hovered} onHover={onHover} />
			<path
				d={smoothPath(points, true)}
				fill="none"
				stroke={chartColors.line}
				strokeWidth={2}
				strokeLinejoin="round"
				pointerEvents="none"
			/>
			{hovered !== null && (
				<circle
					cx={points[hovered].x}
					cy={points[hovered].y}
					r={4.5}
					fill={chartColors.line}
					stroke="currentColor"
					strokeWidth={2}
					className="text-surface"
					pointerEvents="none"
				/>
			)}
		</svg>
	);
}

const ACCURACY_MID = 70;
const ACCURACY_BAND = 34;

function isShown(h: Hour) {
	return h.accuracy !== null && h.confidenceLevel !== "LOW";
}

/** Accuracy per hour against the average; also drawn, with made-up data, on the About page. */
export function AccuracyDial({
	hours,
	average,
	hovered,
	onHover,
}: DialProps & { average: number }) {
	const shown = hours.filter(isShown);
	const largest = Math.max(
		0.05,
		...shown.map((h) => Math.abs((h.accuracy as number) - average)),
	);
	// Whole 5-point steps, so the ring labels stay round numbers.
	const span = Math.min(1, Math.ceil(largest * 20) / 20);
	const radius = (acc: number) =>
		ACCURACY_MID +
		(Math.max(-span, Math.min(span, acc - average)) / span) * ACCURACY_BAND;
	const pointOf = (h: Hour) =>
		dialPoint(C, radius(h.accuracy as number), h.hour + 0.5);
	const runs = hourRuns((hour) => isShown(hours[hour]));
	return (
		<svg
			viewBox={`0 0 ${SIZE} ${SIZE}`}
			className="w-full max-w-[280px] mx-auto block touch-none"
			role="img"
			aria-label={`${S.CLOCK_ACCURACY}: ${S.CLOCK_ACCURACY_HINT}`}
		>
			<DialFace highlight={hovered} />
			<Ring r={ACCURACY_MID - ACCURACY_BAND} />
			<Ring r={ACCURACY_MID + ACCURACY_BAND} />
			<Ring r={ACCURACY_MID} strong />
			<RingLabel r={ACCURACY_MID + ACCURACY_BAND}>
				{formatPoints(span)}
			</RingLabel>
			<RingLabel r={ACCURACY_MID - ACCURACY_BAND}>
				{formatPoints(-span)}
			</RingLabel>
			<text
				x={C}
				y={C - 4}
				textAnchor="middle"
				className="fill-text-muted"
				fontSize={10}
			>
				{S.CLOCK_AVERAGE("").trim()}
			</text>
			<text
				x={C}
				y={C + 11}
				textAnchor="middle"
				className="fill-text-primary"
				fontSize={14}
				fontWeight={600}
			>
				{formatPercent(average)}
			</text>
			<HourTargets hovered={hovered} onHover={onHover} />
			{runs.map((run) => (
				<path
					key={run[0]}
					d={smoothPath(
						run.map((h) => pointOf(hours[h])),
						run.length === 24,
					)}
					fill="none"
					stroke={chartColors.line}
					strokeWidth={2}
					strokeLinejoin="round"
					pointerEvents="none"
				/>
			))}
			{shown.map((h) => {
				const p = pointOf(h);
				const out = h.standsOut !== "NONE";
				const active = hovered === h.hour;
				return (
					<circle
						key={h.hour}
						cx={p.x}
						cy={p.y}
						r={out || active ? 5 : 2.5}
						fill={
							h.standsOut === "ABOVE"
								? chartColors.above2
								: h.standsOut === "BELOW"
									? chartColors.below2
									: chartColors.line
						}
						stroke={out || active ? "currentColor" : "none"}
						className="text-surface"
						strokeWidth={2}
						pointerEvents="none"
					/>
				);
			})}
		</svg>
	);
}

function HourTooltip({ hour, average }: { hour: Hour; average: number }) {
	return (
		<div className="space-y-0.5">
			<p className="font-semibold">
				{formatHour(hour.hour)}–{formatHour(hour.hour + 1)}
			</p>
			<p>{S.ANSWERS(hour.answeredCount)}</p>
			{hour.accuracy !== null && (
				<p>
					{S.FIRST_TRIES(hour.firstTryCount)}
					{" · "}
					{S.TOOLTIP_RIGHT(
						formatPercent(hour.accuracy),
						formatPoints(hour.accuracy - average),
					)}
					{hour.confidenceLevel === "LOW" && ` · ${S.TOOLTIP_THIN}`}
				</p>
			)}
		</div>
	);
}

/** Hours as "09:00", "09:00 and 10:00", … */
function listHours(hours: Hour[]): string {
	return joinList(hours.map((h) => formatHour(h.hour)));
}

export interface TimeOfDayClockProps {
	/** Null for all courses. */
	courseSlug: string | null;
	/** Defaults to the browser's. */
	timeZone?: string;
}

export function TimeOfDayClock({
	courseSlug,
	timeZone = getBrowserTimeZone(),
}: TimeOfDayClockProps) {
	const { data: rhythm, error } = useStudyRhythm({ courseSlug, timeZone });
	const [hovered, setHovered] = useState<number | null>(null);
	const { containerRef, show, hide, element } = useChartTooltip();
	const average = rhythm?.accuracy ?? null;

	let body: React.ReactNode;
	let prompt: React.ReactNode;
	let table: React.ReactNode;
	if (error) body = <InsightMessage>{S.ERROR}</InsightMessage>;
	else if (!rhythm || rhythm.answeredCount === 0 || average === null)
		body = <InsightMessage>{S.CLOCK_EMPTY}</InsightMessage>;
	else {
		const hours = rhythm.hours;
		const onHover = (hour: number | null, event?: React.PointerEvent) => {
			setHovered(hour);
			if (hour === null || !event) hide();
			else show(event, <HourTooltip hour={hours[hour]} average={average} />);
		};
		const busiest = busiestWindow(hours.map((h) => h.answeredCount));
		const above = hours.filter((h) => h.standsOut === "ABOVE");
		const below = hours.filter((h) => h.standsOut === "BELOW");
		const standsOut = above.length + below.length > 0;
		body = (
			<div className="space-y-4">
				<div ref={containerRef} className="relative grid sm:grid-cols-2 gap-6">
					<figure className="space-y-2">
						<figcaption className="text-center">
							<span className="block text-sm font-semibold text-text-primary">
								{S.CLOCK_VOLUME}
							</span>
							<span className="block text-xs text-text-muted">
								{S.CLOCK_VOLUME_HINT}
							</span>
						</figcaption>
						<VolumeDial hours={hours} hovered={hovered} onHover={onHover} />
					</figure>
					<figure className="space-y-2">
						<figcaption className="text-center">
							<span className="block text-sm font-semibold text-text-primary">
								{S.CLOCK_ACCURACY}
							</span>
							<span className="block text-xs text-text-muted">
								{S.CLOCK_ACCURACY_HINT} {S.CLOCK_THIN(CONFIDENCE_LOW_MAX + 1)}
							</span>
						</figcaption>
						<AccuracyDial
							hours={hours}
							average={average}
							hovered={hovered}
							onHover={onHover}
						/>
					</figure>
					{element}
				</div>
				<div className="text-sm text-text-secondary space-y-1">
					<p>
						{S.CLOCK_BUSIEST(
							formatHour(busiest.start),
							formatHour(busiest.start + 3),
							formatPercent(busiest.total / rhythm.answeredCount),
						)}
					</p>
					{above.length > 0 && <p>{S.CLOCK_ABOVE(listHours(above))}</p>}
					{below.length > 0 && <p>{S.CLOCK_BELOW(listHours(below))}</p>}
					<p>
						{standsOut
							? S.CLOCK_STANDS_OUT_NOTE
							: S.CLOCK_NONE(formatPercent(average))}
					</p>
				</div>
			</div>
		);
		prompt = standsOut ? S.CLOCK_PROMPT_STANDOUT : S.CLOCK_PROMPT_NONE;
		table = (
			<BucketTable
				heading={S.CLOCK_TABLE_HOUR}
				rows={hours}
				label={(h) => formatHour(h.hour)}
			/>
		);
	}

	return (
		<InsightCard
			ariaLabel={DASHBOARD_STRINGS.ARIA.CLOCK_SECTION}
			id={SECTION_IDS.CLOCK}
			title={S.CLOCK_TITLE}
			table={table}
			prompt={prompt}
		>
			{body}
		</InsightCard>
	);
}
