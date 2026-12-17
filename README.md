# Learning Companion

[![CI](https://github.com/Maghnie/learning-companion/actions/workflows/ci.yml/badge.svg)](https://github.com/Maghnie/learning-companion/actions/workflows/ci.yml) [![Critical-Path E2E Test](https://github.com/Maghnie/learning-companion/actions/workflows/e2e-test.yml/badge.svg)](https://github.com/Maghnie/learning-companion/actions/workflows/e2e-test.yml) [![Security](https://github.com/Maghnie/learning-companion/actions/workflows/security.yml/badge.svg)](https://github.com/Maghnie/learning-companion/actions/workflows/security.yml) [![Mutation Testing](https://github.com/Maghnie/learning-companion/actions/workflows/mutation-testing.yml/badge.svg)](https://github.com/Maghnie/learning-companion/actions/workflows/mutation-testing.yml)

A tool to complement online microlearning platforms and support learner reflection. Currently supporting data exports from brilliant.org (unaffiliated).

<a href="https://learn.maghnie.com">
  <img src="docs/screenshots/learning-companion-charts-1.PNG" width="720"
       alt="A screenshot showing the dashboard. It's a heatmap calendar aiming to answer the question 'Do I do better on some days than others?', where the color of each box, i.e. day, is correlated with the average score achieved on that day.">
</a>


**→ Read** about my development process: 

> https://maghnie.com/blog/browser-only-brilliant-data-analyzer.html 

**→ Use** the tool: 

> https://learn.maghnie.com

## Questions addressed by the tool

- **How far have I come in each course?** A bar per enrolled course, plus how many you have barely started.
- **What could I work on next?** Levels you are still unsure of, levels to go deeper in, and ones that may be too easy by now. Each shows when you last answered it and, with enough problems, its earlier half against its later half, so a weak level that went better lately is marked.
- **Am I getting better over time?** Accuracy week by week (month by month over a long history) with its likely range, and your earlier half of problems against your later half. Later levels are usually harder, so the view says so rather than calling a dip a decline.
- **Does the time of day change how much I study, or how well?** Two 24-hour dials for one course: answers per hour, and accuracy per hour against your average in that course.
- **Do I do better on some days than others?** A calendar of each day's accuracy, and accuracy by weekday with its likely range.
- **What do I do after a wrong answer?** First-try misses solved later, retried, or left, and how often you opened a solution.
- **When did I study, and when did I take breaks?** Your activity, one square per day, with your longest break. No streaks.

Your learning goal decides what the dashboard shows first. Both calendars show the current year; a date range picks any other period. Accuracy is the share of problems you got right on the first try, so a retry never counts against you. An hour, weekday or day "stands out" only when it has at least 5 first tries and its 99% interval excludes your average, and the earlier and later halves differ only when a test at the same level says so, so chance alone rarely flags either. Times are in your browser's time zone.

## Private by design

- Your export is read, scrubbed and analyzed in your browser tab. Nothing is sent to a server; a Content Security Policy (`default-src 'self'`) keeps every request on the app's own origin.
- Nothing from your export is stored: reloading or closing the tab clears it.
- Only your settings (theme, learning goal, font width, whether to confirm before clearing) are saved, in your browser's `localStorage`.
- Before anything is analyzed, the scrubber keeps only the columns `schemas/export-schema.json` allows and replaces your identity with a random per-session token. The Data page shows what was kept, and you can download the scrubbed data while the tab is open.
  
## How it works

The learner gets their export from Brilliant.org themselves and loads it into the app in their browser. Everything after that runs in the browser tab: the app never contacts Brilliant.org, and the export never leaves the device.

```mermaid
%%{init: {"c4": {"c4ShapeMargin": 80}}}%%
C4Container
    title Container view: Learning Companion

    Person(learner, "Learner", "Studies on Brilliant.org and wants to reflect on their own learning")
    System_Ext(brilliant, "Brilliant.org", "Learning platform, not affiliated. On request, e-mails the learner a link to a copy of their data")

    System_Boundary(lc, "Learning Companion") {
        Container(static, "Static Content", "Vercel", "HTML, JavaScript, CSS, fonts and drawings")
        Container(spa, "Web App", "React and TypeScript", "The pages: load an export, read the dashboard, change settings")
        ContainerDb(settings, "Settings", "Browser localStorage", "Theme, learning goal, font width. Nothing from the export")
        Container(worker, "Scrubber", "Web Worker", "Keeps allowlisted columns only, pseudonymizes the learner")
        ContainerDb(memory, "Scrubbed Data", "Tab memory", "The scrubbed payload. Cleared on reload or close")
    }

    Rel(learner, brilliant, "Gets export.zip from", "e-mailed link")
    Rel(learner, static, "Loads the app from", "HTTPS")
    Rel(learner, spa, "Loads export.zip into", "web browser")
    Rel(static, spa, "Delivers")
    Rel(spa, settings, "Reads and writes")
    Rel(spa, worker, "Sends export.zip to", "postMessage")
    Rel(spa, memory, "Keeps the payload in")

    UpdateRelStyle(learner, brilliant, $offsetX="-50", $offsetY="-25")
    UpdateRelStyle(learner, static, $offsetX="-125", $offsetY="-50")
    UpdateRelStyle(learner, spa, $offsetX="20", $offsetY="-50")
    UpdateRelStyle(static, spa, $offsetY="-20")
    UpdateRelStyle(spa, settings, $offsetX="-15", $offsetY="-20")
    UpdateRelStyle(spa, worker, $offsetX="-125", $offsetY="-10")
    UpdateRelStyle(spa, memory, $offsetX="45")
    UpdateLayoutConfig($c4ShapeInRow="3", $c4BoundaryInRow="1")
```

In the code:

```
export.zip ──▶ Web Worker (src/data/pipeline.worker.ts)
               reads the listed files one at a time, scrubs them,
               builds a pseudonymized node/edge payload
          ──▶ in-memory store (src/data/store.ts); the Data page shows
              what was kept
          ──▶ analytics (src/data/analytics/), read by the pages
              through src/data/useAnalytics.ts
```

The app is a static React + TypeScript single-page app (Vite), deployed on Vercel. Architecture decisions are recorded in [docs/adr](docs/adr/README.md).

## Development

Requires Node.js 26 (see `.nvmrc`).

```bash
npm install
npm run dev        # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm run check` | Biome lint and format check |
| `npm test` | Unit tests (Vitest) |
| `npm run test:coverage` | Unit tests with V8 coverage; HTML report in `reports/coverage/` |
| `npm run test:mutation` | Mutation tests (Stryker) on `src/scrubber/` and `src/data/analytics/`; edits files in place while it runs, so don't commit mid-run |
| `npm run build` | Type check and production build |
| `npm run test:e2e` | End-to-end tests (Playwright) against `vite preview`, under the production security headers |
| `npm run measure:load -- <export.zip>` | Load time, memory and output hash in headless Chromium (macOS, Linux) |
| `npm run measure:payload -- <export.zip>` | Node/edge counts and course resolution for an export |

`python3 scripts/generate_synthetic_export.py <rows> <out.zip>` writes a synthetic export shaped like a real heavy one, for measuring; `scripts/generate_sample_export.py` regenerates the bundled demo sample (`public/sample_export.zip`), and `scripts/generate_bridge_export.py` the small bundle the scrubber tests use (`fixtures/bridge_export.zip`). Never commit a real export: `data/` is gitignored for local ones.

## Repository layout

```
.
├── src/        the app (React, Vite, TypeScript) and its unit tests
├── public/     static files served as-is, including the demo sample
├── e2e/        end-to-end tests (Playwright)
├── schemas/    export allowlist, payload JSON Schema
├── fixtures/   sample export and contract fixtures for the tests
├── scripts/    sample and synthetic export generators, measuring scripts
└── docs/       architecture decision records
```

## License

Unless noted below, this repository is licensed under the [MIT License](LICENSE). These parts are not covered by the MIT License:

- **Artwork:** the drawings, and every image cut or made from them (`src/assets/sketch/` except the `icon-*` files, `public/favicon.svg`, `public/favicon.png` and `public/og-image.jpg`), are by Najlaa Kamel Farhat (NKF) and licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Each file names her and the licence in its own metadata (EXIF Artist and Copyright, and XMP).
- **Icons:** the hand-drawn icons are by [dhtgicon on Flaticon](https://www.flaticon.com/authors/dhtgicon), used under Flaticon's licence with attribution.
- **Font:** [Lexend](https://www.lexend.com/), by Dr. Bonnie Shaver-Troup and Thomas Jockin, is used under the [SIL Open Font License 1.1](src/assets/fonts/Lexend-OFL.txt).
- **Exports:** a learner's export, and anything in it that comes from Brilliant.org (course names, lesson slugs, problem data), is not part of this repository and is not licensed by it.

Learning Companion is not affiliated with or endorsed by Brilliant.org; "Brilliant" is a trademark of its owner.
