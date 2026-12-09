// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type ReactNode, useEffect, useState } from "react";
import { chartColors } from "../../../ui/theme/chartColors";
import { type CalendarCell, layoutCalendar } from "./chartUtils";
import { useChartTooltip } from "./InsightCard";

export interface CellLook {
	fill: string;
	stroke?: string;
	/** Share of the full cell, 0 to 1: smaller squares for thinner evidence. */
	scale?: number;
	/** A round mark in the middle of the cell, e.g. for "too little evidence". */
	dot?: string;
	tooltip: ReactNode;
}

const CELL = 14;
// Narrowest the grid may get (as a share of its natural size) before it
// scrolls sideways, so cells stay big enough to hover on a phone.
const MIN_SCALE = 0.6;
// Widest, so a short range does not turn into a few giant squares.
const MAX_SCALE = 2.5;
const GAP = 3;
const LEFT = 30;
const TOP = 16;
const TOP_V = 16;
const LEFT_V = 34;
const NARROW_QUERY = "(max-width: 639px)";
const WEEKDAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const ROW_LABELS: [number, string][] = [
	[0, "Mon"],
	[2, "Wed"],
	[4, "Fri"],
	[6, "Sun"],
];

/** True on phone-width screens; false where matchMedia is unavailable. */
function useIsNarrow(): boolean {
	const [narrow, setNarrow] = useState(
		() =>
			typeof window !== "undefined" &&
			typeof window.matchMedia === "function" &&
			window.matchMedia(NARROW_QUERY).matches,
	);
	useEffect(() => {
		if (typeof window.matchMedia !== "function") return;
		const query = window.matchMedia(NARROW_QUERY);
		const update = () => setNarrow(query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);
	return narrow;
}

/**
 * Days from `start` to `end` as Monday-first week columns; each cell's look
 * comes from `getLook`. On narrow screens the weeks run down the page
 * instead, so nothing scrolls sideways.
 */
export function CalendarGrid({
	start,
	end,
	label,
	getLook,
}: {
	start: string;
	end: string;
	/** Accessible summary of what the grid shows. */
	label: string;
	getLook: (cell: CalendarCell) => CellLook;
}) {
	const layout = layoutCalendar(start, end);
	const vertical = useIsNarrow();
	const { containerRef, show, hide, element } = useChartTooltip();
	const step = CELL + GAP;
	const width = vertical ? LEFT_V + 7 * step : LEFT + layout.columns * step;
	const height = vertical ? TOP_V + layout.columns * step : TOP + 7 * step;
	// Top-left corner of a cell's slot.
	const slotX = (cell: CalendarCell) =>
		vertical ? LEFT_V + cell.row * step : LEFT + cell.column * step;
	const slotY = (cell: CalendarCell) =>
		vertical ? TOP_V + cell.column * step : TOP + cell.row * step;
	return (
		<div ref={containerRef} className="relative">
			<div className={vertical ? undefined : "overflow-x-auto"}>
				{/* Fills the card's width; wide, below MIN_SCALE it scrolls instead. */}
				<svg
					viewBox={`0 0 ${width} ${height}`}
					width="100%"
					style={
						vertical
							? { maxWidth: width * 1.6 }
							: { minWidth: width * MIN_SCALE, maxWidth: width * MAX_SCALE }
					}
					className="block h-auto"
					role="img"
					aria-label={label}
				>
					{layout.months.map((m) => (
						<text
							key={`${m.column}-${m.label}`}
							x={vertical ? 0 : LEFT + m.column * step}
							y={vertical ? TOP_V + m.column * step + CELL / 2 : 10}
							dominantBaseline={vertical ? "central" : undefined}
							fontSize={10}
							className="fill-text-muted"
						>
							{m.label}
						</text>
					))}
					{vertical
						? WEEKDAY_LETTERS.map((letter, row) => (
								<text
									// biome-ignore lint/suspicious/noArrayIndexKey: fixed list of seven weekdays
									key={row}
									x={LEFT_V + row * step + CELL / 2}
									y={10}
									textAnchor="middle"
									fontSize={10}
									className="fill-text-muted"
								>
									{letter}
								</text>
							))
						: ROW_LABELS.map(([row, text]) => (
								<text
									key={text}
									x={0}
									y={TOP + row * step + CELL / 2}
									dominantBaseline="central"
									fontSize={10}
									className="fill-text-muted"
								>
									{text}
								</text>
							))}
					{layout.cells.map((cell) => {
						const look = getLook(cell);
						const scale = look.scale ?? 1;
						const size = CELL * scale;
						const x = slotX(cell) + (CELL - size) / 2;
						const y = slotY(cell) + (CELL - size) / 2;
						return (
							<g key={cell.date}>
								<rect
									x={x + (look.stroke ? 0.75 : 0)}
									y={y + (look.stroke ? 0.75 : 0)}
									width={size - (look.stroke ? 1.5 : 0)}
									height={size - (look.stroke ? 1.5 : 0)}
									rx={scale < 1 ? 1.5 : 3}
									fill={look.fill}
									stroke={look.stroke}
									strokeWidth={look.stroke ? 1.5 : 0}
									pointerEvents="none"
								/>
								{look.dot && (
									<circle
										cx={slotX(cell) + CELL / 2}
										cy={slotY(cell) + CELL / 2}
										r={2.5}
										fill={look.dot}
										pointerEvents="none"
									/>
								)}
								{/* Hit target: the whole cell, even when the mark is small. */}
								<rect
									x={slotX(cell) - GAP / 2}
									y={slotY(cell) - GAP / 2}
									width={step}
									height={step}
									fill="transparent"
									onPointerEnter={(e) => show(e, look.tooltip)}
									onPointerMove={(e) => show(e, look.tooltip)}
									onPointerLeave={hide}
								/>
							</g>
						);
					})}
				</svg>
			</div>
			{element}
		</div>
	);
}

export const emptyLook = (tooltip: ReactNode): CellLook => ({
	fill: chartColors.empty,
	tooltip,
});
