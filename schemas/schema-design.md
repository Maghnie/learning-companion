# Payload Design: Graph Payload 2.0.0

The scrubber (`src/scrubber/toGraph.ts`) produces, and the analytics (`src/data/analytics/learnerIndex.ts`) read, the node/edge payload described by `schemas/graph-payload-schema.json`. The JSON Schema fixes the envelope and the node/edge type enums; this file pins the per-type properties and id schemes.

Reference files:
- `fixtures/contracts/graph-payload-2.0.0.example.json`: a hand-written payload covering every case below.
- `fixtures/contracts/chapter-titles.json`: test vectors for the chapter title rule.
- `src/contracts.test.ts` keeps both files consistent with this section and with the JSON Schema.

### Nodes

A property marked *when resolved* is **omitted** (not `null`) when the scrubber could not resolve it; the scrubber never guesses.

| Node | Id | Properties |
|---|---|---|
| `User` | `User:<pseudonym_token>` | none |
| `Course` | `Course:<course_info_id>` | `course_info_id`, `course_version_id`; *(when resolved)* `slug`, `name`, `slug_source` (`recommendation` \| `version_upgrade` \| `started_ts_match`) |
| `Chapter` | `Chapter:<course_slug>/<chapter_slug>` | `course_slug`, `chapter_slug`, `title`, `is_default_chapter` |
| `Lesson` | `Lesson:<lesson_info_id>` | `lesson_info_id`, `lesson_version_id`; *(when resolved)* `content_slug`, `course_slug`, `chapter_slug` |
| `PracticeSet` | `PracticeSet:<practice_set_id>` | `practice_set_id`; *(when resolved)* `content_slug`, `course_slug`, `chapter_slug` |
| `StudentActionEvent` | `StudentActionEvent:<student_action_id>` | `student_action_id`, `action`, `course_slug`, `chapter_slug`, `content_slug`, `content_type`, `answer_was_correct`, `created_at`, `problem_name`, `learning_experience`, `tries_made`; *(when present in the row)* `course_id`, `course_name` |

- Chapter slugs are only unique within a course, so the composite id is mandatory (`chapter-1` and `none` occur in many courses).
- A `Chapter` node is emitted for every distinct (`course_slug`, `chapter_slug`) seen in allowlisted events, whether or not its course is resolved.
- `course_version_upgrade` rows feed the course bridge only and never become `StudentActionEvent` nodes.
- `finished_chapter` events are kept: they are the only record of which chapters (levels) the learner finished.

### Edges

Edge ids are `<EDGE_TYPE>:<source id>:<target id>`.

| Edge | From → To | Properties |
|---|---|---|
| `ENROLLED_IN` | User → Course | `percent_complete`, `started_ts`, `last_active_ts` |
| `COMPLETED` | User → Course | `last_active_ts` (emitted at `percent_complete >= 100`) |
| `ATTEMPTED` / `COMPLETED` | User → Lesson | `blocks_completed`, `blocks_total`, `started_ts`, `last_active_ts`, `problems_recorded`, `solutions_viewed` / `completed_ts`, `node_completed_ts` |
| `PRACTICED` / `COMPLETED` | User → PracticeSet | `problems_completed`, `problems_total`, `best_score`, `started_ts`, `last_active_ts`, `problems_recorded`, `solutions_viewed` / `completed_ts`, `best_score` |
| `ATTEMPTED` | User → StudentActionEvent | none |
| `PART_OF` | Chapter → Course, Lesson → Chapter, PracticeSet → Chapter | none |

`problems_recorded` and `solutions_viewed` are counts derived from the allowlisted `progress_data.problems` list: how many problems the row records, and how many have `viewed_solution: true`. They are absent when the row has no problem list. The problems themselves never reach the payload.

`PART_OF` always points child → parent and is emitted only when the parent is resolved. A Chapter is linked to the Course whose `slug` equals the chapter's `course_slug`; while that course is unresolved the Chapter has no `PART_OF` edge but keeps `course_slug`. `StudentActionEvent` gets no `PART_OF` edge: the analytics resolve its chapter from `course_slug` + `chapter_slug`.

### Chapter title rule

`title` is derived from `chapter_slug`; the export has no chapter names.

1. The literal slug `none` means "course has no chapters": `title = "General"`, `is_default_chapter = true`.
2. Any other slug: drop a trailing `-<digits>` (Brilliant appends it to tell slugs apart), unless the slug is exactly one of `chapter`, `level`, `part`, `unit`, `day`, `week`, `module`, `section`, `stage` followed by `-<digits>`, where the number is the name. Then split on `-`, upper-case the first character of each part (leave the rest unchanged), join with single spaces; `is_default_chapter = false`. Examples: `periodic-functions` → `Periodic Functions`, `chapter-1` → `Chapter 1`, `introduction-98` → `Introduction`, `vectors-in-2d` → `Vectors In 2d`.

Brilliant's app calls chapters *levels*; the dashboard says "level", the payload and the code keep "chapter".

### Warnings

`warnings` holds human-readable strings. Unresolved items are reported as **one aggregate line per kind**, never one line per row, e.g. `"5 lessons could not be matched to a chapter"`, `"1 course could not be matched to a slug"`, `"2 answered events could not be matched to a lesson or practice set"`. Bridge conflicts name the id and the candidates.
