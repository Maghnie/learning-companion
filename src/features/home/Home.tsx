// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { Link } from "react-router-dom";
import { SketchIcon } from "../../ui/icons/SketchIcon";
import { SketchArt } from "../../ui/SketchArt";
import { HOME_STRINGS } from "./home-strings";

const FOCUS_RING = "focus-ring focus-visible:ring-offset-surface-muted";

/**
 * One step of the journey, as a sheet with a gore of the balloon drawing
 * along its edge, the way the balloon's bands each carry their own pattern.
 */
function StepCard({
	step,
	ribbon,
	icon,
	title,
	description,
	to,
	action,
}: {
	step: number;
	ribbon: string;
	icon: React.ReactNode;
	title: string;
	description: string;
	to: string;
	action: string;
}) {
	return (
		<li className="relative flex bg-surface-card border border-surface-border rounded-card shadow-card overflow-hidden group">
			<span
				aria-hidden="true"
				className={`sketch-ribbon-v ${ribbon} w-5 sm:w-6 shrink-0 border-e border-surface-border`}
			/>
			<div className="flex flex-col justify-between gap-6 xl:gap-5 p-6 xl:py-8 grow">
				<div className="space-y-3">
					{/* The label, and the title centred on the card: on one line
					    where the card is wide enough (one card to a row), the
					    empty third column as wide as the label's, so the title
					    sits in the true middle; the title under the label on
					    phones and in the three-up row. */}
					<div className="flex flex-col gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-4 md:flex md:items-stretch xl:grid xl:items-center">
						<div className="flex items-center gap-3">
							<span className="text-primary flex items-center">{icon}</span>
							<span className="text-sm font-semibold uppercase tracking-wider text-text-muted">
								{HOME_STRINGS.STEP_LABEL(step)}
							</span>
						</div>
						<h3 className="text-lg font-bold text-text-primary text-center">
							{title}
						</h3>
					</div>
					<p className="text-sm text-text-secondary leading-relaxed">
						{description}
					</p>
				</div>
				<Link
					to={to}
					className={`self-start xl:self-end shrink-0 text-sm font-semibold text-primary hover:text-primary-hover underline decoration-2 decoration-primary/30 underline-offset-4 hover:decoration-primary transition-colors rounded-sm ${FOCUS_RING}`}
				>
					{action}
				</Link>
			</div>
		</li>
	);
}

/** A speech bubble in the sketchbook style, its tail on the speaker's side. */
type BubbleSide = "start" | "center" | "end";

/**
 * Under the tagline the bubbles sit side by side, each tilted its own way
 * and set a little higher or lower, as if stuck on the page by hand. On
 * phones, where they would wrap one under another down the left edge, they
 * step across the page instead, each to the side its tail is on. On
 * wide screens they lie along the balloon's tether instead, as sketched:
 * each centred on the rope and turned to its slope there, at the places
 * scripts/make_rope.py prints (CSS px in the balloon's column), moved by
 * --tie with the rope (see Home).
 */
const BUBBLE_STYLES: { side: BubbleSide; tilt: string }[] = [
	{
		side: "start",
		tilt: "max-sm:self-start -rotate-3 xl:rotate-[-19deg] xl:top-[calc(561px+var(--tie))] xl:left-[176px]",
	},
	{
		side: "center",
		tilt: "max-sm:self-center rotate-2 sm:translate-y-3 xl:rotate-[19deg] xl:top-[calc(685px+var(--tie))] xl:left-[173px]",
	},
	{
		side: "end",
		tilt: "max-sm:self-end -rotate-2 sm:-translate-y-1 xl:rotate-[-17deg] xl:top-[calc(816px+var(--tie))] xl:left-[183px]",
	},
];

