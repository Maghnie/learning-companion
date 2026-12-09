// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { toBucket } from "../../data/analytics/rhythm";
import type { Hour } from "../dashboard/insights/TimeOfDayClock";

/**
 * A made-up morning person's first tries per hour, [right, first tries], for
 * the About page's example dial. Nothing from a real export.
 */
const TALLIES: Record<number, [number, number]> = {
	6: [3, 4],
	7: [14, 18],
	8: [39, 41],
	9: [36, 38],
	10: [19, 26],
	11: [10, 14],
	12: [6, 9],
	14: [2, 3],
	18: [9, 13],
	19: [16, 24],
	20: [20, 30],
	21: [17, 27],
	22: [11, 18],
	23: [2, 4],
};

const totals = Object.values(TALLIES).reduce(
	(t, [c, n]) => [t[0] + c, t[1] + n],
	[0, 0],
);

/** The example's average accuracy over all its first tries. */
export const EXAMPLE_AVERAGE = totals[0] / totals[1];

/** The 24 hours, flagged the way the dashboard flags real ones. */
export const EXAMPLE_HOURS: Hour[] = Array.from({ length: 24 }, (_, hour) => {
	const [correctCount, firstTryCount] = TALLIES[hour] ?? [0, 0];
	return {
		hour,
		...toBucket(
			{ answeredCount: firstTryCount, firstTryCount, correctCount },
			EXAMPLE_AVERAGE,
		),
	};
});
