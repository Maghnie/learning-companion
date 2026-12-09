// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import {
	createContext,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import { createStoredSetting } from "../../data/setting";

export type ThemeMode = "light" | "dark" | "system";
export type ResolvedTheme = "light" | "dark";

export interface ThemeContextValue {
	theme: ThemeMode;
	resolvedTheme: ResolvedTheme;
	setTheme: (theme: ThemeMode) => void;
	/** Light, then dark, then system. */
	toggleTheme: () => void;
}

const savedTheme = createStoredSetting<ThemeMode>(
	"lc_theme",
	"system",
	(text) => (text === "light" || text === "dark" ? text : null),
);
const DARK_QUERY = "(prefers-color-scheme: dark)";
const NEXT_MODE: Record<ThemeMode, ThemeMode> = {
	light: "dark",
	dark: "system",
	system: "light",
};

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function getSystemTheme(): ResolvedTheme {
	return window.matchMedia?.(DARK_QUERY).matches ? "dark" : "light";
}

function applyTheme(theme: ResolvedTheme): void {
	const root = document.documentElement;
	root.classList.toggle("dark", theme === "dark");
	root.style.colorScheme = theme;
}

/** Applies the saved theme; call once before the first render, so it does not flash. */
export function initTheme(): void {
	const theme = savedTheme.get();
	applyTheme(theme === "system" ? getSystemTheme() : theme);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
	const [theme, setThemeState] = useState(savedTheme.get);
	const [systemTheme, setSystemTheme] = useState(getSystemTheme);
	const resolvedTheme = theme === "system" ? systemTheme : theme;

	useEffect(() => {
		const query = window.matchMedia?.(DARK_QUERY);
		if (!query) return;
		const update = () => setSystemTheme(query.matches ? "dark" : "light");
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);

	useEffect(() => applyTheme(resolvedTheme), [resolvedTheme]);

	const setTheme = useCallback((next: ThemeMode) => {
		setThemeState(next);
		savedTheme.set(next);
	}, []);

	const toggleTheme = useCallback(
		() => setTheme(NEXT_MODE[theme]),
		[theme, setTheme],
	);

	return (
		<ThemeContext.Provider
			value={{ theme, resolvedTheme, setTheme, toggleTheme }}
		>
			{children}
		</ThemeContext.Provider>
	);
}

export function useTheme(): ThemeContextValue {
	const context = useContext(ThemeContext);
	if (!context) {
		throw new Error("useTheme must be used within a ThemeProvider");
	}
	return context;
}
