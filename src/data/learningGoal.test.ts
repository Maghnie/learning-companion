// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	getLearningGoal,
	isLearningGoalSaved,
	setLearningGoal,
	useLearningGoal,
} from "./learningGoal";

/** Makes every localStorage call throw, as a browser blocking site data does. */
function blockStorage(): void {
	for (const method of ["getItem", "setItem", "removeItem"] as const)
		vi.spyOn(Storage.prototype, method).mockImplementation(() => {
			throw new DOMException("blocked", "SecurityError");
		});
}

afterEach(() => {
	// Unmount first: Testing Library's cleanup runs after this hook.
	cleanup();
	setLearningGoal(null);
	vi.restoreAllMocks();
});

describe("learning goal", () => {
	it("is saved in localStorage as its id; removing it brings back the default", () => {
		expect(getLearningGoal()).toBe("finish");
		setLearningGoal("temporal");
		expect(localStorage.getItem("lc_learning_goal")).toBe("temporal");
		expect(getLearningGoal()).toBe("temporal");
		setLearningGoal(null);
		expect(localStorage.getItem("lc_learning_goal")).toBeNull();
		expect(getLearningGoal()).toBe("finish");
	});

	it("ignores a stored value that is not one of the options", () => {
		localStorage.setItem("lc_learning_goal", "pass my exam in March");
		expect(getLearningGoal()).toBe("finish");
	});

	it("keeps the goal for this tab, and reports it unsaved, when storage is blocked", () => {
		expect(isLearningGoalSaved()).toBe(true);
		blockStorage();
		expect(isLearningGoalSaved()).toBe(false);
		expect(() => setLearningGoal("temporal")).not.toThrow();
		expect(getLearningGoal()).toBe("temporal");
		expect(isLearningGoalSaved()).toBe(false);
	});

	it("re-renders hooks when it changes", () => {
		const { result } = renderHook(() => useLearningGoal());
		expect(result.current).toBe("finish");
		act(() => setLearningGoal("temporal"));
		expect(result.current).toBe("temporal");
	});
});
