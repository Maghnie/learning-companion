// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
	busiestWindow,
	dialPoint,
	formatDate,
	formatDayMonth,
	formatHour,
	formatMonth,
	formatMonthYear,
	formatPoints,
	formatWeekday,
	getIsoWeekday,
	hourRuns,
	joinList,
	laterDate,
	layoutCalendar,
	smoothPath,
} from "./chartUtils";
import { toLocalDate } from "./timeZone";

describe("formatting", () => {
	it("formats dates, hours, weekdays and points", () => {
		expect(formatDate("2026-07-03")).toBe("3 Jul 2026");
		expect(formatMonth("2026-07-03")).toBe("Jul");
		expect(formatMonthYear("2026-07-03")).toBe("July 2026");
		expect(formatDayMonth("2026-07-03")).toBe("3 Jul");
		expect(formatHour(9)).toBe("09:00");
		expect(formatHour(24)).toBe("00:00");
		expect(formatWeekday(1)).toBe("Monday");
		expect(formatWeekday(7)).toBe("Sunday");
		expect(formatPoints(0.042)).toBe("+4 pts");
		expect(formatPoints(-0.1)).toBe("−10 pts");
		expect(formatPoints(0.001)).toBe("±0 pts");
		expect(joinList(["a"])).toBe("a");
		expect(joinList(["a", "b", "c"])).toBe("a, b and c");
		expect(laterDate("2026-05-01", "2026-04-30")).toBe("2026-05-01");
	});
});

describe("layoutCalendar", () => {
	it("lays out Monday-first week columns", () => {
		// 2026-05-01 is a Friday.
		expect(getIsoWeekday("2026-05-01")).toBe(5);
		const layout = layoutCalendar("2026-05-01", "2026-05-11");
		expect(layout.cells[0]).toEqual({ date: "2026-05-01", column: 0, row: 4 });
		expect(layout.cells.find((c) => c.date === "2026-05-04")).toEqual({
			date: "2026-05-04",
			column: 1,
			row: 0,
		});
		expect(layout.columns).toBe(3);
		expect(layout.months).toEqual([{ column: 0, label: "May" }]);
	});

	it("labels each month once, without overlap", () => {
		const layout = layoutCalendar("2026-04-29", "2026-06-10");
		expect(layout.months.map((m) => m.label)).toEqual(["May", "Jun"]);
	});
});

describe("the 24-hour dial", () => {
	it("puts midnight at the top and runs clockwise", () => {
		const top = dialPoint(100, 50, 0);
		const right = dialPoint(100, 50, 6);
		const bottom = dialPoint(100, 50, 12);
		expect(top.x).toBeCloseTo(100);
		expect(top.y).toBeCloseTo(50);
		expect(right.x).toBeCloseTo(150);
		expect(bottom.y).toBeCloseTo(150);
	});

	it("splits hours with data into runs that wrap past midnight", () => {
		const has = new Set([22, 23, 0, 1, 5, 6]);
		expect(hourRuns((h) => has.has(h))).toEqual([
			[5, 6],
			[22, 23, 0, 1],
		]);
		expect(hourRuns(() => true)).toHaveLength(1);
		expect(hourRuns(() => false)).toEqual([]);
	});

	it("draws smooth paths through every point", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 10, y: 10 },
		];
		expect(smoothPath([], false)).toBe("");
		const open = smoothPath(points, false);
		expect(open.startsWith("M0,0")).toBe(true);
		expect(open.endsWith("10,10")).toBe(true);
		expect(smoothPath(points, true).endsWith("Z")).toBe(true);
	});

	it("finds the busiest window, wrapping past midnight", () => {
		const counts = Array(24).fill(0);
		counts[23] = 5;
		counts[0] = 5;
		counts[1] = 5;
		expect(busiestWindow(counts)).toEqual({ start: 23, total: 15 });
	});
});

describe("toLocalDate", () => {
	it("reads the date in the given time zone, not UTC", () => {
		const lateEvening = Date.parse("2026-08-01T23:30:00Z");
		expect(toLocalDate(lateEvening, "UTC")).toBe("2026-08-01");
		expect(toLocalDate(lateEvening, "Asia/Beirut")).toBe("2026-08-02");
	});
});
