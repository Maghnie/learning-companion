# Schemas (`schemas/`)

The contracts the app is built on, both used in the browser.

| File | What it is | Used by |
|---|---|---|
| `export-schema.json` | The allowlist: which Brilliant.org export files are read, and which columns, nested keys and event actions are kept. Every other file and column is dropped. | The scrubber (`src/scrubber/filter.ts`) and the file listing (`src/data/zipUtils.ts`) |
| `graph-payload-schema.json` | JSON Schema of the scrubbed node/edge payload; `schema-design.md` pins the per-type properties, ids and rules. | The scrubber's output (`toGraph.ts`), checked by `src/contracts.test.ts`; read by the analytics |

The schemas are used only by the app itself, so a breaking change needs no deprecation period: change the schema and the code reading it in one commit.
