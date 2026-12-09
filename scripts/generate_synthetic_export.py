#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""
Generates a synthetic export shaped like a real heavy one, for
`npm run measure:load` (scripts/measure-load.ts).

    python3 scripts/generate_synthetic_export.py <rows> <out.zip>

<rows> is the number of student-action events; a real heavy export has about
8,400. The shape follows such an export (4.4 MB zipped, 129 MB unzipped):

- `stg_events__student_action.json`: 144 columns per row (13 allowlisted, the
  rest mostly null), about 4.3 KB per row; about a third of the rows pass the
  scrubber's action filter.
- The five other manifest files, at the reference export's row counts.
- 49 files the manifest does not list, with the reference export's sizes,
  row counts and column counts (about 94 MB unzipped at 8,400 rows), scaled
  with <rows>. The scrubber never reads them.

All values are fabricated. The output is byte-stable for the same arguments.
"""

import json
import random
import sys
import zipfile
from pathlib import Path

REFERENCE_ROWS = 8_400
EVENT_COLUMNS = 144
COURSES = 35
CHAPTERS_PER_COURSE = 8
LESSONS = 239
PRACTICE_SETS = 171
RECOMMENDATIONS = 64
FALLBACK_RECOMMENDATIONS = 9
PROBLEMS_PER_LESSON = 6

# (action, weight). Allowlisted actions make up about a third of the rows.
ACTIONS = [
    ("answered_solvable", 20.4),
    ("started_lesson", 2.6),
    ("finished_lesson", 2.4),
    ("started_chapter", 1.5),
    ("started_practice", 1.5),
    ("finished_practice", 1.3),
    ("started_course", 0.4),
    ("course_version_upgrade", 0.1),
    ("advanced_to_next_step", 22.7),
    ("viewed_solvable", 21.0),
    ("viewed_block", 13.0),
    ("finished_block", 2.6),
    ("selected_lightweight_choice", 2.1),
    ("viewed_lesson_intro", 8.4),
]

# The reference export's unlisted files: (unzipped bytes, rows, columns).
UNLISTED_FILES = [
    (35_404_950, 6_753, 201), (23_719_234, 13_949, 23), (21_597_990, 3_755, 184),
    (7_042_983, 1_257, 194), (4_183_847, 894, 62), (2_166_349, 1_783, 33),
    (1_349_487, 628, 67), (1_039_056, 311, 34), (652_772, 476, 42),
    (290_904, 71, 14), (270_716, 1_043, 7), (260_683, 1_701, 7), (104_912, 439, 6),
    (94_569, 228, 10), (91_257, 117, 26), (86_240, 50, 14), (10_957, 61, 7),
    (7_638, 5, 19), (5_872, 3, 62), (4_384, 32, 5), (3_818, 3, 10), (3_440, 11, 10),
    (2_382, 1, 11), (2_046, 10, 6), (1_830, 8, 6), (1_685, 1, 51), (1_582, 7, 6),
    (1_186, 11, 4), (1_093, 1, 40), (1_066, 4, 8), (1_027, 1, 4), (622, 1, 7),
    (492, 2, 4), (460, 5, 4), (352, 1, 11), (341, 1, 9), (250, 2, 5), (217, 1, 8),
    (192, 1, 6), (181, 1, 7), (171, 1, 6), (171, 1, 6), (167, 1, 7), (165, 1, 4),
    (146, 1, 5), (144, 1, 5), (142, 1, 5), (114, 1, 5), (91, 1, 4),
]

FIXED_DATE = (2026, 10, 1, 12, 0, 0)


def format_timestamp(day: int, minute: int = 0) -> str:
    """A UTC timestamp `day` days and `minute` minutes after 2025-01-01."""
    month, day_of_month = divmod(day % 336, 28)
    hour, minute = divmod(minute % 1440, 60)
    return f"2025-{month + 1:02d}-{day_of_month + 1:02d}T{hour:02d}:{minute:02d}:00Z"


def to_ndjson(rows: list[dict]) -> bytes:
    return "".join(json.dumps(row, separators=(",", ":")) + "\n" for row in rows).encode()


def build_catalog(rng: random.Random) -> tuple[list[dict], list[dict]]:
    courses = [
        {"id": 3000 + i, "slug": f"synthetic-course-{i}", "name": f"Synthetic Course {i}"}
        for i in range(COURSES)
    ]
    lessons = []
    for i in range(LESSONS):
        course = courses[i % COURSES]
        chapter = f"chapter-{rng.randrange(CHAPTERS_PER_COURSE)}"
        slug = f"{course['slug']}-lesson-{i}"
        lessons.append({
            "id": 5000 + i,
            "course": course,
            "chapter": chapter,
            "slug": slug,
            "problems": [f"{slug}-problem-{p}" for p in range(PROBLEMS_PER_LESSON)],
        })
    return courses, lessons


def build_event_rows(rng: random.Random, rows: int, lessons: list[dict]) -> list[dict]:
    actions, weights = zip(*ACTIONS)
    filler = [f"synthetic_property_{i:03d}" for i in range(EVENT_COLUMNS - 15)]
    out = []
    for i in range(rows):
        lesson = rng.choice(lessons)
        action = rng.choices(actions, weights)[0]
        solvable = action in ("answered_solvable", "viewed_solvable")
        row = {
            "student_action_id": f"synthetic-{i:08d}-0000-4000-8000-000000000000",
            "action": action,
            "course_id": None,
            "course_name": lesson["course"]["name"],
            "course_slug": lesson["course"]["slug"],
            "chapter_slug": lesson["chapter"],
            "content_slug": lesson["slug"],
            "content_type": "lesson",
            "answer_was_correct": rng.random() < 0.7 if action == "answered_solvable" else None,
            "created_at": format_timestamp(i * 336 // max(rows, 1), i),
            "problem_name": rng.choice(lesson["problems"]) if solvable else None,
            "learning_experience": "interactive",
            "tries_made": 1 if solvable else None,
            "ip_address": "203.0.113.7",
            "ident": "synthetic-device-ident-0000000000",
        }
        row.update(dict.fromkeys(filler))
        row[filler[i % len(filler)]] = "synthetic"
        out.append(row)
    return out


def build_progress(rng: random.Random, problems: list[str]) -> dict:
    return {
        "attempts": 1,
        "problems": [
            {"asset_id": f"{p}_Solvable", "state": rng.choice(["correct", "incorrect"]),
             "viewed_solution": False}
            for p in problems
        ],
    }


def build_recommendation(course: dict, i: int, extra_columns: int) -> dict:
    return {
        "id": 200 + i, "user_id": 1, "course_info_id": course["id"],
        "course_slug": course["slug"], "course_name": course["name"],
        "generated_uuid": f"synthetic-{i:04d}", "image_url": "https://example.invalid/course.png",
        "recommended_content": None,
        **{f"synthetic_recommendation_property_{k}": None for k in range(extra_columns)},
    }


def build_listed_files(rng: random.Random, rows: int) -> dict[str, bytes]:
    courses, lessons = build_catalog(rng)
    course_states = [
        {"id": 100 + i, "user_id": 1, "course_info_id": c["id"], "course_version_id": 1,
         "percent_complete": rng.randrange(101), "started_ts": format_timestamp(i), "last_active_ts": format_timestamp(i + 30),
         "completed_ts": None, "is_hidden": False}
        for i, c in enumerate(courses)
    ]
    recommendations = [
        build_recommendation(courses[i % COURSES], i, 9) for i in range(RECOMMENDATIONS)
    ]
    fallback = [build_recommendation(courses[i], i, 3) for i in range(FALLBACK_RECOMMENDATIONS)]
    lesson_states = [
        {"id": 300 + i, "user_id": 1, "course_info_id": lesson["course"]["id"],
         "lesson_info_id": lesson["id"], "lesson_version_id": 1, "blocks_completed": 5,
         "blocks_total": 8, "completed_ts": format_timestamp(i + 1), "started_ts": format_timestamp(i),
         "last_active_ts": format_timestamp(i + 1), "node_completed_ts": format_timestamp(i + 1),
         "progress_data": build_progress(rng, lesson["problems"]),
         "content_hashes": {"synthetic": "0" * 32}, "lesson_state": {"synthetic": True},
         "deserialized_lesson_state": {"synthetic": True}}
        for i, lesson in enumerate(lessons)
    ]
    practice_states = [
        {"id": 400 + i, "user_id": 1, "course_info_id": lesson["course"]["id"],
         "practice_set_id": 7000 + i, "problems_completed": 4, "problems_total": 6,
         "best_score": 80, "completed_ts": format_timestamp(i + 2), "started_ts": format_timestamp(i),
         "last_active_ts": format_timestamp(i + 2), "progress_data": build_progress(rng, lesson["problems"])}
        for i, lesson in enumerate(rng.choices(lessons, k=PRACTICE_SETS))
    ]
    return {
        "data/analytics/stg_events__student_action.json": to_ndjson(build_event_rows(rng, rows, lessons)),
        "data/production/courses_courseuserstate.json": to_ndjson(course_states),
        "data/production/courses_courseuserrecommendation.json": to_ndjson(recommendations),
        "data/production/courses_courseuserrecommendationfallback.json": to_ndjson(fallback),
        "data/production/courses_lessonuserstate.json": to_ndjson(lesson_states),
        "data/production/practice_practiceuserstate.json": to_ndjson(practice_states),
    }


def build_unlisted_file(index: int, size: int, rows: int, columns: int) -> bytes:
    """`rows` NDJSON rows of `columns` keys, padded to `size` bytes. As in the
    reference export, about one value in five is a string and the rest null."""
    keys = [f"telemetry_{k:03d}" for k in range(columns - 2)]
    out = bytearray()
    for i in range(rows):
        row = {"event": f"synthetic_telemetry_{index}", "timestamp": format_timestamp(i // 50, i)}
        row.update({key: f"v{i % 97}" if k % 5 == 4 else None for k, key in enumerate(keys)})
        line = json.dumps(row, separators=(",", ":"))
        pad = (size - len(out)) // (rows - i) - len(line) - 1
        if keys and pad > 0:
            row[keys[0]] = "x" * pad
            line = json.dumps(row, separators=(",", ":"))
        out += (line + "\n").encode()
    return bytes(out)


def generate(rows: int, out: Path) -> None:
    rng = random.Random(rows)
    files = build_listed_files(rng, rows)
    scale = rows / REFERENCE_ROWS
    for i, (size, file_rows, columns) in enumerate(UNLISTED_FILES):
        files[f"data/analytics/stg_events__synthetic_unlisted_{i:02d}.json"] = build_unlisted_file(
            i, round(size * scale), max(1, round(file_rows * scale)), columns
        )

    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as zf:
        for name in sorted(files):
            info = zipfile.ZipInfo(name, date_time=FIXED_DATE)
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, files[name])

    unzipped = sum(len(b) for b in files.values())
    print(f"{out}: {len(files)} files, {unzipped / 2**20:.1f} MB unzipped, "
          f"{out.stat().st_size / 2**20:.1f} MB zipped")


if __name__ == "__main__":
    if len(sys.argv) != 3 or not sys.argv[1].isdigit():
        sys.exit("usage: generate_synthetic_export.py <rows> <out.zip>")
    generate(int(sys.argv[1]), Path(sys.argv[2]))
