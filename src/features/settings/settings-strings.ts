// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import type { LearningGoal } from "../../data/learningGoal";

export const SETTINGS_STRINGS = {
	PAGE_TITLE: "Settings",
	PAGE_SUBTITLE: "Preferences are saved in this browser only.",

	LEARNING_GOAL: {
		SECTION_TITLE: "Learning goal",
		SECTION_DESCRIPTION: (defaultGoal: string) =>
			`Decides what the dashboard shows first. Saved in this browser only; clearing your data resets it to “${defaultGoal}”.`,
		/** One label per goal, in the order the options are shown. */
		OPTIONS: {
			consistency: "Foster consistency",
			finish: "Finish what I start, or intentionally let it go",
			temporal: "Investigate temporal correlations",
		} satisfies Record<LearningGoal, string>,
		NOT_SAVED:
			"This browser blocks site storage, so your goal lasts only until you close the tab.",
	},

	FONT_WIDTH: {
		SECTION_TITLE: "Font width",
		SECTION_DESCRIPTION:
			"Pick the Lexend width you find easiest to read. It applies across the app.",
		SLIDER_LABEL: "Width",
		RESET: "Reset to default",
		PREVIEW_LABEL: "Preview",
		PREVIEW_TEXT:
			"Reading is easier when letters have room to breathe. Drag the slider to see how width changes the shape of every word, then keep the one that feels most comfortable.",
	},

	DATA_SECTION_TITLE: "Loaded data",
	DATA_LOADED: "Export loaded",
	DATA_LOADED_HINT:
		"Your export is held in this tab only. Clearing removes it, as does reloading or closing the tab.",
	DATA_NONE: "No export is loaded in this tab.",
	DELETE_BUTTON: "Clear data",
	DELETE_SUCCESS: "Data cleared from this tab.",

	ARIA: {
		STATUS: "Settings status",
	},
} as const;
