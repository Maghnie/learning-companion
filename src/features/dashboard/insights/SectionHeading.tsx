// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { DASHBOARD_STRINGS } from "../dashboard-strings";

/** The anchor ids of the dashboard's sections, used in links like /dashboard#time-of-day. */
export const SECTION_IDS = {
	COURSES: "course-progress",
	NEXT: "what-next",
	TREND: "over-time",
	ACTIVITY: "study-activity",
	CLOCK: "time-of-day",
	DAILY: "accuracy-by-day",
	RETRY: "after-a-wrong-answer",
} as const;

/**
 * A section's h2 with a link to itself: the "#" shows on hover or focus,
 * and the heading clears the sticky navbar when scrolled to.
 */
export function SectionHeading({
	id,
	children,
	as: Heading = "h2",
	className = "text-lg font-semibold text-text-primary",
}: {
	id: string;
	children: string;
	/** The heading level; the dashboard's sections are h2. */
	as?: "h2" | "h3";
	className?: string;
}) {
	// The link sits beside the heading, not inside it, so the heading's
	// accessible name stays just its text.
	return (
		<div className="group flex items-baseline gap-2">
			<Heading id={id} className={`${className} scroll-mt-36 lg:scroll-mt-8`}>
				{children}
			</Heading>
			<a
				href={`#${id}`}
				aria-label={DASHBOARD_STRINGS.LINK_TO_SECTION(children)}
				className="text-text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-primary transition-opacity no-underline"
			>
				#
			</a>
		</div>
	);
}

/**
 * Scrolls to the section the URL's hash names once `ready`, once per hash.
 * The browser's own jump finds nothing: the sections are rendered by script,
 * and only while data is loaded.
 */
export function useScrollToHash(ready: boolean): void {
	const { hash } = useLocation();
	const done = useRef<string | null>(null);
	useEffect(() => {
		if (!ready || !hash || done.current === hash) return;
		const target = document.getElementById(decodeURIComponent(hash.slice(1)));
		if (!target) return;
		done.current = hash;
		// After the charts above it have laid out.
		const timer = setTimeout(
			() => target.scrollIntoView?.({ block: "start" }),
			150,
		);
		return () => clearTimeout(timer);
	}, [ready, hash]);
}
