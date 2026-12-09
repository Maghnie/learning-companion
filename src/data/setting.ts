// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useSyncExternalStore } from "react";

/** Listeners to call when a value changes, in the shape useSyncExternalStore wants. */
export function createEmitter() {
	const listeners = new Set<() => void>();
	return {
		subscribe(listener: () => void): () => void {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		emit(): void {
			for (const listener of listeners) listener();
		},
	};
}

export interface StoredSetting<T> {
	/** The saved value, else `fallback`. */
	get(): T;
	/** Saves `value`; null removes it, back to `fallback`. */
	set(value: T | null): void;
	/** False while the browser blocks storage: the value lasts for this tab only. */
	isSaved(): boolean;
	subscribe(listener: () => void): () => void;
}

/**
 * A primitive saved in this browser's localStorage under `key`. When storage
 * is blocked (some private modes, site-data policies) it is kept in memory
 * for this tab instead.
 *
 * @param parse - The value a stored text stands for, or null when it is not one.
 */
export function createStoredSetting<T extends string | number | boolean>(
	key: string,
	fallback: T,
	parse: (text: string) => T | null,
): StoredSetting<T> {
	const { subscribe, emit } = createEmitter();
	let tabValue: T | null = null;
	let blocked = false;
	const get = (): T => {
		try {
			const text = localStorage.getItem(key);
			blocked = false;
			return (text === null ? null : parse(text)) ?? fallback;
		} catch {
			blocked = true;
			return tabValue ?? fallback;
		}
	};
	return {
		get,
		set(value) {
			tabValue = value;
			try {
				if (value === null) localStorage.removeItem(key);
				else localStorage.setItem(key, String(value));
				blocked = false;
			} catch {
				blocked = true;
			}
			emit();
		},
		isSaved() {
			get();
			return !blocked;
		},
		subscribe,
	};
}

/** The setting's value, re-rendering when it changes. */
export function useSetting<T extends string | number | boolean>(
	setting: StoredSetting<T>,
): T {
	return useSyncExternalStore(setting.subscribe, setting.get);
}

/** Whether the setting outlives this tab, re-rendering when that changes. */
export function useIsSettingSaved<T extends string | number | boolean>(
	setting: StoredSetting<T>,
): boolean {
	return useSyncExternalStore(setting.subscribe, setting.isSaved);
}
