// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	DEFAULT_FONT_WIDTH,
	FONT_WIDTH_MAX,
	FONT_WIDTH_MIN,
	setFontWidth,
	useFontWidth,
} from "./fontWidth";
import { SETTINGS_STRINGS } from "./settings-strings";

/** Picks the Lexend width (0-100) and previews it next to the slider. */
export function FontWidthSection() {
	const width = useFontWidth();
	return (
		<section
			className="bg-surface rounded-card border border-surface-border p-6 shadow-sm"
			aria-label={SETTINGS_STRINGS.FONT_WIDTH.SECTION_TITLE}
		>
			<h2 className="text-lg font-semibold text-text-primary mb-1">
				{SETTINGS_STRINGS.FONT_WIDTH.SECTION_TITLE}
			</h2>
			<p className="text-sm text-text-muted mb-4">
				{SETTINGS_STRINGS.FONT_WIDTH.SECTION_DESCRIPTION}
			</p>
			<div className="flex flex-col md:flex-row gap-6">
				<div className="md:w-1/3 space-y-3">
					<label
						htmlFor="font-width"
						className="flex justify-between text-sm font-medium text-text-primary"
					>
						<span>{SETTINGS_STRINGS.FONT_WIDTH.SLIDER_LABEL}</span>
						<output htmlFor="font-width">{width}</output>
					</label>
					<input
						id="font-width"
						type="range"
						min={FONT_WIDTH_MIN}
						max={FONT_WIDTH_MAX}
						step={1}
						value={width}
						onChange={(e) => setFontWidth(Number(e.target.value))}
						className="w-full accent-primary"
					/>
					<button
						type="button"
						onClick={() => setFontWidth(DEFAULT_FONT_WIDTH)}
						disabled={width === DEFAULT_FONT_WIDTH}
						className="text-sm text-primary hover:text-primary-hover disabled:opacity-50 disabled:cursor-not-allowed"
					>
						{SETTINGS_STRINGS.FONT_WIDTH.RESET}
					</button>
				</div>
				<div
					className="md:flex-1 rounded-card border border-surface-border bg-surface-muted p-4"
					data-testid="font-width-preview"
				>
					<p className="text-xs uppercase tracking-wide text-text-muted mb-2">
						{SETTINGS_STRINGS.FONT_WIDTH.PREVIEW_LABEL}
					</p>
					<p
						className="text-sm text-text-primary leading-relaxed"
						style={{ fontVariationSettings: `"HEXP" ${width}` }}
					>
						{SETTINGS_STRINGS.FONT_WIDTH.PREVIEW_TEXT}
					</p>
				</div>
			</div>
		</section>
	);
}
