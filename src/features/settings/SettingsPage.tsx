// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useState } from "react";
import {
	setSkipDeleteWarning,
	useSkipDeleteWarning,
} from "../../data/deleteWarning";
import { useExportData } from "../../data/useAnalytics";
import { DELETE_MODAL_STRINGS } from "../../ui/delete-modal-strings";
import { SketchIcon } from "../../ui/icons/SketchIcon";
import { ThemeToggle } from "../../ui/theme/ThemeToggle";
import { THEME_STRINGS } from "../../ui/theme/theme-strings";
import { useClearData } from "../../ui/useClearData";
import { FontWidthSection } from "./FontWidthSection";
import { LearningGoalSection } from "./LearningGoalSection";
import { SETTINGS_STRINGS } from "./settings-strings";

export function SettingsPage() {
	const hasExportData = useExportData() !== null;
	const [statusMessage, setStatusMessage] = useState<string | null>(null);
	const skipsDeleteWarning = useSkipDeleteWarning();
	const clearData = useClearData(() =>
		setStatusMessage(SETTINGS_STRINGS.DELETE_SUCCESS),
	);

	return (
		<div className="max-w-4xl mx-auto space-y-6">
			<div>
				<h1 className="sketch-title flex items-center gap-3 text-2xl font-bold text-text-primary">
					<SketchIcon name="gear" className="w-7 h-7 text-primary" />
					{SETTINGS_STRINGS.PAGE_TITLE}
				</h1>
				<p className="text-sm text-text-secondary mt-1">
					{SETTINGS_STRINGS.PAGE_SUBTITLE}
				</p>
			</div>

			{statusMessage && (
				<div
					className="p-4 bg-status-success/10 text-status-success rounded-card border border-status-success/20 text-sm font-medium"
					role="status"
					aria-live="polite"
					aria-label={SETTINGS_STRINGS.ARIA.STATUS}
				>
					{statusMessage}
				</div>
			)}

			<LearningGoalSection />

			<section
				className="bg-surface rounded-card border border-surface-border p-6 shadow-sm"
				aria-label={THEME_STRINGS.SECTION_TITLE}
			>
				<h2 className="text-lg font-semibold text-text-primary mb-1">
					{THEME_STRINGS.SECTION_TITLE}
				</h2>
				<p className="text-sm text-text-muted mb-4">
					{THEME_STRINGS.SECTION_DESCRIPTION}
				</p>
				<ThemeToggle variant="segmented" />
			</section>

			<FontWidthSection />

			<section
				className="bg-surface rounded-card border border-surface-border p-6 shadow-sm space-y-4"
				aria-label={SETTINGS_STRINGS.DATA_SECTION_TITLE}
			>
				<h2 className="text-lg font-semibold text-text-primary">
					{SETTINGS_STRINGS.DATA_SECTION_TITLE}
				</h2>

				{hasExportData ? (
					<div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 bg-surface-muted rounded-card border border-surface-border">
						<div className="space-y-1">
							<p className="text-sm font-medium text-text-primary">
								{SETTINGS_STRINGS.DATA_LOADED}
							</p>
							<p className="text-xs text-text-secondary">
								{SETTINGS_STRINGS.DATA_LOADED_HINT}
							</p>
						</div>
						<button
							type="button"
							onClick={clearData.request}
							className="inline-flex items-center gap-2 px-4 py-2 bg-status-error/10 hover:bg-status-error/20 text-status-error text-sm font-medium rounded-button transition-colors focus:outline-hidden focus:ring-2 focus:ring-status-error focus:ring-offset-2 shrink-0"
						>
							<SketchIcon name="trash" className="w-4 h-4" />
							{SETTINGS_STRINGS.DELETE_BUTTON}
						</button>
					</div>
				) : (
					<p className="text-sm text-text-secondary">
						{SETTINGS_STRINGS.DATA_NONE}
					</p>
				)}

				<div className="flex items-start gap-2 text-sm">
					<input
						id="ask-before-clearing"
						type="checkbox"
						checked={!skipsDeleteWarning}
						onChange={(e) => setSkipDeleteWarning(!e.target.checked)}
						aria-describedby="ask-before-clearing-hint"
						className="mt-0.5 accent-primary"
					/>
					<div>
						<label
							htmlFor="ask-before-clearing"
							className="block text-text-primary cursor-pointer"
						>
							{DELETE_MODAL_STRINGS.SETTINGS_ASK_LABEL}
						</label>
						<p
							id="ask-before-clearing-hint"
							className="text-xs text-text-muted"
						>
							{DELETE_MODAL_STRINGS.SETTINGS_ASK_HINT}
						</p>
					</div>
				</div>
			</section>

			{clearData.modal}
		</div>
	);
}
