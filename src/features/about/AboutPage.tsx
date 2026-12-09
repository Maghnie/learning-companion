// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useLayoutEffect, useRef, useState } from "react";
import { ExternalLinkIcon } from "../../ui/icons/Icons";
import { SketchArt } from "../../ui/SketchArt";
import { dialPoint } from "../dashboard/insights/chartUtils";
import {
	SectionHeading,
	useScrollToHash,
} from "../dashboard/insights/SectionHeading";
import { AccuracyDial, C, SIZE } from "../dashboard/insights/TimeOfDayClock";
import { ABOUT_STRINGS } from "./about-strings";
import { EXAMPLE_AVERAGE, EXAMPLE_HOURS } from "./exampleRhythm";

const S = ABOUT_STRINGS;

/** The anchor ids of the About page's sections, used in links like /about#example. */
export const ABOUT_SECTION_IDS = {
	LEARNING: "learning-design",
	USE: "how-to-use",
	EXAMPLE: "example",
	PRINCIPLES: "principles",
	DATA: "what-data-can-tell",
	DEBATE: "debate",
	REFERENCES: "references",
	VISUAL: "visual-design",
	BALLOON: "balloon",
	LEXEND: "lexend",
	ICONS: "icons",
	DRAWINGS: "drawings",
} as const;

const GROUP_HEADING =
	"sketch-title text-2xl sm:text-3xl font-extrabold text-text-primary tracking-tight";
const SECTION_HEADING = "text-xl font-bold text-text-primary";

/** A hand-drawn-looking arrow, pointing right before rotation. */
function Arrow({
	rotate = 0,
	className = "",
}: {
	rotate?: number;
	className?: string;
}) {
	return (
		<svg
			viewBox="0 0 40 24"
			className={`w-10 h-6 text-primary ${className}`}
			style={{ transform: `rotate(${rotate}deg)` }}
			aria-hidden="true"
		>
			<path
				d="M3 13 C 13 9, 25 15, 35 12 M28 6 L36 12 L29 18"
				fill="none"
				stroke="currentColor"
				strokeWidth={2.25}
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
		</svg>
	);
}

/** Two arcs chasing each other: the loop starts over. */
function RepeatMark() {
	return (
		<div className="flex flex-col items-center gap-1 text-primary">
			<svg viewBox="0 0 48 48" className="w-12 h-12" aria-hidden="true">
				<g
					fill="none"
					stroke="currentColor"
					strokeWidth={2.25}
					strokeLinecap="round"
					strokeLinejoin="round"
				>
					<path d="M38 20 A15 15 0 0 0 11 15" />
					<path d="M11 8 L11 15 L18 15" />
					<path d="M10 28 A15 15 0 0 0 37 33" />
					<path d="M37 40 L37 33 L30 33" />
				</g>
			</svg>
			<span className="text-xs font-semibold uppercase tracking-wide">
				{S.LOOP_REPEAT}
			</span>
		</div>
	);
}

const STEP_CARD =
	"bg-surface-card border border-surface-border rounded-card shadow-card p-5 space-y-2";
// Clockwise around the loop on wider screens: 1 top left, 2 top right,
// 3 bottom right, 4 bottom left, and back up to 1.
const STEP_PLACE = [
	"sm:col-start-1 sm:row-start-1",
	"sm:col-start-3 sm:row-start-1",
	"sm:col-start-3 sm:row-start-3",
	"sm:col-start-1 sm:row-start-3",
];
const LOOP_ARROWS = [
	{ place: "sm:col-start-2 sm:row-start-1", rotate: 0 },
	{ place: "sm:col-start-3 sm:row-start-2", rotate: 90 },
	{ place: "sm:col-start-2 sm:row-start-3", rotate: 180 },
	{ place: "sm:col-start-1 sm:row-start-2", rotate: -90 },
];

