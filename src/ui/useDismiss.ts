// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { type RefObject, useEffect } from "react";

/** While `active`, calls `onDismiss` on Escape or a press outside `ref`. */
export function useDismiss(
	ref: RefObject<HTMLElement | null>,
	active: boolean,
	onDismiss: () => void,
): void {
	useEffect(() => {
		if (!active) return;
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === "Escape") onDismiss();
		};
		const onPointerDown = (e: PointerEvent) => {
			if (!ref.current?.contains(e.target as Node)) onDismiss();
		};
		document.addEventListener("keydown", onKeyDown);
		document.addEventListener("pointerdown", onPointerDown);
		return () => {
			document.removeEventListener("keydown", onKeyDown);
			document.removeEventListener("pointerdown", onPointerDown);
		};
	}, [ref, active, onDismiss]);
}
