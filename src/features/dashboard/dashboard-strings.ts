// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export const DASHBOARD_STRINGS = {
	PAGE_TITLE: "Dashboard",
	PAGE_ERROR_TITLE: "Could not load the dashboard",
	COURSE_OVERVIEW_TITLE: "Course overview: How far have I come in each course?",
	COURSE_OVERVIEW_DESCRIPTION:
		"Every course you enrolled in, and how much of it you have done.",
	COURSE_LEGEND_STARTED: (percent: number) => `More than ${percent}% done`,
	COURSE_LEGEND_BARELY: (percent: number) => `${percent}% or less`,
	COURSE_BARELY_STARTED: (count: number, total: number, percent: number) =>
		`${count} of your ${total} courses are at ${percent}% or less.`,
	COURSE_BARELY_STARTED_PROMPT:
		"Are they still on your list, or could you let some go and focus on the ones you care about most?",
	COURSE_OVERVIEW_EMPTY: "No enrolled courses found.",
	LOAD_EXPORT_CTA: "Load your export",
	COURSE_OVERVIEW_ERROR: "Could not load your courses.",
	COURSE_STATUS_COMPLETED: "Completed",
	COURSE_STATUS_IN_PROGRESS: "In progress",
	COURSE_UNTITLED: "Untitled course",
	COURSE_STARTED_ON: "Started",
	COURSE_PICKER_LABEL: "Showing the analysis for:",
	NO_DATA_MESSAGE: "Load your export and its analysis shows up here.",
	NO_DATA_LINK: "Go to the Data tab",
	COURSE_PICKER_ALL: "All courses",
	LINK_TO_SECTION: (title: string) => `Link to “${title}”`,
	COURSE_PICKER_ANSWERED: "answered",
	CONFIDENCE_BADGE_THIN: "Thin evidence",
	MASTERY_INSIGHTS_TITLE: "What could I work on next?",
	MASTERY_INSIGHTS_DESCRIPTION:
		"Levels with enough problems to tell: where you are still unsure, and where you could go deeper. Accuracy is the share of problems you got right on the first try, so trying again never counts against you.",
	MASTERY_INSIGHTS_LIMIT_LABEL: "Levels shown",
	PROBLEMS: (n: number) => `${n} ${n === 1 ? "problem" : "problems"}`,
	CONFIDENCE: {
		LOW: "Low confidence",
		MEDIUM: "Medium confidence",
		HIGH: "High confidence",
	},
	MASTERY_INSIGHTS_ERROR: "Could not load these levels.",
	WEAK_AREAS_TITLE: "Where am I still unsure?",
	WEAK_AREAS_SUBTITLE: "Low first-try accuracy, on enough problems to tell",
	WEAK_AREAS_EMPTY: "No level with enough problems has low accuracy.",
	WEAK_AREAS_BADGE: "Needs work",
	SOLID_AREAS_TITLE: "Where could I go deeper?",
	SOLID_AREAS_SUBTITLE: "High first-try accuracy, on enough problems to tell",
	SOLID_AREAS_EMPTY: "No level has enough problems with high accuracy yet.",
	SOLID_AREAS_BADGE: "Go deeper",
	THEN_NOW: (earlier: string, recent: string) =>
		`Earlier ${earlier} → lately ${recent}`,
	LAST_ANSWERED: (date: string) => `Last answered ${date}`,
	BETTER_LATELY_BADGE: "Better lately",
	BETTER_LATELY_NOTE:
		"“Better lately” marks levels where the later half of your problems went well. You may already be past this one: would trying a few problems there tell you?",
	COMFORT_ZONE_BADGE: "Too easy?",
	COMFORT_ZONE_NOTE:
		"“Too easy?” marks levels where you get nearly everything right. Is there still something to learn there, or is it time for something harder?",
	INSIGHTS: {
		SHOW_TABLE: "Show as table",
		SHOW_CHART: "Show as chart",
		ERROR: "Could not compute this view.",
		ANSWERS: (n: number) => `${n} ${n === 1 ? "answer" : "answers"}`,
		FIRST_TRIES: (n: number) => `${n} ${n === 1 ? "first try" : "first tries"}`,
		TOOLTIP_RIGHT: (share: string, points: string) =>
			`${share} right (${points})`,
		TOOLTIP_LIKELY: (low: string, high: string) => `likely ${low}–${high}`,
		TOOLTIP_THIN: "thin evidence",
		TOOLTIP_STANDS_OUT: "stands out",
		TIME_ZONE: (zone: string) => `Times are in ${zone}.`,
		COURSE_SCOPE: (course: string) => `In ${course}.`,
		ALL_COURSES_SCOPE: "Across all your courses.",
		ALL_COURSES_COMPARE:
			"Different courses differ in difficulty: pick one course above to compare like with like.",

		RANGE_LABEL: "Date range",
		RANGE_FROM: "From",
		RANGE_TO: "to",
		RANGE_THIS_YEAR: "This year",
		RANGE_ALL_TIME: "All time",
		RANGE_EMPTY: (from: string, to: string) =>
			`Nothing recorded in this range. Your answers run from ${from} to ${to}; try “All time”.`,

		TREND_TITLE: "Am I getting better over time?",
		TREND_DESCRIPTION: (period: string, avg: string) =>
			`The share of problems you got right on the first try, ${period} by ${period}, against your average of ${avg}.`,
		TREND_PERIOD: { week: "week", month: "month" },
		TREND_WEEK_OF: (date: string) => `Week of ${date}`,
		TREND_HINT: (period: string, minFirstTries: number) =>
			`Dot: share right on the first try. Line through it: where the true value likely lies (99%). Grey line: your average. A ${period} with fewer than ${minFirstTries} first tries is a small grey dot.`,
		TREND_HARDER:
			"Later levels are usually harder, so holding steady can mean you are keeping up.",
		TREND_EMPTY: "No answers yet.",
		TREND_THEN: (count: number, from: string, to: string, share: string) =>
			`Your first ${count} problems (${from} – ${to}): ${share} right on the first try.`,
		TREND_NOW: (count: number, from: string, to: string, share: string) =>
			`Your latest ${count} problems (${from} – ${to}): ${share}.`,
		TREND_UP:
			"You get more right on the first try now than you did then, beyond what chance would explain.",
		TREND_DOWN:
			"You get fewer right on the first try now than you did then, beyond what chance would explain.",
		TREND_NONE:
			"That difference is within what chance would give. So far, no clear change.",
		TREND_TOO_EARLY: (minProblems: number) =>
			`Once you have answered ${minProblems} problems here, this view compares the earlier half with the later half.`,
		TREND_PROMPT_UP:
			"What changed between then and now: how you study, when, how often? Is it something you could do more of, here or elsewhere?",
		TREND_PROMPT_DOWN:
			"Has the material become harder, or has something changed in how you study? What would you want to try over the next few weeks?",
		TREND_PROMPT_NONE:
			"Is steady what you were hoping for? If the levels became harder along the way, holding steady may itself be progress.",
		TREND_TABLE_PERIOD: "Period",
		TREND_TOOLTIP_NONE: "no first tries",

		ACTIVITY_TITLE: "When did I study, and when did I take breaks?",
		ACTIVITY_EMPTY: "No activity recorded yet.",
		ACTIVITY_SUMMARY: (active: number, span: number) =>
			`You were active on ${active} of ${span} days.`,
		ACTIVITY_BREAKS: (longest: string) => `Your longest break: ${longest}.`,
		ACTIVITY_NO_BREAKS: (days: number) => `No break of ${days} days or longer.`,
		ACTIVITY_BREAK: (days: number, from: string, to: string) =>
			`${days} days (${from} – ${to})`,
		ACTIVITY_PROMPT:
			"What helped you come back after a break? And what was going on in the weeks you studied most?",
		ACTIVITY_LEGEND_NONE: "No activity",
		ACTIVITY_LEGEND_VISIT: "Opened content, no answers",
		ACTIVITY_LEGEND_BINS: ["1–9", "10–24", "25–49", "50+"],
		ACTIVITY_LEGEND_TITLE: "Answers per day:",
		ACTIVITY_TABLE_MONTH: "Month",
		ACTIVITY_TABLE_DAYS: "Active days",
		ACTIVITY_TABLE_ANSWERS: "Answers",
		ACTIVITY_TOOLTIP_VISIT: "opened content, no answers",
		ACTIVITY_TOOLTIP_NONE: "no activity",

		RETRY_TITLE: "What do I do after a wrong answer?",
		RETRY_EMPTY: "No wrong first answers recorded yet.",
		RETRY_SUMMARY: (missed: number, retried: number, solved: number) =>
			`You got ${missed} ${missed === 1 ? "problem" : "problems"} wrong on the first try. You retried ${retried} and solved ${solved}.`,
		RETRY_SOLVED: "Solved on a later try",
		RETRY_UNSOLVED: "Tried again, not solved yet",
		RETRY_LEFT: "Not tried again",
		RETRY_SOLUTIONS: (viewed: number, recorded: number) =>
			`You opened the solution for ${viewed} of the ${recorded} problems in your lesson and practice records.`,
		RETRY_PROMPT:
			"When you get something wrong, what do you do next? Try again, read the solution, or move on? Which of these helps you remember?",

		CLOCK_TITLE: "Does the time of day change how much I study, or how well?",
		CLOCK_VOLUME: "How much",
		CLOCK_VOLUME_HINT: "Answers per hour. Further out means more.",
		CLOCK_ACCURACY: "How well",
		CLOCK_ACCURACY_HINT:
			"Share right on the first try, per hour. Outside the ring is above your average, inside below.",
		CLOCK_AVERAGE: (avg: string) => `your average ${avg}`,
		CLOCK_THIN: (minAnswers: number) =>
			`Hours with fewer than ${minAnswers} first tries are left out.`,
		CLOCK_EMPTY: "No answers yet.",
		CLOCK_BUSIEST: (from: string, to: string, share: string) =>
			`Most of your answers (${share}) come between ${from} and ${to}.`,
		CLOCK_ABOVE: (hours: string) =>
			`Around ${hours} you answer more accurately than usual.`,
		CLOCK_BELOW: (hours: string) =>
			`Around ${hours} you answer less accurately than usual.`,
		CLOCK_STANDS_OUT_NOTE:
			"These differences are larger than chance would explain, given how many first tries each hour has.",
		CLOCK_NONE: (avg: string) =>
			`No hour stands out from your average of ${avg} beyond what chance would give. So far, the time of day doesn't seem to change how well you do.`,
		CLOCK_PROMPT_STANDOUT:
			"What is different about those hours? How rested are you then, how focused, what did you do just before?",
		CLOCK_PROMPT_NONE:
			"Do you choose when you study, or does it happen when there's time? Would another time suit you better?",
		CLOCK_TABLE_HOUR: "Hour",
		TABLE_ANSWERS: "Answers",
		TABLE_FIRST_TRIES: "First tries",
		TABLE_ACCURACY: "Right first try",
		TABLE_RANGE: "Likely range",
		TABLE_STANDS_OUT: "Stands out",
		STANDS_OUT: { ABOVE: "Above", BELOW: "Below", NONE: "" },

		DAILY_TITLE: "Do I do better on some days than others?",
		DAILY_DESCRIPTION: (avg: string) =>
			`Each day's share of problems you got right on the first try, against your average of ${avg}.`,
		DAILY_SAME_COURSE:
			"Within one course the material is comparable, so a day that stands out says something about the day.",
		DAILY_EMPTY: "No answers yet.",
		DAILY_WEEKDAYS: "By weekday",
		DAILY_WEEKDAYS_HINT:
			"Dot: share right on the first try. Line: where the true value likely lies (99%). Grey line: your average.",
		DAILY_ABOVE: (days: string) =>
			`On ${days} you do better than your average, beyond what chance would explain.`,
		DAILY_BELOW: (days: string) =>
			`On ${days} you do worse than your average, beyond what chance would explain.`,
		DAILY_NONE: "No weekday stands out beyond what chance would give.",
		DAILY_DAYS_STAND_OUT: (above: number, below: number) =>
			`Single days that stand out: ${above} above, ${below} below.`,
		DAILY_PROMPT:
			"Look at the days that stand out, high and low. How had you slept? Were you rushed, stressed, or rested? What else was happening that day?",
		DAILY_LEGEND: [
			"10+ pts below",
			"3–10 below",
			"About average",
			"3–10 above",
			"10+ pts above",
		],
		DAILY_LEGEND_THIN: (minAnswers: number) =>
			`Fewer than ${minAnswers} first tries`,
		DAILY_LEGEND_NONE: "No first tries",
		DAILY_TOOLTIP_NONE: "no answers",
		DAILY_TOOLTIP_RETRIES: "retries only",
		DAILY_LEGEND_STANDS_OUT: "Outlined: stands out beyond chance",
		DAILY_TABLE_DAY: "Weekday",
	},
	ARIA: {
		COURSE_SECTION: "Course overview",
		COURSE_PICKER: "Course picker",
		INSIGHTS_SECTION: "What to work on next",
		NO_DATA: "No data loaded yet",
		TREND_SECTION: "Accuracy over time",
		ACTIVITY_SECTION: "Study activity calendar",
		RETRY_SECTION: "What happens after a wrong answer",
		CLOCK_SECTION: "Time of day",
		DAILY_SECTION: "Accuracy by day",
	},
} as const;