function Bubble({
	text,
	side,
	tilt,
}: {
	text: string;
	side: BubbleSide;
	tilt: string;
}) {
	const fromEnd = side === "end";
	return (
		<li
			className={`relative bg-surface-bubble border-2 border-surface-bubble-border rounded-card shadow-card px-3.5 py-2.5 text-base font-semibold text-text-primary whitespace-nowrap xl:absolute xl:-translate-x-1/2 xl:-translate-y-1/2 ${tilt}`}
		>
			{text}
			<span
				aria-hidden="true"
				className={`absolute -bottom-2 w-3.5 h-3.5 rotate-45 bg-surface-bubble border-b-2 border-surface-bubble-border ${
					fromEnd
						? "end-6 border-e-2"
						: side === "center"
							? "start-1/2 -ms-2 border-s-2 -scale-x-100"
							: "start-6 border-s-2 -scale-x-100"
				}`}
			/>
		</li>
	);
}

/**
 * The balloon is sized in viewport units (--balloon), so zooming the page
 * in does not make it bigger: about 192px on a 1440px-wide screen, smaller
 * still below xl, and never more than a quarter of the window's height
 * (24vh), so large screens do not get a giant balloon. make_rope.py lays the rope and the questions out for a
 * 320px balloon tied on at y = 389px (1.216 balloon widths down, inside its
 * load ring, 180px from the column's left edge). The smaller balloon sits
 * so its tie point is at the same x, and the rope and the questions move
 * up by --tie to meet it.
 */
