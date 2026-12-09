// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The learner's goal: one of three fixed options, saved as its id (never
 * free text). It orders the dashboard. Settings changes it; clearing the
 * data removes it.
 */
import { createStoredSetting, useIsSettingSaved, useSetting } from "./setting";

export const LEARNING_GOALS = ["consistency", "finish", "temporal"] as const;
export type LearningGoal = (typeof LEARNING_GOALS)[number];
export const DEFAULT_LEARNING_GOAL: LearningGoal = "finish";

const goal = createStoredSetting<LearningGoal>(
	"lc_learning_goal",
	DEFAULT_LEARNING_GOAL,
	(text) => LEARNING_GOALS.find((g) => g === text) ?? null,
);

export const getLearningGoal = goal.get;
/** Null removes the saved goal, back to the default. */
export const setLearningGoal = goal.set;
export const isLearningGoalSaved = goal.isSaved;
export const useLearningGoal = () => useSetting(goal);
export const useIsLearningGoalSaved = () => useIsSettingSaved(goal);
