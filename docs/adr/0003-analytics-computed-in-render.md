## Analytics Computed in Render

### Status
Accepted

### Context
The loaded export is in memory, in the same tab as the pages that show it. Each analysis is a single pass over one learner's events.

### Decision
- The in-memory store (`src/data/store.ts`) holds the scrubbed payload and an index built from it once per load (`src/data/analytics/learnerIndex.ts`). It notifies its subscribers when the data is loaded, replaced or cleared.
- Pages read the analytics through hooks (`src/data/useAnalytics.ts`) that subscribe with `useSyncExternalStore` and compute their result in the render that asks for it, memoized per loaded export and arguments.
- A hook returns `{ data, error }`: an analysis that throws shows that card's error message and leaves the rest of the page standing.
- The results are plain TypeScript objects from the index, with times as epoch milliseconds; the pages format them.

### Consequences
- **Easier:**
  - The dashboard renders complete on its first paint: no loading states and no cache to keep in step with the store.
  - Tests load a payload into the store and render.
- **More difficult:** Every analysis runs on the main thread during render. One that grows slow would have to move into the pipeline worker; `npm run measure:load` tracks the heaviest export.
