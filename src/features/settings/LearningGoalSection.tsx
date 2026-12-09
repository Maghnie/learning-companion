// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	DEFAULT_LEARNING_GOAL,
	LEARNING_GOALS,
	type LearningGoal,
	setLearningGoal,
	useIsLearningGoalSaved,
	useLearningGoal,
} from "../../data/learningGoal";
import { SETTINGS_STRINGS } from "./settings-strings";

const CHOICES: { value: LearningGoal; label: string }[] = LEARNING_GOALS.map(
	(goal) => ({
		value: goal,
		label: SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS[goal],
	}),
);

/** Shows the learning goal and changes it. */
export function LearningGoalSection() {
	const goal = useLearningGoal();
	const isSaved = useIsLearningGoalSaved();
	return (
		<section
			className="bg-surface rounded-card border border-surface-border p-6 shadow-sm"
			aria-label={SETTINGS_STRINGS.LEARNING_GOAL.SECTION_TITLE}
		>
			<fieldset>
				<legend className="text-lg font-semibold text-text-primary mb-1">
					{SETTINGS_STRINGS.LEARNING_GOAL.SECTION_TITLE}
				</legend>
				<p className="text-sm text-text-muted mb-4">
					{SETTINGS_STRINGS.LEARNING_GOAL.SECTION_DESCRIPTION(
						SETTINGS_STRINGS.LEARNING_GOAL.OPTIONS[DEFAULT_LEARNING_GOAL],
					)}
				</p>
				<div className="space-y-2">
					{CHOICES.map((choice) => (
						<label
							key={choice.value}
							className="flex items-center gap-3 text-sm text-text-secondary cursor-pointer"
						>
							<input
								type="radio"
								name="learningGoal"
								checked={goal === choice.value}
								onChange={() => setLearningGoal(choice.value)}
								className="text-primary focus:ring-primary"
							/>
							<span>{choice.label}</span>
						</label>
					))}
				</div>
				{!isSaved && (
					<p
						role="status"
						className="mt-4 p-3 text-sm text-text-primary bg-status-warning/10 border border-status-warning/30 rounded-sm"
					>
						{SETTINGS_STRINGS.LEARNING_GOAL.NOT_SAVED}
					</p>
				)}
			</fieldset>
		</section>
	);
}