export function Home() {
	return (
		<div className="flex flex-col gap-16 max-w-5xl mx-auto sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-x-8 xl:gap-x-12 xl:relative [--balloon:min(10vw,24vh)] xl:[--balloon:min(13.333vw,24vh)] [--tie:calc(var(--balloon)*1.216-389px)]">
			{/* Hero: what the app does and where to start. */}
			<section className="space-y-8 sm:col-start-1 sm:row-start-1">
				<p className="text-sm font-semibold uppercase tracking-wider text-accent">
					{HOME_STRINGS.HERO_EYEBROW_BEFORE}
					{HOME_STRINGS.HERO_EYEBROW_BRAND}
					<sup className="text-[1em] leading-none ms-0.5">™</sup>
					{HOME_STRINGS.HERO_EYEBROW_AFTER}
				</p>
				<h1 className="xl:mb-0 max-w-3xl text-4xl sm:text-5xl lg:text-6xl font-extrabold text-text-primary tracking-tight">
					{HOME_STRINGS.HERO_TAGLINE_BEFORE}
					<span className="sketch-underline">
						{HOME_STRINGS.HERO_TAGLINE_EMPHASIS}
					</span>
					{HOME_STRINGS.HERO_TAGLINE_AFTER}
				</h1>
				<ul className="relative z-10 flex max-sm:flex-col flex-wrap items-start gap-x-3 gap-y-5 pt-2 xl:absolute xl:top-0 xl:right-0 xl:w-80 xl:h-0 xl:p-0">
					{HOME_STRINGS.HERO_BUBBLES.map((text, i) => (
						<Bubble key={text} text={text} {...BUBBLE_STYLES[i % 3]} />
					))}
				</ul>
			</section>

			{/* The balloon, drawn beside the tagline. On wide screens
			    a rope twisted from two strands of its own rigging ties it down:
			    from under the envelope, in a wide S past the steps with the
			    questions on it, to behind the privacy panel, however far that
			    turns out to be. The rope's image is longer than any gap and
			    clipped, so it adds no height. Each image
			    drifts on its own, in step: a transform on the wrapper would
			    isolate the light balloon's multiply blend and show its paper. */}
			<div
				aria-hidden="true"
				className="relative hidden sm:flex flex-col sm:col-start-2 sm:row-start-1 xl:row-span-2 xl:w-80 xl:-mb-28 pointer-events-none xl:[--drift-rise:-5px] xl:[--drift-tilt:0.3deg]"
			>
				<SketchArt
					name="balloon"
					imgClassName="sketch-drift w-(--balloon) max-w-none h-auto xl:ms-[calc(180px-0.5625*var(--balloon))]"
				/>
				<SketchArt
					name="rope"
					className="hidden xl:block absolute top-[calc(373px+var(--tie))] -left-[22px] w-[373px] bottom-0 overflow-hidden"
					imgClassName="sketch-drift w-[373px] max-w-none h-auto"
				/>
			</div>

			{/* The journey: load your export, then read the dashboard. */}
			<section
				aria-labelledby="home-steps-title"
				className="space-y-6 sm:col-span-2 xl:col-span-1 xl:col-start-1 xl:-mt-6"
			>
				{/* Named for screen readers; the cards speak for themselves. */}
				<h2 id="home-steps-title" className="sr-only">
					{HOME_STRINGS.STEPS_TITLE}
				</h2>
				<ol
					className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-1 gap-6 xl:gap-9"
					data-testid="home-grid"
				>
					<StepCard
						step={1}
						ribbon="ribbon-ops"
						icon={<SketchIcon name="cloud" className="w-7 h-7" />}
						title={HOME_STRINGS.CARDS.EXPORT_TITLE}
						description={HOME_STRINGS.CARDS.EXPORT_DESC}
						to="/help#get-export"
						action={HOME_STRINGS.CARDS.EXPORT_ACTION}
					/>
					<StepCard
						step={2}
						ribbon="ribbon-shapes"
						icon={<SketchIcon name="folder" className="w-7 h-7" />}
						title={HOME_STRINGS.CARDS.LOAD_TITLE}
						description={HOME_STRINGS.CARDS.LOAD_DESC}
						to="/load"
						action={HOME_STRINGS.CARDS.LOAD_ACTION}
					/>
					<StepCard
						step={3}
						ribbon="ribbon-numbers"
						icon={<SketchIcon name="chart" className="w-7 h-7" />}
						title={HOME_STRINGS.CARDS.DASHBOARD_TITLE}
						description={HOME_STRINGS.CARDS.DASHBOARD_DESC}
						to="/dashboard"
						action={HOME_STRINGS.CARDS.DASHBOARD_ACTION}
					/>
				</ol>
			</section>

			{/* Privacy: the edge of the tree's canopy reaches in from the
			    panel's right side; its cuts sit behind the panel's border. */}
			<section
				aria-labelledby="home-privacy-title"
				className="sm:col-span-2 relative overflow-hidden bg-surface border border-surface-border rounded-card shadow-card p-6 sm:p-8 sm:pe-64 md:pe-80 sm:min-h-64"
			>
				<SketchArt
					name="branch"
					className="hidden sm:block absolute top-0 end-0 pointer-events-none"
					imgClassName="w-64 md:w-72 h-auto"
				/>
				<div className="relative space-y-4">
					<h2
						id="home-privacy-title"
						className="text-xl font-bold text-text-primary"
					>
						{HOME_STRINGS.PRIVACY.TITLE}
					</h2>
					<ul className="space-y-3 text-sm text-text-secondary">
						{HOME_STRINGS.PRIVACY.POINTS.map((point) => (
							<li key={point} className="flex items-start gap-3">
								<SketchArt
									name="sprig"
									className="block mt-1 shrink-0"
									imgClassName="w-10 h-auto opacity-90"
								/>
								<span>{point}</span>
							</li>
						))}
					</ul>
				</div>
			</section>

			{/* Where to read further, once the page has been read. */}
			<div className="-mt-10 flex justify-end sm:col-span-2">
				<Link
					to="/about"
					className={`inline-block text-sm font-semibold text-primary hover:text-primary-hover underline decoration-2 decoration-primary/30 underline-offset-4 hover:decoration-primary transition-colors rounded-sm ${FOCUS_RING}`}
				>
					{HOME_STRINGS.ABOUT_LINK}
				</Link>
			</div>
		</div>
	);
}
