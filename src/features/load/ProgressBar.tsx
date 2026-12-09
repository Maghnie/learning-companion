// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { LOAD_STRINGS } from "./load-strings";

export interface ProgressBarProps {
	percent: number;
	currentFile?: string;
	stage?: string;
	ariaLabel?: string;
}

export function ProgressBar({
	percent,
	currentFile,
	stage,
	ariaLabel = LOAD_STRINGS.PROGRESS_LABEL,
}: ProgressBarProps) {
	const displayStage = currentFile
		? currentFile
		: stage === "extracting"
			? LOAD_STRINGS.PROGRESS_STAGES.EXTRACTING
			: stage === "fetching"
				? LOAD_STRINGS.PROGRESS_STAGES.DOWNLOADING
				: LOAD_STRINGS.PROGRESS_STAGES.SCRUBBING;

	return (
		<div className="space-y-2 pt-2 text-start">
			<div className="flex justify-between items-center text-xs text-text-secondary">
				<span className="truncate font-mono text-[11px]">{displayStage}</span>
				<span className="font-semibold text-text-primary font-mono ms-2">
					{percent}%
				</span>
			</div>
			<div
				className="h-3 bg-surface-border/60 rounded-full overflow-hidden p-0.5"
				role="progressbar"
				aria-valuenow={percent}
				aria-valuemin={0}
				aria-valuemax={100}
				aria-label={ariaLabel}
			>
				<div
					className="h-full bg-primary rounded-full transition-all duration-300 ease-out"
					style={{ width: `${Math.max(4, percent)}%` }}
				/>
			</div>
		</div>
	);
}
