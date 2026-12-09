// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export interface HelpFaq {
	id: string;
	question: string;
	/** Paragraphs, rendered in order. */
	answer: string[];
	/** Optional external link shown under the answer. */
	link?: { label: string; href: string };
}

export const HELP_STRINGS = {
	PAGE_TITLE: "Help",
	PAGE_SUBTITLE:
		"Getting your Brilliant.org export into the app, and reading what it shows.",
	EXPAND_ALL: "Expand all",
	COLLAPSE_ALL: "Collapse all",
	STILL_STUCK_TITLE: "Still stuck?",
	STILL_STUCK_BODY:
		"Open an issue on the project's GitHub page and describe what you see. Please do not attach your real export: it contains personal data.",
	ISSUES_LINK_LABEL: "Report an issue",
	ISSUES_URL: "https://github.com/Maghnie/learning-companion/issues",

	FAQS: [
		{
			id: "get-export",
			question: "How do I get my Brilliant.org export?",
			answer: [
				'Sign in to Brilliant.org (not affiliated with this app) and open your account settings. Scroll down to the section titled "Export your data" and click "Start exporting your data".',
				"The export can take a few hours. Brilliant e-mails you when it is ready; download it and load it on the Data page.",
			],
			link: {
				label: "Open Brilliant account settings",
				href: "https://brilliant.org/settings/account/",
			},
		},
		{
			id: "which-file",
			question: "Which file do I load: the .zip or the files inside?",
			answer: [
				"Load the .zip as you received it, without unpacking it. You can also load individual .json files from inside it.",
				"The app reads only the files the dashboard needs (course progress, lesson and practice state, your answer history) and ignores the rest.",
			],
		},
		{
			id: "no-brilliant-account",
			question: "I do not have an export yet. Can I still try the app?",
			answer: [
				'Yes. On the Data page, choose "Try with synthetic sample data". It is generated, not a real person\'s records, and fills every view of the dashboard.',
			],
		},
		{
			id: "privacy",
			question: "Is my data uploaded anywhere?",
			answer: [
				"No. Your export is read, scrubbed and analyzed in your browser tab. Nothing is sent to a server, and the page's Content Security Policy keeps every request on the app's own origin.",
				"Nothing from your export is stored: reloading or closing the tab clears it. Only your theme, learning goal and font width are saved, in your browser's local storage.",
			],
		},
		{
			id: "scrubbed",
			question: "What does the scrubber remove?",
			answer: [
				"Everything outside an allowlist of columns. Your email, account name, IP address, location, payment details and browser telemetry are dropped, and your user ID is replaced with a random token for the session.",
				"The Data page shows what was kept and removed, and you can download the scrubbed data while the tab is open.",
			],
		},
		{
			id: "file-too-large",
			question: "Why does it say my file is too large?",
			answer: [
				"Each file is limited to 200 MB. Load the .zip rather than one huge file, and check the file is part of the export.",
				'If the app says the "export processor stopped unexpectedly", the export may be too large for your browser. Closing other tabs, or using a desktop browser, often helps.',
			],
		},
		{
			id: "malformed-or-no-files",
			question: 'I get "malformed JSON" or "no valid files" errors.',
			answer: [
				"The app accepts a .zip archive or .json files. Check the download finished and no other tool renamed or re-saved the archive.",
				"If you edited a file by hand, restore the original: the app expects valid JSON or newline-delimited JSON.",
			],
		},
		{
			id: "empty-dashboard",
			question: "The dashboard is empty or a course is missing.",
			answer: [
				"Check the course picker at the top: it may be scoped to a single course.",
				'Courses you have barely started appear in "barely started" instead of the level charts. The export only covers activity up to when Brilliant created it, so request a fresh one to include recent work.',
			],
		},
		{
			id: "not-matched",
			question: 'What does "Not matched to the course structure" mean?',
			answer: [
				"Some lessons, practice sets or answers could not be tied to a named course or level. They are still analyzed, and level accuracy is unaffected: every answer records its own course and level.",
			],
		},
		{
			id: "accuracy",
			question: "How is accuracy counted?",
			answer: [
				"Accuracy is the share of problems you got right on the first try. Trying a problem again, however often, neither raises nor lowers it, so persisting after a miss never counts against you.",
				'What you did after a miss has its own view: "What do I do after a wrong answer?". Counts of answers, as in the activity calendar, do include retries.',
			],
		},
		{
			id: "over-time",
			question: "How does the app tell whether I am getting better?",
			answer: [
				'"Am I getting better over time?" splits your problems into an earlier and a later half of the same size and compares their first-try accuracy. It only says one is higher when the difference is larger than chance would give.',
				'Levels usually get harder as a course goes on, so a dip can mean harder material rather than slipping. Pick one course to compare like with like, and look at the levels in "What could I work on next?": each shows its own earlier and later accuracy once it has enough problems.',
			],
		},
		{
			id: "thin-evidence",
			question: 'What is the "thin evidence" flag?',
			answer: [
				"A level with only a few problems cannot tell you much, so its accuracy is flagged. Treat it as a hint, not a verdict.",
				"An hour, weekday or day stands out only with at least 5 first tries and a 99% interval that excludes your average, so chance alone rarely flags one.",
			],
		},
		{
			id: "time-zone",
			question: "Which time zone are the times in?",
			answer: [
				"Your browser's. If you travel or change your computer's time zone, hours and days may shift.",
			],
		},
		{
			id: "reload-lost",
			question: "I reloaded and my data is gone.",
			answer: [
				"By design: nothing from your export is stored. Load it again. To remove it sooner, use Clear Data on the Data page or in Settings.",
			],
		},
		{
			id: "learning-goal",
			question: "How do I change my learning goal?",
			answer: [
				"Open Settings and choose a different goal. It decides what the dashboard shows first and is saved in your browser only.",
			],
		},
	] as HelpFaq[],
};
