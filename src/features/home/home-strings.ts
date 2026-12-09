// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export const HOME_STRINGS = {
	// Rendered as: For <Brilliant>™ learners (unaffiliated)
	HERO_EYEBROW_BEFORE: "For ",
	HERO_EYEBROW_BRAND: "Brilliant",
	HERO_EYEBROW_AFTER: " learners (unaffiliated)",
	HERO_BUBBLES: [
		"Why am I learning?",
		"Am I reaching those goals?",
		"How is it affecting my life?",
	],
	ABOUT_LINK: "Learn more about the ideas behind this tool →",
	// The tagline in three parts, so "your" can carry the pencil underline.
	HERO_TAGLINE_BEFORE: "Guided reflection on ",
	HERO_TAGLINE_EMPHASIS: "your",
	HERO_TAGLINE_AFTER: " learning journey",

	STEPS_TITLE: "Three steps from data to insight",
	STEP_LABEL: (n: number) => `Step ${n}`,

	CARDS: {
		EXPORT_TITLE: "Get your data export",
		EXPORT_DESC:
			"Ask for a copy of your data in your Brilliant.org account settings. Brilliant e-mails it to you when it is ready.",
		EXPORT_ACTION: "How to get it →",

		LOAD_TITLE: "Load it here",
		LOAD_DESC:
			"Open the export here and it is analyzed in your browser. No export yet? Try the synthetic sample data.",
		LOAD_ACTION: "Load Data →",

		DASHBOARD_TITLE: "Reflect on your dashboard",
		DASHBOARD_DESC:
			"See how far you have come in each course, when and how well you study, and which levels to revisit or take further.",
		DASHBOARD_ACTION: "Open Dashboard →",
	},

	PRIVACY: {
		TITLE: "Private, and light on memory",
		POINTS: [
			"Your export is analyzed in this browser tab. Nothing is sent to a server.",
			"Personally identifiable data is removed, in your browser, before the analysis.",
			"Nothing from your export is stored: reloading or closing the tab clears it.",
			"Only your theme, learning goal and font width are saved, in this browser.",
			"Everything runs in your browser, so the app uses as little memory as it can.",
		],
	},
};
