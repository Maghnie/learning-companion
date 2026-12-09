// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initTheme, ThemeProvider, useTheme } from "./ThemeContext";
import { ThemeToggle } from "./ThemeToggle";

function TestConsumer() {
	const { theme, resolvedTheme, setTheme, toggleTheme } = useTheme();
	return (
		<div>
			<span data-testid="current-theme">{theme}</span>
			<span data-testid="resolved-theme">{resolvedTheme}</span>
			<button
				type="button"
				data-testid="set-dark"
				onClick={() => setTheme("dark")}
			>
				Set Dark
			</button>
			<button
				type="button"
				data-testid="set-light"
				onClick={() => setTheme("light")}
			>
				Set Light
			</button>
			<button type="button" data-testid="toggle-theme" onClick={toggleTheme}>
				Toggle
			</button>
		</div>
	);
}

describe("ThemeContext and ThemeProvider", () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.className = "";
		document.documentElement.style.colorScheme = "";

		Object.defineProperty(window, "matchMedia", {
			writable: true,
			value: vi.fn().mockImplementation((query: string) => ({
				matches: false,
				media: query,
				onchange: null,
				addListener: vi.fn(),
				removeListener: vi.fn(),
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
				dispatchEvent: vi.fn(),
			})),
		});
	});

	it("applies the saved theme before the first render", () => {
		localStorage.setItem("lc_theme", "dark");
		initTheme();
		expect(document.documentElement).toHaveClass("dark");
		expect(document.documentElement.style.colorScheme).toBe("dark");
	});

	it("provides default theme as system when no localStorage value exists", () => {
		render(
			<ThemeProvider>
				<TestConsumer />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");
		expect(screen.getByTestId("resolved-theme")).toHaveTextContent("light");
		expect(document.documentElement.classList.contains("dark")).toBe(false);
	});

	it("initializes from localStorage if valid theme is stored", () => {
		localStorage.setItem("lc_theme", "dark");

		render(
			<ThemeProvider>
				<TestConsumer />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(screen.getByTestId("resolved-theme")).toHaveTextContent("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);
	});

	it("updates theme via setTheme and persists to localStorage", () => {
		render(
			<ThemeProvider>
				<TestConsumer />
			</ThemeProvider>,
		);

		fireEvent.click(screen.getByTestId("set-dark"));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");
		expect(screen.getByTestId("resolved-theme")).toHaveTextContent("dark");
		expect(document.documentElement.classList.contains("dark")).toBe(true);
		expect(localStorage.getItem("lc_theme")).toBe("dark");

		fireEvent.click(screen.getByTestId("set-light"));

		expect(screen.getByTestId("current-theme")).toHaveTextContent("light");
		expect(screen.getByTestId("resolved-theme")).toHaveTextContent("light");
		expect(document.documentElement.classList.contains("dark")).toBe(false);
		expect(localStorage.getItem("lc_theme")).toBe("light");
	});

	it("cycles through light -> dark -> system when toggleTheme is called", () => {
		localStorage.setItem("lc_theme", "light");
		render(
			<ThemeProvider>
				<TestConsumer />
			</ThemeProvider>,
		);

		expect(screen.getByTestId("current-theme")).toHaveTextContent("light");

		fireEvent.click(screen.getByTestId("toggle-theme"));
		expect(screen.getByTestId("current-theme")).toHaveTextContent("dark");

		fireEvent.click(screen.getByTestId("toggle-theme"));
		expect(screen.getByTestId("current-theme")).toHaveTextContent("system");

		fireEvent.click(screen.getByTestId("toggle-theme"));
		expect(screen.getByTestId("current-theme")).toHaveTextContent("light");
	});

	it("throws an error when useTheme is used outside ThemeProvider", () => {
		const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});

		expect(() => render(<TestConsumer />)).toThrow(
			"useTheme must be used within a ThemeProvider",
		);

		consoleSpy.mockRestore();
	});
});

describe("ThemeToggle Component", () => {
	beforeEach(() => {
		localStorage.clear();
		document.documentElement.className = "";
	});

	it("cycles the modes from the text toggle", () => {
		localStorage.setItem("lc_theme", "light");
		render(
			<ThemeProvider>
				<ThemeToggle variant="text" />
			</ThemeProvider>,
		);

		fireEvent.click(screen.getByRole("button", { name: /mode: light/i }));

		expect(document.documentElement.classList.contains("dark")).toBe(true);
		expect(screen.getByRole("button", { name: /mode: dark/i })).toBeVisible();
	});

	it("renders segmented control with options and updates theme on selection", () => {
		localStorage.setItem("lc_theme", "light");
		render(
			<ThemeProvider>
				<ThemeToggle variant="segmented" />
			</ThemeProvider>,
		);

		const lightOption = screen.getByRole("button", { name: /light theme/i });
		const darkOption = screen.getByRole("button", { name: /dark theme/i });
		const systemOption = screen.getByRole("button", { name: /system theme/i });

		expect(lightOption).toHaveAttribute("aria-pressed", "true");
		expect(darkOption).toHaveAttribute("aria-pressed", "false");

		fireEvent.click(darkOption);

		expect(darkOption).toHaveAttribute("aria-pressed", "true");
		expect(document.documentElement.classList.contains("dark")).toBe(true);

		fireEvent.click(systemOption);
		expect(systemOption).toHaveAttribute("aria-pressed", "true");
	});
});
