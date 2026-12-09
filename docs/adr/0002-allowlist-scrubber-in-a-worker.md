## Allowlist Scrubber in a Web Worker

### Status
Accepted

### Context
An export holds far more than the dashboard needs, including identifiers and telemetry: email addresses, IP addresses, user agents, payment ids. Parsing tens of megabytes on the main thread would also freeze the page.

### Decision
- An allowlist (`schemas/export-schema.json`) names the files that are read and, per file, the columns, nested keys and event actions that are kept. Every other file is skipped unread and every other column dropped; a denylist would miss whatever Brilliant adds next.
- The learner is identified only by a random token per tab session, never derived from the export.
- The scrubber runs in a Web Worker started when the app opens, so the page stays responsive and the worker's script is already loaded if the learner goes offline. It reads one listed file at a time and drops its text before the next.
- The Data page lists what was kept, and the scrubbed payload can be downloaded.

### Consequences
- **Easier:** Nothing outside the allowlist reaches the analytics or the page, and the allowlist is the one place to review; `pii-leak.test.ts` holds it to that.
- **More difficult:** A new analysis that needs another column means widening the allowlist on purpose. The worker adds a message protocol between the page and the pipeline.
