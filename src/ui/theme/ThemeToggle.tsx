// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { SketchIcon, type SketchIconName } from "../icons/SketchIcon";
import { type ThemeMode, useTheme } from "./ThemeContext";
import { THEME_STRINGS } from "./theme-strings";

const MODES: { mode: ThemeMode; label: string; icon: SketchIconName }[] = [
	{ mode: "light", label: THEME_STRINGS.THEME_LIGHT, icon: "bulb" },
	{ mode: "dark", label: THEME_STRINGS.THEME_DARK, icon: "moon" },
	{ mode: "system", label: THEME_STRINGS.THEME_SYSTEM, icon: "laptop" },
];

/**
 * `text`: one button that cycles the modes, for the navigation.
 * `segmented`: a button per mode, for Settings.
 */
export function ThemeToggle({
	variant,
	className = "",
}: {
	variant: "segmented" | "text";
	className?: string;
}) {
	const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();

	if (variant === "text") {
		const current = MODES.find((m) => m.mode === theme) ?? MODES[2];
		return (
			<button
				type="button"
				onClick={toggleTheme}
				title={`${THEME_STRINGS.THEME_TOGGLE_LABEL}: ${theme} (${resolvedTheme})`}
				className={`inline-flex items-center gap-1.5 whitespace-nowrap focus-ring ${className}`}
			>
				<SketchIcon name={current.icon} className="w-4 h-4" />
				{THEME_STRINGS.MODE_LABEL}: {current.label}
			</button>
		);
	}

	return (
		<div
			className={`inline-flex p-1 bg-surface-muted rounded-button border border-surface-border ${className}`}
		>
			{MODES.map(({ mode, label, icon }) => {
				const isActive = theme === mode;
				return (
					<button
						key={mode}
						type="button"
						aria-pressed={isActive}
						aria-label={`${label} theme`}
						onClick={() => setTheme(mode)}
						className={`px-3 py-1.5 rounded-button text-xs font-medium transition-colors flex items-center gap-2 focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2 ${
							isActive
								? "bg-surface text-text-primary shadow-sm border border-surface-border"
								: "text-text-secondary hover:text-text-primary"
						}`}
					>
						<SketchIcon name={icon} className="w-4 h-4" />
						<span>{label}</span>
					</button>
				);
			})}
		</div>
	);
}
