#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""
Generates the bridge export: a small synthetic export that hits every
scrubber bridge case. (The demo sample is `scripts/generate_sample_export.py`.)

The NDJSON files are fabricated, follow `export-schema.json`'s manifest and
the folder layout of a real Brilliant.org export, and cover every bridge
case: nested
`progress_data.problems`, a recommendation file, a `course_version_upgrade`
and a `started_course` event per course source, a `none` chapter, a
practice set whose problems span two chapters (conflict), and misses (a
course, a lesson and an answered event that cannot be matched). It also
keeps files and columns the scrubber must drop, as real exports have them:
`categories_categoryuserstate.json`, `stats_userprobleminteraction.json`,
non-allowlisted columns and nested keys.

Course bridge coverage:
  101 computer-science-fundamentals  via courses_courseuserrecommendation
  102 data-structures-algorithms     via a course_version_upgrade event
  103 logic-puzzles (chapter `none`) via started_ts <-> started_course
  104                                unresolved (no source); geometry-fundamentals
                                     events keep their slugs regardless

Outputs:
  - `fixtures/bridge_export/` (unzipped NDJSON files)
  - `fixtures/bridge_export.zip` (zip archive)
"""

import json
import shutil
import zipfile
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
FIXTURES_DIR = REPO_ROOT / "fixtures"
BRIDGE_EXPORT_DIR = FIXTURES_DIR / "bridge_export"
BRIDGE_ZIP_PATH = FIXTURES_DIR / "bridge_export.zip"


COURSES_DATA = [
    {
        "course_info_id": 101,
        "course_version_id": 1,
        "percent_complete": 100.0,
        "started_ts": "2026-05-01T09:00:00Z",
        "last_active_ts": "2026-06-15T16:30:00Z",
    },
    {
        "course_info_id": 102,
        "course_version_id": 1,
        "percent_complete": 60.0,
        "started_ts": "2026-06-16T10:00:00Z",
        "last_active_ts": "2026-08-01T14:20:00Z",
    },
    {
        "course_info_id": 103,
        "course_version_id": 2,
        "percent_complete": 15.0,
        "started_ts": "2026-08-02T11:00:00Z",
        "last_active_ts": "2026-08-20T18:45:00Z",
    },
    {
        "course_info_id": 104,
        "course_version_id": 1,
        "percent_complete": 0.0,
        "started_ts": "2026-08-21T10:00:00Z",
        "last_active_ts": "2026-08-21T10:05:00Z",
    },
]


def _problems(*entries: dict) -> dict:
    """progress_data as in the export; only the allowlisted keys survive scrubbing."""
    return {"attempts": len(entries), "problems": list(entries)}


LESSONS_DATA = [
    {
        "lesson_info_id": 201,
        "lesson_version_id": 1,
        "blocks_completed": 5,
        "blocks_total": 5,
        "completed_ts": "2026-05-01T09:40:00Z",
        "started_ts": "2026-05-01T09:10:00Z",
        "last_active_ts": "2026-05-01T09:40:00Z",
        "node_completed_ts": "2026-05-01T09:40:00Z",
        "progress_data": _problems(
            {
                "asset_id": "variable-types-challenge_Solvable",
                "block_num": 2,
                "difficulty": "basic",
                "state": "correct",
                "viewed_solution": False,
                "user_answer": "int, str",
            },
        ),
    },
    {
        "lesson_info_id": 202,
        "lesson_version_id": 1,
        "blocks_completed": 6,
        "blocks_total": 6,
        "completed_ts": "2026-05-03T14:45:00Z",
        "started_ts": "2026-05-03T14:00:00Z",
        "last_active_ts": "2026-05-03T14:45:00Z",
        "node_completed_ts": "2026-05-03T14:45:00Z",
        "progress_data": _problems(
            {"asset_id": "if-else-basics_Solvable", "state": "correct", "viewed_solution": False},
            {"asset_id": "loop-counting_Solvable", "state": "incorrect", "viewed_solution": True},
        ),
    },
    {
        "lesson_info_id": 203,
        "lesson_version_id": 1,
        "blocks_completed": 4,
        "blocks_total": 4,
        "completed_ts": "2026-06-17T11:30:00Z",
        "started_ts": "2026-06-17T11:00:00Z",
        "last_active_ts": "2026-06-17T11:30:00Z",
        "node_completed_ts": "2026-06-17T11:30:00Z",
        "progress_data": _problems(
            {
                "asset_id": "array-index-offset_Solvable",
                "state": "correct",
                "viewed_solution": False,
            },
        ),
    },
    {
        # Miss: its only problem was never answered, so no chapter is known.
        "lesson_info_id": 204,
        "lesson_version_id": 1,
        "blocks_completed": 2,
        "blocks_total": 8,
        "completed_ts": None,
        "started_ts": "2026-07-20T10:00:00Z",
        "last_active_ts": "2026-08-01T14:20:00Z",
        "node_completed_ts": None,
        "progress_data": _problems(
            {
                "asset_id": "linked-list-reversal_Solvable",
                "state": "unattempted",
                "viewed_solution": False,
            },
        ),
    },
    {
        "lesson_info_id": 205,
        "lesson_version_id": 2,
        "blocks_completed": 1,
        "blocks_total": 6,
        "completed_ts": None,
        "started_ts": "2026-08-02T11:00:00Z",
        "last_active_ts": "2026-08-20T18:45:00Z",
        "node_completed_ts": None,
        "progress_data": _problems(
            {
                "asset_id": "knights-and-knaves-1_Solvable",
                "state": "incorrect",
                "viewed_solution": True,
            },
        ),
    },
]

PRACTICE_DATA = [
    {
        # Conflict: two answered problems sit in control-flow, one in
        # basics-of-programming; the scrubber picks control-flow and warns.
        "practice_set_id": 301,
        "problems_completed": 10,
        "problems_total": 10,
        "best_score": 100,
        "completed_ts": "2026-05-10T15:30:00Z",
        "started_ts": "2026-05-10T15:00:00Z",
        "last_active_ts": "2026-05-10T15:30:00Z",
        "progress_data": _problems(
            {
                "problem_name": "practice-loops-1",
                "problem_num": 1,
                "state": "correct",
                "viewed_solution": False,
            },
            {
                "problem_name": "practice-loops-2",
                "problem_num": 2,
                "state": "correct",
                "viewed_solution": False,
            },
            {
                "problem_name": "practice-vars-1",
                "problem_num": 3,
                "state": "incorrect",
                "viewed_solution": True,
            },
        ),
    },
    {
        "practice_set_id": 302,
        "problems_completed": 10,
        "problems_total": 10,
        "best_score": 80,
        "completed_ts": "2026-06-25T16:40:00Z",
        "started_ts": "2026-06-25T16:00:00Z",
        "last_active_ts": "2026-06-25T16:40:00Z",
        "progress_data": _problems(
            {
                "problem_name": "arrays-practice-1",
                "problem_num": 1,
                "state": "correct",
                "viewed_solution": False,
            },
            # No problem_name: skipped by the bridge.
            {"problem_num": 2, "state": "correct", "viewed_solution": False},
        ),
    },
    {
        # Miss: its only problem was never answered, so no chapter is known.
        "practice_set_id": 303,
        "problems_completed": 3,
        "problems_total": 6,
        "best_score": 50,
        "completed_ts": None,
        "started_ts": "2026-08-15T12:00:00Z",
        "last_active_ts": "2026-08-15T12:20:00Z",
        "progress_data": _problems(
            {
                "problem_name": "sorting-practice-1",
                "problem_num": 1,
                "state": "unattempted",
                "viewed_solution": False,
            },
        ),
    },
]

# Only course_info_id, course_slug and course_name are allowlisted; the rest
# is shaped after the real file and must be dropped.
RECOMMENDATIONS_DATA = [
    {
        "course_info_id": 101,
        "course_slug": "computer-science-fundamentals",
        "course_name": "Computer Science Fundamentals",
        "generated_uuid": "6f1c2b9e-0000-4000-8000-000000000101",
        "image_url": "https://example.invalid/courses/cs-fundamentals.png",
        "recommended_content": {"lesson_slug": "variables-and-types"},
        "user_id": 10000001,
    },
    {
        # Recommended but never started: no Course node, so nothing links to it.
        "course_info_id": 199,
        "course_slug": "probability-fundamentals",
        "course_name": "Probability Fundamentals",
        "generated_uuid": "6f1c2b9e-0000-4000-8000-000000000199",
        "image_url": "https://example.invalid/courses/probability.png",
        "recommended_content": None,
        "user_id": 10000001,
    },
]

CATEGORIES_DATA = [
    {
        "category_info_id": 401,
        "category_version_id": 1,
        "level_number": 3,
        "assigned_ts": "2026-05-01T09:00:00Z",
        "last_updated_ts": "2026-08-10T14:00:00Z",
        "was_recommended": True,
    },
    {
        "category_info_id": 402,
        "category_version_id": 1,
        "level_number": 2,
        "assigned_ts": "2026-05-15T10:00:00Z",
        "last_updated_ts": "2026-08-12T11:00:00Z",
        "was_recommended": False,
    },
    {
        "category_info_id": 403,
        "category_version_id": 1,
        "level_number": 1,
        "assigned_ts": "2026-06-01T12:00:00Z",
        "last_updated_ts": "2026-08-18T09:30:00Z",
        "was_recommended": True,
    },
    {
        "category_info_id": 404,
        "category_version_id": 1,
        "level_number": 1,
        "assigned_ts": "2026-08-01T08:00:00Z",
        "last_updated_ts": "2026-08-01T08:00:00Z",
        "was_recommended": False,
    },
]

# Accuracy comes from answered_solvable events.
PROBLEMS_DATA = []

for i in range(1, 13):
    is_correct = i <= 10
    PROBLEMS_DATA.append(
        {
            "id": 5000 + i,
            "category_id": 401,
            "problem_id": 1000 + (i % 4),
            "problem_type": 1,
            "action": 1 if is_correct else 2,
            "ts": f"2026-05-{(i % 28) + 1:02d}T10:00:00Z",
        }
    )

for i in range(1, 8):
    is_correct = i <= 4
    PROBLEMS_DATA.append(
        {
            "id": 5012 + i,
            "category_id": 402,
            "problem_id": 2000 + (i % 3),
            "problem_type": 1,
            "action": 1 if is_correct else 2,
            "ts": f"2026-06-{(i % 28) + 1:02d}T11:00:00Z",
        }
    )

for i in range(1, 4):
    is_correct = i == 1
    PROBLEMS_DATA.append(
        {
            "id": 5019 + i,
            "category_id": 403,
            "problem_id": 3000 + i,
            "problem_type": 1,
            "action": 1 if is_correct else 2,
            "ts": f"2026-07-{(i % 28) + 1:02d}T12:00:00Z",
        }
    )


CS = ("computer-science-fundamentals", "Computer Science Fundamentals")
DSA = ("data-structures-algorithms", "Data Structures & Algorithms")
LOGIC = ("logic-puzzles", "Logic Puzzles")
GEOMETRY = ("geometry-fundamentals", "Geometry Fundamentals")


def _event(
    student_action_id: str,
    action: str,
    course: tuple[str, str],
    chapter_slug: str | None,
    content_slug: str | None,
    content_type: str | None,
    created_at: str,
    *,
    problem_name: str | None = None,
    answer_was_correct: bool | None = None,
    tries_made: int | None = None,
    course_id: int | None = None,
    learning_experience: str = "interactive",
) -> dict:
    course_slug, course_name = course
    return {
        "student_action_id": student_action_id,
        "action": action,
        "course_id": course_id,
        "course_name": course_name,
        "course_slug": course_slug,
        "chapter_slug": chapter_slug,
        "content_slug": content_slug,
        "content_type": content_type,
        "answer_was_correct": answer_was_correct,
        "created_at": created_at,
        "problem_name": problem_name,
        "learning_experience": learning_experience,
        "tries_made": tries_made,
        # Telemetry the scrubber drops
        "ip_address": "203.0.113.7",
        "ident": "sample-device-ident",
    }


def _answer(sa_id, course, chapter, content, created_at, problem_name, correct, **kw) -> dict:
    content_type = kw.pop("content_type", "lesson")
    return _event(
        sa_id,
        "answered_solvable",
        course,
        chapter,
        content,
        content_type,
        created_at,
        problem_name=problem_name,
        answer_was_correct=correct,
        **kw,
    )


STUDENT_ACTIONS_DATA = [
    # --- computer-science-fundamentals (101, resolved via recommendation)
    _event("sa_001", "started_course", CS, None, CS[0], "course", "2026-05-01T09:00:00Z"),
    _event(
        "sa_002",
        "started_chapter",
        CS,
        "basics-of-programming",
        "basics-of-programming",
        "chapter",
        "2026-05-01T09:05:00Z",
    ),
    _event(
        "sa_003",
        "started_lesson",
        CS,
        "basics-of-programming",
        "variables-and-types",
        "lesson",
        "2026-05-01T09:10:00Z",
    ),
    # viewed_solvable and advanced_to_next_step are dropped by the action allowlist
    _event(
        "sa_004",
        "viewed_solvable",
        CS,
        "basics-of-programming",
        "variables-and-types",
        "lesson",
        "2026-05-01T09:15:00Z",
        problem_name="variable-types-challenge",
        tries_made=0,
    ),
    _answer(
        "sa_005",
        CS,
        "basics-of-programming",
        "variables-and-types",
        "2026-05-01T09:20:00Z",
        "variable-types-challenge",
        True,
        tries_made=1,
    ),
    _event(
        "sa_006",
        "advanced_to_next_step",
        CS,
        "basics-of-programming",
        "variables-and-types",
        "lesson",
        "2026-05-01T09:25:00Z",
    ),
    _event(
        "sa_007",
        "finished_lesson",
        CS,
        "basics-of-programming",
        "variables-and-types",
        "lesson",
        "2026-05-01T09:40:00Z",
    ),
    _answer(
        "sa_010",
        CS,
        "control-flow",
        "conditionals-and-loops",
        "2026-05-03T14:10:00Z",
        "if-else-basics",
        True,
    ),
    _answer(
        "sa_011",
        CS,
        "control-flow",
        "conditionals-and-loops",
        "2026-05-03T14:20:00Z",
        "loop-counting",
        False,
    ),
    _answer(
        "sa_012",
        CS,
        "control-flow",
        "programming-basics-practice",
        "2026-05-10T15:05:00Z",
        "practice-loops-1",
        True,
        content_type="practice",
    ),
    _answer(
        "sa_013",
        CS,
        "control-flow",
        "programming-basics-practice",
        "2026-05-10T15:10:00Z",
        "practice-loops-2",
        True,
        content_type="practice",
    ),
    _answer(
        "sa_014",
        CS,
        "basics-of-programming",
        "programming-basics-practice",
        "2026-05-10T15:20:00Z",
        "practice-vars-1",
        False,
        content_type="practice",
    ),
    # --- data-structures-algorithms (102, resolved via course_version_upgrade)
    _event(
        "sa_020",
        "course_version_upgrade",
        DSA,
        None,
        None,
        None,
        "2026-06-16T09:59:00Z",
        course_id=102,
    ),
    _answer(
        "sa_021", DSA, "arrays", "array-basics", "2026-06-17T11:10:00Z", "array-index-offset", True
    ),
    _event(
        "sa_008",
        "started_practice",
        DSA,
        "arrays",
        "arrays-practice",
        "practice",
        "2026-06-25T16:00:00Z",
    ),
    _answer(
        "sa_022",
        DSA,
        "arrays",
        "arrays-practice",
        "2026-06-25T16:20:00Z",
        "arrays-practice-1",
        True,
        content_type="practice",
    ),
    _event(
        "sa_009",
        "finished_practice",
        DSA,
        "arrays",
        "arrays-practice",
        "practice",
        "2026-06-25T16:40:00Z",
    ),
    # --- logic-puzzles (103, resolved via started_ts; course has no chapters)
    _event(
        "sa_030", "started_course", LOGIC, "none", LOGIC[0], "course", "2026-08-02T11:00:00.400Z"
    ),
    _answer(
        "sa_031",
        LOGIC,
        "none",
        "knights-and-knaves",
        "2026-08-02T11:15:00Z",
        "knights-and-knaves-1",
        False,
    ),
    # Miss: a practice set with no progress row (learn_check_reward)
    _answer(
        "sa_032",
        LOGIC,
        "none",
        "bonus-puzzles",
        "2026-08-03T10:00:00Z",
        "bonus-puzzle-1",
        True,
        content_type="practice",
        learning_experience="learn_check_reward",
    ),
    # --- geometry-fundamentals: an answered event in a course with no known id
    # (104 has no recommendation, version upgrade or started_course), so its
    # chapter gets no PART_OF -> Course and the event matches no lesson.
    _answer(
        "sa_040", GEOMETRY, "angles", "angle-sums", "2026-08-21T10:03:00Z", "angle-sum-1", True
    ),
]


def write_ndjson(path: Path, data: list[dict]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        f.writelines(json.dumps(row, separators=(",", ":")) + "\n" for row in data)


def generate_export_bundle() -> None:
    if BRIDGE_EXPORT_DIR.exists():
        shutil.rmtree(BRIDGE_EXPORT_DIR)
    prod_dir = BRIDGE_EXPORT_DIR / "production"
    analytics_dir = BRIDGE_EXPORT_DIR / "analytics"

    write_ndjson(prod_dir / "courses_courseuserstate.json", COURSES_DATA)
    write_ndjson(prod_dir / "courses_lessonuserstate.json", LESSONS_DATA)
    write_ndjson(prod_dir / "practice_practiceuserstate.json", PRACTICE_DATA)
    write_ndjson(prod_dir / "courses_courseuserrecommendation.json", RECOMMENDATIONS_DATA)
    write_ndjson(prod_dir / "categories_categoryuserstate.json", CATEGORIES_DATA)
    write_ndjson(prod_dir / "stats_userprobleminteraction.json", PROBLEMS_DATA)
    write_ndjson(analytics_dir / "stg_events__student_action.json", STUDENT_ACTIONS_DATA)

    print(f"Wrote {BRIDGE_EXPORT_DIR}")

    # Sorted entries and a fixed timestamp keep the zip byte-stable across runs.
    with zipfile.ZipFile(BRIDGE_ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as zf:
        for file_path in sorted(p for p in BRIDGE_EXPORT_DIR.rglob("*") if p.is_file()):
            info = zipfile.ZipInfo(
                file_path.relative_to(BRIDGE_EXPORT_DIR).as_posix(),
                date_time=(2026, 8, 22, 17, 0, 0),
            )
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, file_path.read_bytes())

    print(f"Wrote {BRIDGE_ZIP_PATH}")


if __name__ == "__main__":
    generate_export_bundle()
