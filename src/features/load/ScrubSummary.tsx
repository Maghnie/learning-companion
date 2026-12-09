// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { Fragment, type ReactNode } from "react";
import type { FilteredOutput } from "../../scrubber";
import { LOAD_STRINGS } from "./load-strings";

export interface ScrubSummaryProps {
	filteredOutputs: FilteredOutput[];
	isSampleData: boolean;
	/** Actions at the card's bottom right, e.g. clearing the data. */
	footer?: ReactNode;
}

/**
 * A file name with a line-break opportunity after each underscore, so a
 * long name wraps there instead of mid-word. Each piece is keyed by where
 * it starts in the name.
 */
function breakAfterUnderscores(name: string) {
	let start = 0;
	return name.split(/(?<=_)/).map((part) => {
		const at = start;
		start += part.length;
		return (
			<Fragment key={at}>
				{at > 0 && <wbr />}
				{part}
			</Fragment>
		);
	});
}

export function ScrubSummary({
	filteredOutputs,
	isSampleData,
	footer,
}: ScrubSummaryProps) {
	return (
		<section
			aria-label={LOAD_STRINGS.ARIA.SUMMARY}
			className="space-y-6 bg-surface p-4 sm:p-6 rounded-card border border-surface-border shadow-sm"
		>
			<div className="p-4 bg-primary-light text-text-primary rounded-button">
				<span className="px-2 py-0.5 text-xs font-semibold uppercase bg-primary text-text-inverted rounded-sm">
					{isSampleData
						? LOAD_STRINGS.SAMPLE_DATA_BADGE
						: LOAD_STRINGS.PERSONAL_EXPORT_BADGE}
				</span>
				<p className="text-xs text-text-secondary mt-1">
					{isSampleData
						? LOAD_STRINGS.SAMPLE_DATA_NOTICE
						: LOAD_STRINGS.PERSONAL_EXPORT_NOTICE}
				</p>
			</div>

			<div className="border-b border-surface-border pb-4">
				<h2 className="text-xl font-bold text-text-primary">
					{LOAD_STRINGS.SUMMARY_HEADING}
				</h2>
			</div>

			<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
				<div className="bg-surface-muted p-4 sm:p-5 rounded-card space-y-4">
					<h3 className="text-sm font-bold text-text-primary uppercase tracking-wider flex items-center justify-end">
						<span className="text-xs font-medium text-status-success bg-status-success/10 px-2 py-0.5 rounded-sm border border-status-success/20">
							{LOAD_STRINGS.KEPT_LABEL}
						</span>
					</h3>

					<div>
						<p className="text-xs font-semibold text-text-secondary mb-1">
							{LOAD_STRINGS.KEPT_COLUMNS_LABEL}
						</p>
						<ul className="text-xs space-y-1 text-text-secondary">
							{filteredOutputs
								.filter((o) => o.data.length > 0)
								.map((output) => (
									<li
										key={output.filename}
										className="flex justify-between gap-2 border-b border-surface-border/50 pb-0.5"
									>
										<span className="font-mono min-w-0 wrap-anywhere">
											{breakAfterUnderscores(output.filename)}
										</span>
										<span className="shrink-0 whitespace-nowrap">
											{LOAD_STRINGS.RECORDS(output.data.length)}
										</span>
									</li>
								))}
						</ul>
					</div>
				</div>

				<div className="bg-surface-muted p-4 sm:p-5 rounded-card space-y-4">
					<h3 className="text-sm font-bold text-text-primary uppercase tracking-wider flex items-center justify-end">
						<span className="text-xs font-medium text-status-warning bg-status-warning/10 px-2 py-0.5 rounded-sm border border-status-warning/20">
							{LOAD_STRINGS.DROPPED_LABEL}
						</span>
					</h3>

					<div>
						<p className="text-xs font-semibold text-text-secondary mb-2">
							{LOAD_STRINGS.DROPPED_PII_LABEL}
						</p>
						<ul className="text-xs space-y-1 text-text-secondary">
							{LOAD_STRINGS.DROPPED_PII_ITEMS.map((item) => (
								<li key={item} className="flex items-start gap-2">
									<span className="text-status-warning font-bold">•</span>
									<span>{item}</span>
								</li>
							))}
						</ul>
					</div>
				</div>
			</div>

			{footer && <div className="flex justify-end">{footer}</div>}
		</section>
	);
}