/** The four steps as a loop: a 3x3 grid on wider screens, a column on phones. */
function UseLoop() {
	return (
		<figure aria-label={S.LOOP_FIGURE_LABEL} className="max-w-4xl">
			<ol className="grid gap-2 sm:grid-cols-[1fr_auto_1fr] sm:grid-rows-[auto_auto_auto] sm:gap-x-3 sm:gap-y-2 items-center">
				{S.USE_STEPS.flatMap((step, i) => [
					<li
						key={step.title}
						className={`${STEP_CARD} ${STEP_PLACE[i]} h-full`}
					>
						<h4 className="text-base font-bold text-text-primary">
							<span className="text-primary me-2">{i + 1}.</span>
							{step.title}
						</h4>
						<p className="text-sm text-text-secondary leading-relaxed">
							{step.body}
						</p>
					</li>,
					// On phones the steps stack, with an arrow down to the next.
					i < S.USE_STEPS.length - 1 && (
						<li
							key={`${step.title}-next`}
							aria-hidden="true"
							className="flex justify-center sm:hidden"
						>
							<Arrow rotate={90} />
						</li>
					),
				])}
				{LOOP_ARROWS.map((a) => (
					<li
						key={a.place}
						aria-hidden="true"
						className={`hidden sm:flex justify-center ${a.place}`}
					>
						<Arrow rotate={a.rotate} />
					</li>
				))}
				<li
					aria-hidden="true"
					className="hidden sm:flex justify-center sm:col-start-2 sm:row-start-2"
				>
					<RepeatMark />
				</li>
				{/* On phones the steps stack; one mark says the last leads back to the first. */}
				<li aria-hidden="true" className="flex justify-center pt-2 sm:hidden">
					<RepeatMark />
				</li>
			</ol>
		</figure>
	);
}

type NoteAt = (typeof S.EXAMPLE_NOTES)[number]["at"];

/** The part of the dial each note points at, in the dial's own units. */
const NOTE_TARGETS: Record<NoteAt, { x: number; y: number }> = {
	morning: dialPoint(C, 112, 9),
	evening: dialPoint(C, 62, 20.5),
	night: dialPoint(C, 85, 2.5),
	average: { x: C - 21, y: C + 10 },
};

// Notes sit near the part of the dial they describe. On wider screens:
// evening and average to its left, night and morning to its right. On
// phones: evening and night above it, average and morning below.
const NOTE_PLACE: Record<NoteAt, string> = {
	evening: "col-start-1 row-start-1 md:row-start-1 md:text-right",
	night: "col-start-2 row-start-1 md:col-start-3 md:row-start-1",
	average: "col-start-1 row-start-3 md:row-start-2 md:text-right",
	morning: "col-start-2 row-start-3 md:col-start-3 md:row-start-2",
};

interface Leader {
	at: NoteAt;
	path: string;
	head: string;
}

/**
 * A slightly bowed line from a note's edge to its target, with an open
 * arrowhead, like a pen stroke. Coordinates are relative to the figure.
 */
function leaderLine(
	note: DOMRect,
	dial: DOMRect,
	target: { x: number; y: number },
	bow: number,
): Omit<Leader, "at"> {
	const gap = 6;
	const mid = (a: number, b: number) => a + (b - a) / 2;
	let sx: number;
	let sy: number;
	if (note.right <= dial.left + 1) {
		sx = note.right + gap;
		sy = mid(note.top, note.bottom);
	} else if (note.left >= dial.right - 1) {
		sx = note.left - gap;
		sy = mid(note.top, note.bottom);
	} else if (note.bottom <= dial.top + 1) {
		sx = mid(note.left, note.right);
		sy = note.bottom + gap;
	} else {
		sx = mid(note.left, note.right);
		sy = note.top - gap;
	}
	const ex = dial.left + (target.x / SIZE) * dial.width;
	const ey = dial.top + (target.y / SIZE) * dial.height;
	const len = Math.hypot(ex - sx, ey - sy) || 1;
	// Bow the line sideways by a share of its length.
	const cx = mid(sx, ex) + (-(ey - sy) / len) * bow * len;
	const cy = mid(sy, ey) + ((ex - sx) / len) * bow * len;
	const angle = Math.atan2(ey - cy, ex - cx);
	const wing = (turn: number) =>
		`${(ex - 8 * Math.cos(angle + turn)).toFixed(1)},${(ey - 8 * Math.sin(angle + turn)).toFixed(1)}`;
	const f = (n: number) => n.toFixed(1);
	// Filled as an outline whose width swells mid-way and thins at the
	// start, the way a pen stroke does, rather than drawn at one width.
	const steps = 40;
	const left: string[] = [];
	const right: string[] = [];
	for (let k = 0; k <= steps; k++) {
		const t = k / steps;
		const u = 1 - t;
		const x = u * u * sx + 2 * u * t * cx + t * t * ex;
		const y = u * u * sy + 2 * u * t * cy + t * t * ey;
		const dx = 2 * u * (cx - sx) + 2 * t * (ex - cx);
		const dy = 2 * u * (cy - sy) + 2 * t * (ey - cy);
		const dl = Math.hypot(dx, dy) || 1;
		const half = 0.3 + 1.6 * t * u + 0.45 * t;
		left.push(`${f(x - (dy / dl) * half)},${f(y + (dx / dl) * half)}`);
		right.push(`${f(x + (dy / dl) * half)},${f(y - (dx / dl) * half)}`);
	}
	return {
		path: `M${left.join(" L")} L${right.reverse().join(" L")} Z`,
		head: `M${wing(0.5)} L${f(ex)},${f(ey)} L${wing(-0.5)}`,
	};
}

