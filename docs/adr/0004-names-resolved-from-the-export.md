## Names Resolved From the Export Alone

### Status
Accepted

### Context
The export does not pair ids with names consistently: user-state files carry numeric ids (`course_info_id`, `lesson_info_id`), event files carry slugs, and only some files carry a course's name. Brilliant offers no catalog the app could ask, and asking one would send the learner's course list off the device.

### Decision
- The scrubber builds resolution tables from every listed file before it emits a node (`src/scrubber/bridge.ts`): a lesson or practice set gets its chapter from the answered events of its problems; a course gets its slug from the recommendation files, then course upgrade events, then a `started_course` event within 2 s of its start time. A course's name comes from the events or the recommendations.
- What cannot be tied down is left out, never guessed, and counted in the payload's warnings. The pipeline never looks anything up.
- Chapter titles are derived from their slugs (`schemas/schema-design.md`), since the export has no chapter names.

### Consequences
- **Easier:** No network calls and no scraping; the payload is reproducible from the export alone.
- **More difficult:** A course no file names is shown by its slug or id, and content no event touches stays outside any chapter.
