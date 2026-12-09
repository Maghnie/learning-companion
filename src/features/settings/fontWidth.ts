// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

/**
 * The learner's preferred Lexend width: 0 (normal) to 100 (widest), the
 * font's HEXP axis, applied to the whole app through the --font-width CSS
 * variable that index.css feeds to font-variation-settings.
 */
import { createStoredSetting, useSetting } from "../../data/setting";

export const FONT_WIDTH_MIN = 0;
export const FONT_WIDTH_MAX = 100;
export const DEFAULT_FONT_WIDTH = 0;

function clamp(value: number): number {
	return Math.min(FONT_WIDTH_MAX, Math.max(FONT_WIDTH_MIN, Math.round(value)));
}

const width = createStoredSetting<number>(
	"lc_font_width",
	DEFAULT_FONT_WIDTH,
	(text) =>
		text.trim() === "" || Number.isNaN(Number(text))
			? null
			: clamp(Number(text)),
);

function applyFontWidth(): void {
	document.documentElement.style.setProperty(
		"--font-width",
		String(width.get()),
	);
}

export const getFontWidth = width.get;
export const useFontWidth = () => useSetting(width);

/** Saves `value`, clamped to 0-100, and applies it to the whole app. */
export function setFontWidth(value: number): void {
	width.set(clamp(value));
	applyFontWidth();
}

/** Applies the saved width; call once before the first render. */
export const initFontWidth = applyFontWidth;
