// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ExternalLinkIcon } from "../../ui/icons/Icons";
import { HELP_STRINGS } from "./help-strings";

function setAllOpen(root: HTMLElement | null, open: boolean) {
	for (const el of root?.querySelectorAll("details") ?? []) el.open = open;
}

export function HelpPage() {
	const listRef = useRef<HTMLDivElement>(null);
	const { hash } = useLocation();

	// A link such as /help#get-export opens and scrolls to that question.
	useEffect(() => {
		const id = hash.slice(1);
		if (!id) return;
		const el = document.getElementById(id);
		if (el instanceof HTMLDetailsElement) {
			el.open = true;
			el.scrollIntoView?.({ block: "start" });
		}
	}, [hash]);

	const buttonClass =
		"px-3 py-1.5 rounded-button text-sm font-medium text-text-secondary hover:text-text-primary hover:bg-surface-muted transition-colors focus:outline-hidden focus:ring-2 focus:ring-primary focus:ring-offset-2";

	return (
		<div className="space-y-6 max-w-3xl mx-auto" data-testid="help-page">
			<header className="space-y-2">
				<h1 className="sketch-title text-3xl font-extrabold text-text-primary tracking-tight">
					{HELP_STRINGS.PAGE_TITLE}
				</h1>
				<p className="text-base text-text-secondary">
					{HELP_STRINGS.PAGE_SUBTITLE}
				</p>
			</header>

			<div className="flex gap-2">
				<button
					type="button"
					className={buttonClass}
					onClick={() => setAllOpen(listRef.current, true)}
				>
					{HELP_STRINGS.EXPAND_ALL}
				</button>
				<button
					type="button"
					className={buttonClass}
					onClick={() => setAllOpen(listRef.current, false)}
				>
					{HELP_STRINGS.COLLAPSE_ALL}
				</button>
			</div>

			<div ref={listRef} className="space-y-3">
				{HELP_STRINGS.FAQS.map((faq) => (
					<details
						key={faq.id}
						id={faq.id}
						className="group bg-surface border border-surface-border rounded-card shadow-sm scroll-mt-36 lg:scroll-mt-8"
					>
						<summary className="cursor-pointer list-none flex items-center justify-between gap-4 px-5 py-4 font-medium text-text-primary rounded-card focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary">
							<span>{faq.question}</span>
							<span
								aria-hidden="true"
								className="text-text-muted transition-transform group-open:rotate-180"
							>
								▾
							</span>
						</summary>
						<div className="px-5 pb-5 space-y-3 text-sm text-text-secondary leading-relaxed">
							{faq.answer.map((p) => (
								<p key={p}>{p}</p>
							))}
							{faq.link && (
								<p>
									<a
										href={faq.link.href}
										target="_blank"
										rel="noopener noreferrer"
										className="inline-flex items-center gap-1 font-medium text-primary hover:text-primary-hover underline"
									>
										{faq.link.label}
										<ExternalLinkIcon />
									</a>
								</p>
							)}
						</div>
					</details>
				))}
			</div>

			<section className="bg-surface border border-surface-border rounded-card p-5 space-y-2">
				<h2 className="font-semibold text-text-primary">
					{HELP_STRINGS.STILL_STUCK_TITLE}
				</h2>
				<p className="text-sm text-text-secondary">
					{HELP_STRINGS.STILL_STUCK_BODY}
				</p>
				<a
					href={HELP_STRINGS.ISSUES_URL}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:text-primary-hover underline"
				>
					{HELP_STRINGS.ISSUES_LINK_LABEL}
					<ExternalLinkIcon />
				</a>
			</section>
		</div>
	);
}