/** The accuracy dial with made-up data, annotated like a page in a notebook. */
function AnnotatedExample() {
	const figureRef = useRef<HTMLElement>(null);
	const dialRef = useRef<HTMLDivElement>(null);
	const noteRefs = useRef<Partial<Record<NoteAt, HTMLSpanElement | null>>>({});
	const [leaders, setLeaders] = useState<Leader[]>([]);

	// The lines join elements in different grid cells, so they are measured
	// after layout, and again whenever the figure changes size.
	useLayoutEffect(() => {
		const figure = figureRef.current;
		const dial = dialRef.current;
		if (!figure || !dial) return;
		const measure = () => {
			const origin = figure.getBoundingClientRect();
			const rel = (r: DOMRect) =>
				new DOMRect(
					r.left - origin.left,
					r.top - origin.top,
					r.width,
					r.height,
				);
			const d = rel(dial.getBoundingClientRect());
			if (d.width === 0) return;
			setLeaders(
				S.EXAMPLE_NOTES.flatMap((note, i) => {
					const el = noteRefs.current[note.at];
					if (!el) return [];
					const line = leaderLine(
						rel(el.getBoundingClientRect()),
						d,
						NOTE_TARGETS[note.at],
						i % 2 === 0 ? 0.14 : -0.14,
					);
					return [{ at: note.at, ...line }];
				}),
			);
		};
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(figure);
		return () => observer.disconnect();
	}, []);

	const noop = () => {};
	return (
		<figure
			ref={figureRef}
			aria-label={S.EXAMPLE_FIGURE_LABEL}
			className="relative grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-[1fr_280px_1fr] md:gap-x-12 md:gap-y-10 items-center"
		>
			<div
				ref={dialRef}
				className="w-full max-w-[280px] mx-auto col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1 md:row-span-2"
			>
				<AccuracyDial
					hours={EXAMPLE_HOURS}
					average={EXAMPLE_AVERAGE}
					hovered={null}
					onHover={noop}
				/>
			</div>
			<ul className="contents">
				{S.EXAMPLE_NOTES.map((note) => (
					<li
						key={note.at}
						className={`text-sm text-text-secondary leading-relaxed ${NOTE_PLACE[note.at]}`}
					>
						<span
							ref={(el) => {
								noteRefs.current[note.at] = el;
							}}
							className="inline-block"
						>
							{note.text}
						</span>
					</li>
				))}
			</ul>
			<svg
				aria-hidden="true"
				className="absolute inset-0 w-full h-full overflow-visible pointer-events-none text-accent"
			>
				{leaders.map((l) => (
					<g key={l.at} data-leader={l.at}>
						<path d={l.path} fill="currentColor" />
						<path
							d={l.head}
							fill="none"
							stroke="currentColor"
							strokeWidth={1.6}
							strokeLinecap="round"
							strokeLinejoin="round"
						/>
					</g>
				))}
			</svg>
		</figure>
	);
}

/** Text with ==marked== parts highlighted, as with a marker pen. */
function Marked({ text }: { text: string }) {
	return (
		<>
			{text.split("==").map((part, i) =>
				i % 2 === 1 ? (
					// biome-ignore lint/suspicious/noArrayIndexKey: fixed text
					<mark key={i} className="marker">
						{part}
					</mark>
				) : (
					part
				),
			)}
		</>
	);
}

