// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import balloonUrl from "../assets/sketch/balloon.webp";
import balloonDarkUrl from "../assets/sketch/balloon-dark.webp";
import branchUrl from "../assets/sketch/branch.webp";
import branchDarkUrl from "../assets/sketch/branch-dark.webp";
import ropeUrl from "../assets/sketch/rope.webp";
import ropeDarkUrl from "../assets/sketch/rope-dark.webp";
import sprigUrl from "../assets/sketch/sprig.webp";
import sprigDarkUrl from "../assets/sketch/sprig-dark.webp";
import treeUrl from "../assets/sketch/tree.webp";
import treeDarkUrl from "../assets/sketch/tree-dark.webp";

/**
 * Each drawing in two cuts (see assets/sketch/README.md): on its paper for
 * the light page, and as strokes only, lightness lifted, for the dark page.
 */
const ART = {
	balloon: { light: balloonUrl, dark: balloonDarkUrl, paper: true },
	tree: { light: treeUrl, dark: treeDarkUrl, paper: true },
	// The tree's upper-left lobe, cut straight on its right edge.
	branch: { light: branchUrl, dark: branchDarkUrl, paper: true },
	sprig: { light: sprigUrl, dark: sprigDarkUrl, paper: false },
	// Two of the balloon's rigging ropes, straightened, chained and bent.
	rope: { light: ropeUrl, dark: ropeDarkUrl, paper: false },
} as const;

/**
 * A decorative drawing that follows the theme. `className` places and shows
 * the wrapper (e.g. "hidden md:block"); `imgClassName` sizes the drawing.
 * Both images are lazy, so the hidden one (display: none) is not fetched.
 */
export function SketchArt({
	name,
	className = "block",
	imgClassName = "",
}: {
	name: keyof typeof ART;
	className?: string;
	imgClassName?: string;
}) {
	const art = ART[name];
	return (
		<span aria-hidden="true" className={className}>
			<img
				src={art.light}
				alt=""
				loading="lazy"
				className={`${art.paper ? "sketch-sticker " : ""}dark:hidden ${imgClassName}`}
			/>
			<img
				src={art.dark}
				alt=""
				loading="lazy"
				className={`hidden dark:block ${imgClassName}`}
			/>
		</span>
	);
}
