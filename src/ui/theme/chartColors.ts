// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * Chart colours, as CSS custom properties defined per theme in index.css
 * (hex there, so SVG can use them directly). `seq` is a one-hue ramp for
 * counts; `below`/`neutral`/`above` diverge around the learner's average.
 */
export const chartColors = {
	empty: "var(--chart-empty)",
	grid: "var(--chart-grid)",
	line: "var(--chart-line)",
	seq: [
		"var(--chart-seq-1)",
		"var(--chart-seq-2)",
		"var(--chart-seq-3)",
		"var(--chart-seq-4)",
	],
	below2: "var(--chart-below-2)",
	below1: "var(--chart-below-1)",
	neutral: "var(--chart-neutral)",
	dot: "var(--chart-dot)",
	above1: "var(--chart-above-1)",
	above2: "var(--chart-above-2)",
} as const;