/** How to use the tool, the ideas behind it, what the data can say, the debate, sources, and the visual design. */
export function AboutPage() {
	useScrollToHash(true);
	const ids = ABOUT_SECTION_IDS;
	return (
		<div className="space-y-12 max-w-5xl mx-auto" data-testid="about-page">
			<header className="space-y-3 max-w-2xl">
				<h1 className="sketch-title text-3xl sm:text-4xl font-extrabold text-text-primary tracking-tight">
					{S.PAGE_TITLE}
				</h1>
				<p className="text-base sm:text-lg text-text-secondary leading-relaxed">
					{S.PAGE_SUBTITLE}
				</p>
			</header>

			<section aria-labelledby={ids.LEARNING} className="space-y-12">
				{/* A drawing beside each group's heading: the tree for learning, the balloon for the look. */}
				<div className="flex items-end justify-between gap-6">
					<div className="space-y-2 max-w-3xl">
						<SectionHeading id={ids.LEARNING} className={GROUP_HEADING}>
							{S.LEARNING_GROUP_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary">
							{S.LEARNING_GROUP_INTRO}
						</p>
					</div>
					<SketchArt
						name="tree"
						className="hidden sm:block shrink-0"
						imgClassName="w-28 h-auto"
					/>
				</div>

				<section aria-labelledby={ids.USE} className="space-y-4">
					<div className="space-y-1 max-w-3xl">
						<SectionHeading id={ids.USE} as="h3" className={SECTION_HEADING}>
							{S.USE_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary">{S.USE_INTRO}</p>
					</div>
					<UseLoop />
				</section>

				<section
					aria-labelledby={ids.EXAMPLE}
					className="border border-dashed border-surface-border rounded-card p-6 space-y-5"
				>
					<div className="space-y-1 max-w-3xl">
						<SectionHeading
							id={ids.EXAMPLE}
							as="h3"
							className={SECTION_HEADING}
						>
							{S.EXAMPLE_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary leading-relaxed">
							{S.EXAMPLE_INTRO}
						</p>
					</div>
					<AnnotatedExample />
					<div className="space-y-2 max-w-3xl">
						{S.EXAMPLE_AFTER.map((p) => (
							<p
								key={p}
								className="text-sm text-text-secondary leading-relaxed"
							>
								{p}
							</p>
						))}
					</div>
				</section>

				<section aria-labelledby={ids.PRINCIPLES} className="space-y-4">
					<SectionHeading
						id={ids.PRINCIPLES}
						as="h3"
						className={SECTION_HEADING}
					>
						{S.PRINCIPLES_TITLE}
					</SectionHeading>
					<ol className="grid gap-x-10 gap-y-6 md:grid-cols-2">
						{S.PRINCIPLES.map((p, i) => (
							<li key={p.title} className="space-y-1">
								<h4 className="text-base font-bold text-text-primary">
									<span className="text-primary me-2">{i + 1}.</span>
									{p.title}
								</h4>
								<p className="text-sm text-text-secondary leading-relaxed">
									<Marked text={p.body} />
								</p>
							</li>
						))}
					</ol>
				</section>

				<section aria-labelledby={ids.DATA} className="space-y-4">
					<div className="space-y-1 max-w-3xl">
						<SectionHeading id={ids.DATA} as="h3" className={SECTION_HEADING}>
							{S.DATA_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary">{S.DATA_INTRO}</p>
					</div>
					<ul className="grid gap-x-10 gap-y-6 md:grid-cols-2">
						{S.DATA_POINTS.map((d) => (
							<li key={d.title} className="space-y-1">
								<h4 className="text-base font-bold text-text-primary">
									{d.title}
								</h4>
								<p className="text-sm text-text-secondary leading-relaxed">
									{d.body}
								</p>
							</li>
						))}
					</ul>
				</section>

				<section aria-labelledby={ids.DEBATE} className="space-y-4">
					<div className="space-y-1 max-w-3xl">
						<SectionHeading id={ids.DEBATE} as="h3" className={SECTION_HEADING}>
							{S.DEBATE_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary">{S.DEBATE_INTRO}</p>
					</div>
					<ul className="grid gap-x-10 gap-y-8 md:grid-cols-3">
						{S.DEBATE.map((d) => (
							<li key={d.criticism} className="space-y-2">
								<h4 className="text-base font-bold text-text-primary">
									{d.criticism}
								</h4>
								<p className="text-sm text-text-secondary leading-relaxed">
									{d.detail}
								</p>
								<p className="text-sm text-text-primary leading-relaxed border-t border-dashed border-surface-border pt-2">
									<span className="font-semibold text-primary">
										{S.DEBATE_RESPONSE_LABEL}:{" "}
									</span>
									{d.response}
								</p>
							</li>
						))}
					</ul>
				</section>

				<section aria-labelledby={ids.REFERENCES} className="space-y-3">
					<SectionHeading
						id={ids.REFERENCES}
						as="h3"
						className={SECTION_HEADING}
					>
						{S.REFERENCES_TITLE}
					</SectionHeading>
					<ul className="space-y-2 text-sm text-text-secondary leading-relaxed">
						{S.REFERENCES.map((r) => (
							<li key={r.text} className="ps-6 -indent-6">
								{r.text}
								{"doi" in r && (
									<>
										{" "}
										<a
											href={r.doi}
											target="_blank"
											rel="noopener noreferrer"
											className="inline-flex items-center gap-1 indent-0 font-medium text-primary underline underline-offset-2 hover:text-primary-hover rounded-sm break-all"
										>
											{r.doi}
											<ExternalLinkIcon />
										</a>
									</>
								)}
							</li>
						))}
					</ul>
				</section>
			</section>

			<section
				aria-labelledby={ids.VISUAL}
				className="space-y-8 border-t border-dashed border-surface-border pt-10"
			>
				<div className="flex items-end justify-between gap-6">
					<div className="space-y-2 max-w-3xl">
						<SectionHeading id={ids.VISUAL} className={GROUP_HEADING}>
							{S.VISUAL_GROUP_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary">
							{S.VISUAL_GROUP_INTRO}
						</p>
					</div>
					<SketchArt
						name="balloon"
						className="hidden sm:block shrink-0"
						imgClassName="w-20 h-auto"
					/>
				</div>
				<div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
					<section aria-labelledby={ids.BALLOON} className="space-y-1">
						<SectionHeading
							id={ids.BALLOON}
							as="h3"
							className="text-base font-bold text-text-primary"
						>
							{S.BALLOON_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary leading-relaxed">
							{S.BALLOON_BODY}
						</p>
					</section>
					<section aria-labelledby={ids.LEXEND} className="space-y-1">
						<SectionHeading
							id={ids.LEXEND}
							as="h3"
							className="text-base font-bold text-text-primary"
						>
							{S.FONT_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary leading-relaxed">
							{S.FONT_BODY_BEFORE}
							<a
								href={S.FONT_LINK_URL}
								target="_blank"
								rel="noopener noreferrer"
								className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover rounded-sm"
							>
								{S.FONT_LINK_LABEL}
							</a>
						</p>
					</section>
					<section aria-labelledby={ids.ICONS} className="space-y-1">
						<SectionHeading
							id={ids.ICONS}
							as="h3"
							className="text-base font-bold text-text-primary"
						>
							{S.ICONS_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary leading-relaxed">
							{S.ICONS_BODY_BEFORE}
							<a
								href={S.ICONS_LINK_URL}
								target="_blank"
								rel="noopener noreferrer"
								className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover rounded-sm"
							>
								{S.ICONS_LINK_LABEL}
							</a>
							{S.ICONS_BODY_AFTER}
						</p>
					</section>
					<section aria-labelledby={ids.DRAWINGS} className="space-y-1">
						<SectionHeading
							id={ids.DRAWINGS}
							as="h3"
							className="text-base font-bold text-text-primary"
						>
							{S.DRAWINGS_TITLE}
						</SectionHeading>
						<p className="text-sm text-text-secondary leading-relaxed">
							{S.DRAWINGS_BODY_BEFORE}
							<a
								href={S.DRAWINGS_LINK_URL}
								target="_blank"
								rel="license noopener noreferrer"
								className="font-medium text-primary underline underline-offset-2 hover:text-primary-hover rounded-sm"
							>
								{S.DRAWINGS_LINK_LABEL}
							</a>
							{S.DRAWINGS_BODY_AFTER}
						</p>
					</section>
				</div>
			</section>

			<p className="text-xs text-text-muted">{S.DISCLAIMER}</p>
		</div>
	);
}
