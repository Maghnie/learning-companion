// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useEffect, useId, useRef, useState } from "react";
import {
	getSkipDeleteWarning,
	setSkipDeleteWarning,
} from "../data/deleteWarning";
import { deleteExportData } from "../data/useAnalytics";
import { DELETE_MODAL_STRINGS } from "./delete-modal-strings";
import { SketchIcon } from "./icons/SketchIcon";

export interface DeleteConfirmModalProps {
	isOpen: boolean;
	onClose: () => void;
	onConfirm: () => void;
}

function DeleteConfirmModal({
	isOpen,
	onClose,
	onConfirm,
}: DeleteConfirmModalProps) {
	const modalRef = useRef<HTMLDivElement>(null);
	const triggeringElementRef = useRef<HTMLElement | null>(null);
	const titleId = useId();
	const dontAskId = useId();
	const cancelRef = useRef<HTMLButtonElement>(null);
	const [dontAskAgain, setDontAskAgain] = useState(false);

	useEffect(() => {
		if (!isOpen) setDontAskAgain(false);
	}, [isOpen]);

	useEffect(() => {
		if (isOpen) {
			triggeringElementRef.current = document.activeElement as HTMLElement;

			const handleKeyDown = (e: KeyboardEvent) => {
				if (e.key === "Escape") {
					onClose();
					return;
				}

				if (e.key === "Tab" && modalRef.current) {
					const focusables = modalRef.current.querySelectorAll<HTMLElement>(
						'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
					);
					if (focusables.length === 0) return;

					const first = focusables[0];
					const last = focusables[focusables.length - 1];

					if (e.shiftKey && document.activeElement === first) {
						e.preventDefault();
						last.focus();
					} else if (!e.shiftKey && document.activeElement === last) {
						e.preventDefault();
						first.focus();
					}
				}
			};

			window.addEventListener("keydown", handleKeyDown);

			// Focus Cancel, the safe choice, so a stray Enter deletes nothing.
			const timer = setTimeout(() => cancelRef.current?.focus(), 50);

			return () => {
				window.removeEventListener("keydown", handleKeyDown);
				clearTimeout(timer);
				if (triggeringElementRef.current) {
					triggeringElementRef.current.focus();
				}
			};
		}
	}, [isOpen, onClose]);

	if (!isOpen) return null;

	return (
		<div
			className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
			role="dialog"
			aria-modal="true"
			aria-labelledby={titleId}
			ref={modalRef}
		>
			<div className="bg-surface rounded-card border border-surface-border max-w-md w-full p-6 shadow-lg space-y-4">
				<div className="flex items-start justify-between gap-3">
					<h3 id={titleId} className="text-lg font-bold text-text-primary">
						{DELETE_MODAL_STRINGS.TITLE}
					</h3>
					<button
						type="button"
						onClick={onClose}
						aria-label={DELETE_MODAL_STRINGS.CLOSE_ARIA_LABEL}
						className="text-text-muted hover:text-text-primary transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary rounded-sm"
					>
						✕
					</button>
				</div>

				<div className="space-y-3 text-sm text-text-secondary">
					<p>{DELETE_MODAL_STRINGS.BODY_DESCRIPTION}</p>

					<label
						htmlFor={dontAskId}
						className="flex items-center gap-2 text-xs cursor-pointer"
					>
						<input
							id={dontAskId}
							type="checkbox"
							checked={dontAskAgain}
							onChange={(e) => setDontAskAgain(e.target.checked)}
							className="accent-primary"
						/>
						{DELETE_MODAL_STRINGS.DONT_ASK_AGAIN}
					</label>
				</div>

				<div className="flex items-center justify-end gap-3 pt-2 border-t border-surface-border">
					<button
						ref={cancelRef}
						type="button"
						onClick={onClose}
						className="px-4 py-2 border border-surface-border bg-surface text-text-secondary hover:text-text-primary text-sm font-medium rounded-button transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2"
					>
						{DELETE_MODAL_STRINGS.CANCEL_BUTTON}
					</button>
					<button
						type="button"
						onClick={() => {
							if (dontAskAgain) setSkipDeleteWarning(true);
							onConfirm();
						}}
						className="px-4 py-2 bg-status-error hover:bg-status-error/90 text-text-inverted text-sm font-medium rounded-button transition-colors focus:outline-hidden focus:ring-2 focus:ring-status-error focus:ring-offset-2 flex items-center gap-2"
					>
						<SketchIcon name="trash" className="w-4 h-4" />
						<span>{DELETE_MODAL_STRINGS.CONFIRM_BUTTON}</span>
					</button>
				</div>
			</div>
		</div>
	);
}

/**
 * Clearing the loaded data, asking first unless the learner chose not to be
 * asked again. Render `modal`; call `request` from the clear button.
 */
export function useClearData(onCleared: () => void) {
	const [isOpen, setIsOpen] = useState(false);
	const clear = () => {
		deleteExportData();
		setIsOpen(false);
		onCleared();
	};
	return {
		request: () => (getSkipDeleteWarning() ? clear() : setIsOpen(true)),
		modal: (
			<DeleteConfirmModal
				isOpen={isOpen}
				onClose={() => setIsOpen(false)}
				onConfirm={clear}
			/>
		),
	};
}
