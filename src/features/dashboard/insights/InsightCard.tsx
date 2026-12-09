// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type ReactNode, useCallback, useRef, useState } from "react";
import { DASHBOARD_STRINGS } from "../dashboard-strings";
import { SectionHeading } from "./SectionHeading";

export interface InsightCardProps {
	/** Accessible name of the section. */
	ariaLabel: string;
	/** Anchor id of the heading, so the section can be linked to. */
	id: string;
	/** A question the section helps the learner answer. */
	title: string;
	/** What the chart shows, and in which scope (course, time zone). */
	description?: ReactNode;
	children: ReactNode;
	/** The same data as a table; adds a "Show as table" toggle. */
	table?: ReactNode;
	/** A question to reflect on, shown at the bottom. */
	prompt?: ReactNode;
	/** Inputs that change what the chart shows, such as a date range. */
	controls?: ReactNode;
}

/** The frame every insight chart shares: question title, chart or table, reflection prompt. */
export function InsightCard({
	ariaLabel,
	id,
	title,
	description,
	children,
	table,
	prompt,
	controls,
}: InsightCardProps) {
	const [showTable, setShowTable] = useState(false);
	return (
		<section
			aria-label={ariaLabel}
			className="bg-surface-raised p-4 sm:p-6 rounded-card shadow-sm space-y-4"
		>
			<div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
				<div className="min-w-0">
					<SectionHeading id={id}>{title}</SectionHeading>
					{description && (
						<p className="text-sm text-text-secondary mt-1">{description}</p>
					)}
				</div>
				{table && (
					<button
						type="button"
						aria-pressed={showTable}
						onClick={() => setShowTable((v) => !v)}
						className="self-start shrink-0 px-3 py-1.5 text-xs font-medium rounded-button border border-surface-border text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary"
					>
						{showTable
							? DASHBOARD_STRINGS.INSIGHTS.SHOW_CHART
							: DASHBOARD_STRINGS.INSIGHTS.SHOW_TABLE}
					</button>
				)}
			</div>
			{controls}
			{showTable && table ? (
				<div className="overflow-x-auto">{table}</div>
			) : (
				children
			)}
			{prompt && <ReflectionPrompt>{prompt}</ReflectionPrompt>}
		</section>
	);
}

interface TooltipState {
	x: number;
	y: number;
	content: ReactNode;
}

/**
 * Hover tooltip for marks inside `containerRef` (which must be `relative`).
 *
 * @returns `show(event, content)` for onPointerEnter/Move, `hide` for
 * onPointerLeave, and the tooltip element to render inside the container.
 */
export function useChartTooltip() {
	const containerRef = useRef<HTMLDivElement>(null);
	const [tooltip, setTooltip] = useState<TooltipState | null>(null);
	const show = useCallback(
		(event: { clientX: number; clientY: number }, content: ReactNode) => {
			const rect = containerRef.current?.getBoundingClientRect();
			if (!rect) return;
			setTooltip({
				x: event.clientX - rect.left,
				y: event.clientY - rect.top,
				content,
			});
		},
		[],
	);
	const hide = useCallback(() => setTooltip(null), []);
	const width = containerRef.current?.clientWidth ?? 0;
	const element = tooltip && (
		<div
			role="tooltip"
			className="pointer-events-none absolute z-10 px-2.5 py-1.5 rounded-button bg-surface-card border border-surface-border shadow-card text-xs text-text-primary whitespace-nowrap"
			style={{
				left: tooltip.x,
				top: tooltip.y - 12,
				transform: `translate(${tooltip.x > width / 2 ? "-100%" : "0"}, -100%)`,
			}}
		>
			{tooltip.content}
		</div>
	);
	return { containerRef, show, hide, element };
}

/** A small legend swatch with its label. */
export function LegendItem({
	label,
	fill,
	stroke,
	size = 10,
	dot,
}: {
	label: string;
	fill: string;
	stroke?: string;
	size?: number;
	/** A small round mark in the middle of the square. */
	dot?: string;
}) {
	return (
		<span className="inline-flex items-center gap-1.5 text-xs text-text-secondary">
			<svg width={12} height={12} aria-hidden="true" className="shrink-0">
				<rect
					x={(12 - size) / 2 + 0.5}
					y={(12 - size) / 2 + 0.5}
					width={size - 1}
					height={size - 1}
					rx={2}
					fill={fill}
					stroke={stroke}
				/>
				{dot && <circle cx={6} cy={6} r={2.5} fill={dot} />}
			</svg>
			{label}
		</span>
	);
}

export function InsightMessage({ children }: { children: ReactNode }) {
	return (
		<p className="text-sm text-text-secondary bg-surface-muted rounded-button p-4">
			{children}
		</p>
	);
}

/**
 * A self-reflection question: a shaded block with a pink question mark.
 */
export function ReflectionPrompt({ children }: { children: ReactNode }) {
	return (
		<p className="flex items-start gap-2.5 text-sm text-text-primary bg-accent-light rounded-button px-3 py-2.5 italic">
			<span
				aria-hidden="true"
				className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold not-italic leading-none text-text-inverted"
			>
				?
			</span>
			<span>{children}</span>
		</p>
	);
}
