// SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
// SPDX-License-Identifier: MIT

export const ABOUT_STRINGS = {
	PAGE_TITLE: "About",
	PAGE_SUBTITLE:
		"Learning Companion turns your Brilliant (unaffiliated) data export into a prompt for self-reflection. You might pick up ways to raise your scores, but the main aim is a clearer view of what lies behind them, and what that means beyond the Brilliant app.",

	LEARNING_GROUP_TITLE: "Learning design",
	LEARNING_GROUP_INTRO:
		"How the tool is meant to be used, the ideas from learning research behind it, and where those ideas are debated.",

	USE_TITLE: "How to get the most out of this tool",
	USE_INTRO:
		"The dashboard is a starting point for thinking. A loop that works well:",
	USE_STEPS: [
		{
			title: "Look",
			body: "Pick a view and see what it shows. Check how much evidence backs it: a pattern built on a handful of answers is mostly chance.",
		},
		{
			title: "Ask why",
			body: "Use the question at the end of the view. What was going on at the time: sleep, stress, the material, how rushed you were?",
		},
		{
			title: "Question the goal",
			body: "Instead of only asking how to get more right, ask whether this course, this time of day or this way of studying still serves what you want.",
		},
		{
			title: "Try something, then look again",
			body: "Treat what you notice as a hunch to test. Change one thing for a few weeks, notice how it goes on Brilliant and off it, then load a fresh export.",
		},
	],
	LOOP_REPEAT: "Repeat",
	LOOP_FIGURE_LABEL:
		"A loop of four steps: look, ask why, question the goal, try something, and back to look.",

	EXAMPLE_TITLE: "An example",
	EXAMPLE_INTRO:
		"Say the time-of-day dial for one of your courses looks like this (made-up data). Further out from the middle ring means more right than your average.",
	EXAMPLE_FIGURE_LABEL:
		"An example accuracy dial: two morning hours stand out above the average, the evening dips within chance, and the night hours are left blank.",
	EXAMPLE_NOTES: [
		{
			at: "morning",
			text: "08:00 to 10:00 stand out: even allowing for chance, you get more right here than on average.",
		},
		{
			at: "evening",
			text: "The evening dips, but no more than chance alone could give, so it is not called out.",
		},
		{
			at: "night",
			text: "Gaps are hours with fewer than 5 first tries: too few to say anything.",
		},
		{
			at: "average",
			text: "Your average in this course. Each hour is compared with it, not with 100%.",
		},
	],
	EXAMPLE_AFTER: [
		"A score-chasing response is to study only in the morning. A reflective one asks what is different about mornings, and whether they might also suit demanding work elsewhere in your life.",
		"The dial cannot answer that. You may pick easier lessons in the morning, or only study then on days you already feel sharp. And short puzzles are not the same as writing a report or learning an instrument. So try it as a small experiment: move one demanding task to the morning for a couple of weeks and see whether it feels different.",
	],

	PRINCIPLES_TITLE: "Principles this tool draws on",
	/** Text between == marks is highlighted, as with a marker. */
	PRINCIPLES: [
		{
			title: "Self-determined learning",
			body: "Heutagogy is an approach to learning in which the learner, rather than a teacher or course, decides what, how and why to learn, and learns how to learn along the way (Hase & Kenyon, 2000; Blaschke, 2012). Here you choose your own goal, and the dashboard shows what matters for it first. You can change it any time in Settings.",
		},
		{
			title: "Reflection and double-loop learning",
			body: "Heutagogy builds on double-loop learning, an idea from Argyris and Schön (1978). Single-loop learning adjusts what you do to reach a fixed goal. ==Beyond asking whether you are doing things right, double-loop learning asks whether you are doing the right things.== The questions on the home page and at the end of each view are intended to help you reflect on your goals.",
		},
		{
			title: "Accuracy is just a clue",
			body: "Getting things wrong is often part of learning well: practice that feels harder at the time can lead to better long-term learning, an idea known as ==desirable difficulties== (Bjork, 1994). And a number that becomes a target tends to stop telling you what it used to. That is why accuracy here is the share of problems you got right on the first try, so trying again after a miss never lowers it. It is also why the dashboard asks whether a level may be too easy, and shows no streaks.",
		},
		{
			title: "Learner agency and ownership of data",
			body: "A self-determined learner needs to trust the tools they use. Your export is analyzed only in your browser tab, and nothing from it is stored or sent anywhere, so the insight stays yours.",
		},
	],

	DATA_TITLE: "What your data can and cannot tell you",
	DATA_INTRO:
		"Your export records what you answered on Brilliant and when. That is useful, but narrow. Keep these in mind as you read the dashboard.",
	DATA_POINTS: [
		{
			title: "Correlation is not causation",
			body: "The dashboard shows what tends to happen together, not why. If you do better at some hour, the hour itself may not be the reason: what you study then, or why you chose to study then, can be.",
		},
		{
			title: "One narrow measure",
			body: "Another limitation of using accuracy as a measure of performance (see principle 3 above) is that it only shows how you did on these particular problems, which differ in difficulty by design. It does not directly measure what you understand, or how you will do at other tasks.",
		},
		{
			title: "Small numbers wobble",
			body: "With few problems, accuracy swings a lot by chance. So an hour, weekday or day only stands out when it has at least 5 first tries and the range of plausible values for its accuracy (a 99% Wilson interval) lies entirely above or below your average. Even so, with so many hours and days compared, the odd one can still stand out by chance.",
		},
		{
			title: "You hold the context",
			body: "The export knows nothing about your sleep, workload or mood. That is what the reflection questions ask about, and only you can answer them.",
		},
	],

	DEBATE_TITLE: "Debate and limits",
	DEBATE_INTRO:
		"Heutagogy is not settled science. These are the main criticisms, and how they apply here.",
	DEBATE: [
		{
			criticism: "Learners may need guidance first",
			detail:
				"Canning (2010) places heutagogy at the end of a progression from pedagogy to andragogy to heutagogy, where more mature learners need less control from a teacher. Kirschner, Sweller and Clark (2006) argue more broadly that minimal guidance works poorly for novices.",
			response:
				"Largely not a concern here. The tool is for experienced, self-motivated learners and does no teaching, so there is no instruction to leave unguided. Brilliant's own courses still provide the guided practice.",
		},
		{
			criticism: "Little rigorous evidence",
			detail:
				"Agonács and Matos (2019) reviewed the published literature for empirical evidence on putting heutagogy into practice, and found gaps, such as few quantitative and longitudinal studies.",
			response:
				"Still applies. I draw on heutagogy for design ideas; I haven't tested whether this tool improves anyone's learning.",
		},
		{
			criticism: "Rooted in complexity theory",
			detail:
				"Hase and Kenyon (2007) present heutagogy as grounded in complexity theory, and it is not always clear how that theory translates into specific practices.",
			response:
				"I didn't explicitly consider the complexity framing. I use only the practical ideas of learner choice, reflection and agency.",
		},
	],
	DEBATE_RESPONSE_LABEL: "For this tool",

	REFERENCES_TITLE: "References",
	REFERENCES: [
		{
			text: "Agonács, N., & Matos, J. F. (2019). Heutagogy and self-determined learning: A review of the published literature on the application and implementation of the theory. Open Learning, 34(3), 223–240.",
		},
		{
			text: "Argyris, C., & Schön, D. A. (1978). Organizational learning: A theory of action perspective. Addison-Wesley.",
		},
		{
			text: "Bjork, R. A. (1994). Memory and metamemory considerations in the training of human beings. In J. Metcalfe & A. P. Shimamura (Eds.), Metacognition: Knowing about knowing (pp. 185–205). MIT Press.",
		},
		{
			text: "Blaschke, L. M. (2012). Heutagogy and lifelong learning: A review of heutagogical practice and self-determined learning. The International Review of Research in Open and Distributed Learning, 13(1), 56–71.",
			doi: "https://doi.org/10.19173/irrodl.v13i1.1076",
		},
		{
			text: "Canning, N. (2010). Playing with heutagogy: Exploring strategies to empower mature learners in higher education. Journal of Further and Higher Education, 34(1), 59–71.",
			doi: "https://doi.org/10.1080/03098770903477102",
		},
		{
			text: "Hase, S., & Kenyon, C. (2000). From andragogy to heutagogy. ultiBASE In-Site, December 2000.",
		},
		{
			text: "Hase, S., & Kenyon, C. (2007). Heutagogy: A child of complexity theory. Complicity: An International Journal of Complexity and Education, 4(1), 111–118.",
			doi: "https://doi.org/10.29173/cmplct8766",
		},
		{
			text: "Kirschner, P. A., Sweller, J., & Clark, R. E. (2006). Why minimal guidance during instruction does not work. Educational Psychologist, 41(2), 75–86.",
		},
	],
	VISUAL_GROUP_TITLE: "Visual design",
	VISUAL_GROUP_INTRO: "Why the app looks and reads the way it does.",
	BALLOON_TITLE: "Why a hot-air balloon",
	BALLOON_BODY:
		"The balloon's bands are filled with numbers, operators and shapes, the stuff of what you learn on Brilliant. And a balloon gives you the view from above: high enough to see the whole route you have travelled, not only the next step, which is what reflecting on your learning is about.",
	FONT_TITLE: "Why Lexend",
	FONT_BODY_BEFORE:
		"The app is set in Lexend, a typeface designed to make reading easier, created by Dr. Bonnie Shaver-Troup and Thomas Jockin of the Lexend Project and used here under the SIL Open Font License. Its adjustable width powers the font width setting, and I'm grateful to its creators: ",
	FONT_LINK_LABEL: "lexend.com",
	FONT_LINK_URL: "https://www.lexend.com",
	ICONS_TITLE: "The icons",
	ICONS_BODY_BEFORE:
		"The hand-drawn icons, from the menu tray to the bulb and moon of the light and dark modes, are by ",
	ICONS_LINK_LABEL: "dhtgicon on Flaticon",
	ICONS_LINK_URL: "https://www.flaticon.com/authors/dhtgicon",
	ICONS_BODY_AFTER:
		". Their rough pencil-like strokes sit well beside the coloured-pencil drawings.",
	DRAWINGS_TITLE: "The drawings",
	DRAWINGS_BODY_BEFORE:
		"The balloon, the tree and every ribbon, sprig and texture cut from them are coloured-pencil drawings by Najlaa Kamel Farhat, licensed under ",
	DRAWINGS_LINK_LABEL: "CC BY-SA 4.0",
	DRAWINGS_LINK_URL: "https://creativecommons.org/licenses/by-sa/4.0/",
	DRAWINGS_BODY_AFTER:
		". You may share and adapt them if you credit her and share your version under the same licence.",

	DISCLAIMER:
		"Learning Companion is an independent project. It is not affiliated with or endorsed by Brilliant or by the authors cited above.",
} as const;
