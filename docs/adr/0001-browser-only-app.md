## Browser-Only App

### Status
Accepted

### Context
A Brilliant.org export holds a learner's whole history, identifiers included. A dashboard of it needs no data from anyone else, and a learner should not have to trust a server with it. An export is also small enough for a browser: the heaviest one we have (4.4 MB zipped, 129 MB unzipped, 8,429 event rows) is read, scrubbed and analyzed in 0.8 s with a 260 MB peak (`npm run measure:load`).

### Decision
- The app is a static single-page app on Vercel. The export is loaded, scrubbed and analyzed in the browser; no request leaves the app's origin, and a Content Security Policy (`default-src 'self'`) enforces it.
- Nothing from the export is stored: it lives in the tab's memory, and a reload or close clears it, after a "Leave site?" warning. Only the theme, the learning goal (a fixed option, no free text), the font width and the clear-data warning choice are saved, in `localStorage`.
- No accounts and no content catalog: the export is the only source. Loading another export replaces the loaded data.

### Consequences
- **Easier:**
  - Privacy: the export never leaves the device, so there is no stored data to protect, delete on request or lose.
  - Running it: no database, no secrets, no backend deploys; the site works offline once loaded.
- **More difficult:**
  - Nothing persists: every visit starts by loading an export. A learner who wants to keep a scrubbed copy can download it from the Data page.
  - Every analysis runs on the learner's device, so its speed and memory limit what an export can hold; `npm run measure:load` tracks both.
  - Anything that needs a server (cross-device history, comparing learners, an assistant that reads the data) is out of reach.
