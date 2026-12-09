// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useCallback, useId, useRef, useState } from "react";
import { useDismiss } from "../ui/useDismiss";
import { APP_STRINGS } from "./app-strings";

const S = APP_STRINGS.FOOTER;

const FOCUS_RING = "focus-ring focus-visible:ring-offset-desk";

const LINK = `font-medium text-primary underline decoration-1 underline-offset-2 hover:text-primary-hover rounded-sm ${FOCUS_RING}`;

/**
 * The artist's initials, which open a small note about her when clicked.
 * It closes on a second click, Escape, or a click anywhere else.
 */
function ArtistCredit() {
	const [open, setOpen] = useState(false);
	const close = useCallback(() => setOpen(false), []);
	const ref = useRef<HTMLSpanElement>(null);
	const noteId = useId();

	useDismiss(ref, open, close);

	return (
		<span ref={ref} className="relative inline-block">
			<button
				type="button"
				aria-expanded={open}
				aria-describedby={open ? noteId : undefined}
				onClick={() => setOpen((o) => !o)}
				className={`font-medium text-primary underline decoration-dotted decoration-2 underline-offset-4 hover:text-primary-hover cursor-help ${FOCUS_RING}`}
			>
				{S.ARTIST_INITIALS}
			</button>
			{open && (
				<span
					id={noteId}
					role="tooltip"
					className="absolute z-20 bottom-full mb-3 start-1/2 -translate-x-1/2 w-max max-w-[min(20rem,calc(100vw-2rem))]"
				>
					{/* A note slipped in by hand: a slight tilt, an arrow at the name. */}
					<span className="block -rotate-1 bg-surface-card border border-surface-border rounded-card shadow-card px-3.5 py-2.5 text-sm leading-snug text-text-primary text-center">
						{S.ARTIST_NOTE}
					</span>
					<span
						aria-hidden="true"
						className="absolute w-3 h-3 rotate-45 bg-surface-card border-e border-b border-surface-border -bottom-1.5 start-1/2 -translate-x-1/2"
					/>
				</span>
			)}
		</span>
	);
}

/**
 * The colophon, on the desk below the sketchbook: who drew the app's
 * pictures, who made it, and where to find the maker.
 */
export function SiteFooter() {
	return (
		<footer className="px-4 sm:px-6 lg:px-10 pt-10 pb-8 text-sm text-text-secondary">
			<div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-center">
				<p>
					© {new Date().getFullYear()} {S.ARTWORK_BY} <ArtistCredit />
				</p>
				<span aria-hidden="true" className="hidden sm:inline text-text-muted">
					·
				</span>
				<p>
					{S.DESIGNED_BY}{" "}
					<a
						href={S.AUTHOR_URL}
						target="_blank"
						rel="noopener noreferrer"
						className={LINK}
					>
						{S.AUTHOR_NAME}
					</a>
				</p>
			</div>
		</footer>
	);
}
