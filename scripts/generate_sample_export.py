#!/usr/bin/env python3
# SPDX-FileCopyrightText: 2026 Marwa Maghnie contact@maghnie.com
# SPDX-License-Identifier: MIT

"""
Generates the demo sample export behind "Try with synthetic sample data".

It fabricates one learner's year (2026) so every dashboard view has
something to show. Nothing here is real; every number comes from a seeded
simulation, so the output is byte-stable.

The story, in the learner's local time (Asia/Beirut, UTC+2/+3):

  Jan 4 - Feb 19   Computer Science Fundamentals. A new-year push: nearly
                   every evening, often past midnight. Finished, but recursion
                   never clicked, and the 23:00-02:00 sessions are sloppy.
  Feb 20 - Mar 19  A four-week break (exams). Then a lesson opened, not answered.
  Mar 22 - Jun 14  Probability, switched to early mornings and Saturdays.
                   Sharp in the morning; conditional probability is the wall:
                   they stop retrying. Fades out before Bayes' rule is done.
  Jun 15 - Jul 10  A summer break.
  Jul 13 - Nov 1  Data Structures & Algorithms, weekends and evenings, still
                   going. Hash tables are shaky; trees just started, badly at
                   first and better by the week.
  Apr - Oct        Logic Puzzles at lunchtime: near-perfect, maybe too easy.
  Oct 22 - 26      A Geometry Fundamentals taster, and a Neural Networks course
                   enrolled in but never opened.

What each dashboard view gets (see src/scrubber/demoSample.test.ts):

  - course progress: complete, in progress, barely started, not started
  - level accuracy: high, medium and thin evidence
  - what to work on: weak levels, solid levels, comfort-zone levels, and a
    weak level that went better lately
  - over time: each course starts easy and gets harder; the flat course stays flat
  - time of day: a night-owl course, a morning course, a flat course
  - day and weekday: planted rough and perfect days, a weak Monday, a strong Saturday
  - after a wrong answer: persistence in one course, giving up in another
  - activity: a streak, two long breaks, days that only opened content

Output: `public/sample_export.zip`, what the app loads and what the tests
read.

The small bundle that exercises the scrubber's bridge cases is
`scripts/generate_bridge_export.py`.
"""

import datetime as dt
import json
import random
import zipfile
from pathlib import Path
from zoneinfo import ZoneInfo

REPO_ROOT = Path(__file__).resolve().parent.parent
SAMPLE_ZIP_PATH = REPO_ROOT / "public" / "sample_export.zip"

# Picked by scoring seeds against the demo criteria in demoSample.test.ts
# (strong, readable patterns in every view); the simulation is otherwise random.
SEED = "seed-270"
LOCAL = ZoneInfo("Asia/Beirut")
UTC = dt.timezone.utc

CHUNK_SIZE = 5  # problems per sitting-sized piece of a lesson
RETRY_BOOST = 0.22  # a second look helps

# -----------------------------------------------------------------------------
# Effects on the chance of a right answer, in points of probability. Both are
# the learner's own habits and apply to every course, scaled per course below.
# -----------------------------------------------------------------------------

HOUR_EFFECT = {
    0: -0.14, 1: -0.20, 2: -0.24, 3: -0.24, 4: -0.20, 5: -0.08,
    6: 0.06, 7: 0.11, 8: 0.11, 9: 0.08, 10: 0.04, 11: 0.02,
    12: 0.0, 13: 0.0, 14: -0.01, 15: 0.0, 16: 0.01, 17: 0.0,
    18: -0.01, 19: 0.0, 20: -0.02, 21: -0.04, 22: -0.08, 23: -0.13,
}  # fmt: skip

# Monday = 1 ... Sunday = 7
WEEKDAY_EFFECT = {1: -0.14, 2: -0.03, 3: 0.0, 4: 0.01, 5: -0.06, 6: 0.12, 7: 0.08}


# -----------------------------------------------------------------------------
# The catalogue: courses, their chapters, and what is in them
# -----------------------------------------------------------------------------


def lessons(*topics: str, size: int = 15) -> list[dict]:
    return [{"slug": t, "size": size} for t in topics]


COURSES = [
    {
        "id": 101,
        "version": 1,
        "slug": "computer-science-fundamentals",
        "name": "Computer Science Fundamentals",
        "percent": 100.0,
        "window": ("2026-01-04", "2026-02-19"),
        "skip": [],
        # 36 active days of 47: a streak
        "chunks_per_day": 1.8,
        "density": (1.0, 1.0),
        "weekday_weight": {1: 1.0, 2: 1.0, 3: 1.0, 4: 1.0, 5: 0.7, 6: 0.8, 7: 1.5},
        "hours": {13: 0.4, 14: 0.8, 15: 0.8, 16: 0.6, 17: 0.4, 19: 1, 20: 2, 21: 3, 22: 3.5, 23: 3, 0: 1.5},
        "weekend_hours": {8: 1.5, 9: 1.5, 10: 1, 14: 2, 15: 2, 16: 1, 21: 2, 22: 2, 23: 1.5},
        "hour_scale": 1.5,
        "weekday_scale": 1.0,
        "current": ("recursion", 100),
        "chapters": [
            {"slug": "basics-of-programming", "target": 0.97, "grit": 0.8,
             "lessons": lessons("variables-and-types", "expressions-and-operators", "strings-and-text", "reading-input", "debugging-basics"),
             "practice": "programming-basics-practice", "finished": True},
            {"slug": "control-flow", "target": 0.84, "grit": 0.85,
             "lessons": lessons("conditionals", "boolean-logic", "for-loops", "while-loops", "nested-loops", "loop-patterns"),
             "practice": "control-flow-practice", "finished": True},
            {"slug": "functions", "target": 0.74, "grit": 0.8,
             "lessons": lessons("defining-functions", "parameters-and-returns", "scope", "higher-order-functions", "composition"),
             "practice": "functions-practice", "finished": True},
            # Finished, never mastered, and they kept fighting it.
            {"slug": "recursion", "target": 0.57, "grit": 0.88,
             "lessons": lessons("base-cases", "call-stack", "tracing-recursion", "divide-and-conquer", "recursive-structures", "memoization"),
             "practice": "recursion-practice", "finished": True},
        ],
    },
    {
        "id": 102,
        "version": 1,
        "slug": "probability",
        "name": "Probability",
        "percent": 68.0,
        "window": ("2026-03-22", "2026-06-14"),
        "skip": [("2026-04-12", "2026-04-26")],
        "chunks_per_day": 1.6,
        "density": (1.9, 0.35),  # keen at first, fading out
        "weekday_weight": {1: 0.5, 2: 1.0, 3: 1.0, 4: 1.0, 5: 0.8, 6: 1.6, 7: 1.2},
        "hours": {6: 1.5, 7: 3.5, 8: 3.5, 9: 1, 12: 1.6, 13: 1.4, 18: 0.7, 19: 0.8, 22: 0.3},
        "weekend_hours": {8: 2, 9: 3, 10: 3, 11: 1.5},
        "hour_scale": 2.0,
        "weekday_scale": 1.0,
        "current": ("bayes-rule", 35),
        "chapters": [
            {"slug": "counting-principles", "target": 0.89, "grit": 0.8,
             "lessons": lessons("addition-multiplication", "permutations", "combinations", "stars-and-bars", "counting-with-restrictions"),
             "practice": "counting-practice", "finished": True},
            {"slug": "events-and-sample-spaces", "target": 0.91, "grit": 0.8,
             "lessons": lessons("sample-spaces", "event-probabilities", "complements", "unions-and-intersections"),
             "practice": "events-practice", "finished": True},
            # The wall: low accuracy, and they stop trying.
            {"slug": "conditional-probability", "target": 0.55, "grit": 0.4,
             "lessons": lessons("conditioning", "independence", "tree-diagrams", "law-of-total-probability", "simpsons-paradox"),
             "practice": "conditional-practice", "finished": True},
            {"slug": "bayes-rule", "target": 0.62, "grit": 0.5,
             "lessons": lessons("false-positives", "bayes-formula", "updating-beliefs"),
             "practice": None, "finished": False},
        ],
    },
    {
        "id": 103,
        "version": 2,
        "slug": "data-structures-algorithms",
        "name": "Data Structures & Algorithms",
        "percent": 55.0,
        "window": ("2026-07-13", "2026-11-01"),
        "skip": [("2026-08-14", "2026-08-27")],
        "chunks_per_day": 1.4,
        "density": (0.6, 1.5),  # a slow restart, then momentum
        "weekday_weight": {1: 0.5, 2: 0.7, 3: 0.8, 4: 0.8, 5: 0.5, 6: 2.2, 7: 2.0},
        "hours": {7: 0.5, 8: 0.8, 12: 0.5, 18: 2, 19: 3, 20: 3, 21: 2, 22: 1},
        "weekend_hours": {10: 2, 11: 2, 15: 2, 16: 2, 20: 1},
        "hour_scale": 1.6,
        "weekday_scale": 1.0,
        "current": ("trees", 25),
        "chapters": [
            {"slug": "arrays-and-lists", "target": 0.87, "grit": 0.8,
             "lessons": lessons("indexing", "dynamic-arrays", "linked-lists", "stacks-and-queues", "two-pointers"),
             "practice": "arrays-practice", "finished": True},
            {"slug": "sorting", "target": 0.79, "grit": 0.75,
             "lessons": lessons("bubble-and-selection", "insertion-sort", "merge-sort", "quicksort", "complexity-of-sorting"),
             "practice": "sorting-practice", "finished": True},
            {"slug": "hash-tables", "target": 0.66, "grit": 0.6,
             "lessons": lessons("hash-functions", "collisions", "chaining-and-probing", "hash-map-patterns"),
             "practice": "hash-tables-practice", "finished": True},
            # A rough start that is already turning: better lately.
            {"slug": "trees", "target": 0.50, "grit": 0.55, "improves": 0.9,
             "lessons": lessons("tree-terminology", "binary-trees"),
             "practice": None, "finished": False, "stop_after": 24},
        ],
    },
    {
        # No chapters at all: Brilliant's `none` chapter. Lunch-break palate cleanser.
        "id": 104,
        "version": 1,
        "slug": "logic-puzzles",
        "name": "Logic Puzzles",
        "percent": 40.0,
        "fixed_days": [
            "2026-04-08", "2026-04-29", "2026-05-06", "2026-05-27",
            "2026-08-11", "2026-09-01", "2026-09-15", "2026-10-06",
        ],  # fmt: skip
        "hours": {13: 3, 12: 1, 14: 1},
        "weekend_hours": {13: 1},
        "hour_scale": 0.0,  # a flat course: the time of day changes nothing
        "weekday_scale": 0.0,
        "current": None,
        "chapters": [
            {"slug": "none", "target": 0.97, "grit": 0.9,
             "lessons": lessons("knights-and-knaves", "truth-tables", "grid-puzzles", "river-crossings", "liars-and-truth-tellers", "cryptarithms", "set-puzzles", "weighing-coins", size=8),
             "practice": None, "finished": False},
        ],
    },
    {
        # A taster: three days, barely started.
        "id": 105,
        "version": 1,
        "slug": "geometry-fundamentals",
        "name": "Geometry Fundamentals",
        "percent": 6.0,
        "fixed_days": ["2026-10-22", "2026-10-26"],
        "hours": {20: 1},
        "weekend_hours": {20: 1},
        "hour_scale": 0.5,
        "weekday_scale": 0.0,
        "current": ("angles-and-lines", 18),
        "chapters": [
            {"slug": "angles-and-lines", "target": 0.56, "grit": 0.5,
             "lessons": lessons("angle-basics"), "practice": None, "finished": False, "stop_after": 7},
            {"slug": "triangles", "target": 0.5, "grit": 0.0,
             "lessons": lessons("triangle-sums"), "practice": None, "finished": False, "stop_after": 3},
        ],
    },
]

# Enrolled in, never opened.
NEURAL_NETWORKS = {
    "id": 106,
    "slug": "introduction-to-neural-networks",
    "name": "Introduction to Neural Networks",
    "started": "2026-10-30T20:15:00",
}

# Days on which a lesson was opened and then left: opened content, no answers.
# (course slug, local date, lesson slug)
PEEKS = [
    ("probability", "2026-03-20", "addition-multiplication"),
    ("probability", "2026-04-19", "conditioning"),
    ("data-structures-algorithms", "2026-07-11", "indexing"),
    ("data-structures-algorithms", "2026-09-03", "tree-terminology"),
    ("computer-science-fundamentals", "auto", "base-cases"),  # a quiet day mid-streak
    ("introduction-to-neural-networks", "2026-10-30", None),
]

# Days whose answers are forced to a chance of being right: rough days and
# perfect ones. Each belongs to a chapter, so a rough day lands in a hard
# chapter and a perfect one in an easy chapter, and the date is found from the
# weekdays given, inside the weeks the learner spent in that chapter.
# (course slug, chapter slug, chance, chunks, weekdays, what happened)
PLANTED_SPECS = [
    ("computer-science-fundamentals", "recursion", 0.30, 5, (1,), "exam stress"),
    ("computer-science-fundamentals", "control-flow", 0.93, 9, (7,), "a Sunday binge, nailed it"),
    ("computer-science-fundamentals", "basics-of-programming", 0.99, 5, (6,), "a perfect Saturday"),
    ("probability", "conditional-probability", 0.32, 5, (1,), "a Monday, wrecked"),
    ("probability", "bayes-rule", 0.36, 4, (5,), "a Friday, wrecked"),
    ("probability", "counting-principles", 0.99, 5, (6,), "a perfect Saturday"),
    ("data-structures-algorithms", "hash-tables", 0.30, 4, (5,), "a Friday, wrecked"),
    ("data-structures-algorithms", "sorting", 0.95, 8, (6,), "a Saturday marathon"),
    ("data-structures-algorithms", "arrays-and-lists", 0.99, 5, (7,), "a perfect Sunday"),
]

# Filled in while planning: local date -> (chance, chunks, note).
PLANTED_DAYS: dict[str, tuple] = {}

PROBLEM_KINDS = [
    "warm-up", "trace", "predict", "spot-the-bug", "challenge", "fill-in",
    "puzzle", "explain", "match", "estimate",
]  # fmt: skip

DAY_COUNT_DISTRIBUTION = [(1, 0.42), (2, 0.34), (3, 0.17), (4, 0.07)]


# -----------------------------------------------------------------------------
# Small helpers
# -----------------------------------------------------------------------------


def rng_for(*parts: object) -> random.Random:
    """A random stream of its own, so one change never reshuffles another."""
    return random.Random("/".join([SEED, *map(str, parts)]))


def to_date(text: str) -> dt.date:
    return dt.date.fromisoformat(text)


def weighted_choice(rng: random.Random, weights: dict) -> object:
    keys = list(weights)
    return rng.choices(keys, weights=[weights[k] for k in keys])[0]


def utc_text(local: dt.datetime) -> str:
    return local.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def clamp(x: float, low: float, high: float) -> float:
    return max(low, min(high, x))


def local_at(day: dt.date, hour: int, minute: int = 0, second: int = 0) -> dt.datetime:
    return dt.datetime(day.year, day.month, day.day, hour, minute, second, tzinfo=LOCAL)


# -----------------------------------------------------------------------------
# Planning: which chunks of which lessons happen on which days, and when
# -----------------------------------------------------------------------------


def build_units(course: dict) -> list[dict]:
    """Lessons and practice sets in the order the learner meets them. A chapter
    with `stop_after` is cut short after that many problems."""
    units = []
    for chapter in course["chapters"]:
        pieces = [
            {"kind": "lesson", "slug": lesson["slug"], "size": lesson["size"]}
            for lesson in chapter["lessons"]
        ]
        if chapter["practice"]:
            pieces.append({"kind": "practice", "slug": chapter["practice"], "size": 15})
        left = chapter.get("stop_after")
        kept = []
        for piece in pieces:
            take = piece["size"] if left is None else min(piece["size"], left)
            if left is not None:
                left -= take
            if take > 0:
                kept.append({**piece, "answered": take})
        for piece in kept:
            piece["course"] = course
            piece["chapter"] = chapter
            piece["last_in_chapter"] = piece is kept[-1]
            piece["problems"] = [
                f"{piece['slug']}-{PROBLEM_KINDS[i % len(PROBLEM_KINDS)]}-{i + 1}"
                for i in range(piece["size"])
            ]
        units.extend(kept)
    return units


def build_chunks(units: list[dict]) -> list[dict]:
    """Pieces of a lesson that fit one sitting."""
    chunks = []
    for unit in units:
        n = unit["answered"]
        pieces = max(1, round(n / CHUNK_SIZE))
        edges = [round(i * n / pieces) for i in range(pieces + 1)]
        for i in range(pieces):
            chunks.append(
                {
                    "unit": unit,
                    "problems": unit["problems"][edges[i] : edges[i + 1]],
                    "first": i == 0,
                    "last": i == pieces - 1,
                }
            )
    return chunks


def plan_days(course: dict, chunks: list[dict]) -> list[tuple[dt.date, int]]:
    """Active days with how many chunks each, in date order."""
    n_chunks = len(chunks)
    if "fixed_days" in course:
        days = [to_date(d) for d in course["fixed_days"]]
        counts = [0] * len(days)
        for i in range(n_chunks):
            counts[i % len(days)] += 1
        return list(zip(days, counts))

    rng = rng_for("days", course["slug"])
    start, end = (to_date(d) for d in course["window"])
    skipped = {
        to_date(lo) + dt.timedelta(days=i)
        for lo, hi in course["skip"]
        for i in range((to_date(hi) - to_date(lo)).days + 1)
    }
    window = [start + dt.timedelta(days=i) for i in range((end - start).days + 1)]
    window = [d for d in window if d not in skipped]

    n_days = max(1, round(n_chunks / course["chunks_per_day"]))
    first, last = course["density"]
    span = max(1, len(window) - 1)
    keyed = []
    for i, day in enumerate(window):
        w = course["weekday_weight"][day.isoweekday()] * (first + (last - first) * i / span)
        keyed.append((rng.random() ** (1 / max(w, 1e-6)), day))
    keyed.sort(reverse=True)
    counts = {day: weighted_choice(rng, dict(DAY_COUNT_DISTRIBUTION)) for _, day in keyed[:n_days]}

    def rebalance(protected: set) -> None:
        while sum(counts.values()) > n_chunks:
            day = rng.choice([d for d, c in counts.items() if d not in protected and c > 1] or
                             [d for d in counts if d not in protected])
            if counts[day] == 1:
                del counts[day]
            else:
                counts[day] -= 1
        while sum(counts.values()) < n_chunks:
            counts[rng.choice([d for d in counts if d not in protected])] += 1

    rebalance(set())

    # Planted days: find where in the date range each chapter was studied.
    protected: set[dt.date] = set()
    for slug, chapter_slug, chance, need, weekdays, note in PLANTED_SPECS:
        if slug != course["slug"]:
            continue
        position = 0
        spans: dict[dt.date, tuple[int, int]] = {}
        for day in sorted(counts):
            spans[day] = (position, position + counts[day])
            position += counts[day]
        inside = [i for i, ch in enumerate(chunks) if ch["unit"]["chapter"]["slug"] == chapter_slug]
        lo, hi = min(inside), max(inside) + 1
        days_in = [d for d, (a, b) in spans.items() if a >= lo and b <= hi]
        # Weeks of the chapter, minus a margin so the day sits well inside it.
        low_day, high_day = min(days_in), max(days_in)
        candidates = []
        for margin in (0, 7, 14):  # widen if the chapter was too short for the weekday
            candidates = [
                d for d in window
                if low_day - dt.timedelta(days=margin) <= d <= high_day + dt.timedelta(days=margin)
                and d.isoweekday() in weekdays
                and d not in protected
            ]
            if candidates:
                break
        day = rng.choice(candidates)
        counts[day] = need
        protected.add(day)
        PLANTED_DAYS[day.isoformat()] = (chance, need, note)
        rebalance(protected)
    return sorted(counts.items())


def plan_course(course: dict, units: list[dict]) -> list[dict]:
    """Sittings for a course: each has a start and the chunks it works through."""
    chunks = build_chunks(units)
    days = plan_days(course, chunks)
    rng = rng_for("sittings", course["slug"])
    sittings = []
    cursor = 0
    for day, count in days:
        todays = chunks[cursor : cursor + count]
        cursor += count
        if day.isoformat() in PLANTED_DAYS:
            # A rough or perfect day runs all day, so it does not pile onto one hour.
            parts = [todays[i : i + 2] for i in range(0, len(todays), 2)]
        elif count <= 3:
            parts = [todays]
        else:
            parts = [todays[: count // 2 + 1], todays[count // 2 + 1 :]]
        for part in (p for p in parts if p):
            sittings.append(
                {
                    "course": course,
                    "day": day,
                    "chunks": part,
                    "planted": PLANTED_DAYS.get(day.isoformat()),
                }
            )

    # Start times. Hours are drawn per chapter from evenly spaced quantiles of
    # the course's habit, so every chapter is studied at the same mix of hours:
    # a difference by hour then comes from the hour, not from which chapter
    # happened to fall at that hour.
    groups: dict[tuple, list[dict]] = {}
    for sitting in sittings:
        key = (sitting["chunks"][0]["unit"]["chapter"]["slug"], sitting["day"].isoweekday() >= 6)
        groups.setdefault(key, []).append(sitting)
    for (_, weekend), group in groups.items():
        weights = course["weekend_hours"] if weekend else course["hours"]
        ordered = sorted(weights)
        total = sum(weights.values())
        quantiles = [(i + rng.random()) / len(group) for i in range(len(group))]
        rng.shuffle(quantiles)
        for sitting, q in zip(group, quantiles):
            acc = 0.0
            hour = ordered[-1]
            for h in ordered:
                acc += weights[h] / total
                if q <= acc:
                    hour = h
                    break
            sitting["hour"] = hour
    previous: dict[dt.date, int] = {}
    for sitting in sittings:
        hour = sitting["hour"]
        if (
            sitting["planted"] is None
            and sitting["day"] in previous
            and abs(hour - previous[sitting["day"]]) < 3
        ):
            hour = min(23, previous[sitting["day"]] + 3 + rng.randrange(3))
        previous[sitting["day"]] = hour
        sitting["start"] = local_at(sitting["day"], hour, rng.randrange(0, 50), rng.randrange(60))
    return sittings


# -----------------------------------------------------------------------------
# Simulation: answers, retries, solutions opened
# -----------------------------------------------------------------------------


def chance_right(course: dict, chapter: dict, base: float, when: dt.datetime, planted, shock: float) -> float:
    if planted:
        return planted[0]
    # A ceiling effect: easy material holds up when tired or rushed; hard
    # material is where the habits show.
    sensitivity = clamp((1 - chapter["target"]) * 3.5, 0.2, 1.0)
    p = (
        base
        + sensitivity
        * (
            HOUR_EFFECT[when.hour] * course["hour_scale"]
            + WEEKDAY_EFFECT[when.isoweekday()] * course["weekday_scale"]
            + shock
        )
    )
    return clamp(p, 0.1, 0.995)


def simulate(sittings: list[dict], bases: dict) -> dict:
    """Plays every sitting; returns the events and per-problem records."""
    events: list[dict] = []
    problems: dict[str, dict] = {}
    lessons_done: dict[str, dict] = {}
    seq = 0

    def emit(action, course, chapter, content, content_type, when, **extra):
        nonlocal seq
        seq += 1
        events.append(
            {
                "when": when,
                "day": when.date().isoformat(),
                "seq": seq,
                "action": action,
                "course": course,
                "chapter": chapter,
                "content": content,
                "content_type": content_type,
                **extra,
            }
        )

    started_courses: set[str] = set()
    started_chapters: set[tuple] = set()
    # Problems met so far in each chapter, out of all the learner will meet there.
    met: dict[tuple, int] = {}
    in_chapter: dict[tuple, int] = {}
    for sitting in sittings:
        for chunk in sitting["chunks"]:
            unit = chunk["unit"]
            key = (sitting["course"]["slug"], unit["chapter"]["slug"])
            in_chapter[key] = in_chapter.get(key, 0) + len(chunk["problems"])
    for sitting in sorted(sittings, key=lambda s: s["start"]):
        course = sitting["course"]
        planted = sitting["planted"]
        shock_rng = rng_for("shock", sitting["day"].isoformat())
        shock = shock_rng.gauss(0, 0.04)
        clock = sitting["start"]
        if course["slug"] not in started_courses:
            started_courses.add(course["slug"])
            emit("started_course", course, None, course["slug"], "course", clock)
        for chunk in sitting["chunks"]:
            unit = chunk["unit"]
            chapter = unit["chapter"]
            chapter_key = (course["slug"], chapter["slug"])
            if chapter_key not in started_chapters:
                started_chapters.add(chapter_key)
                emit("started_chapter", course, chapter, chapter["slug"], "chapter", clock)
            if chunk["first"]:
                emit(
                    "started_lesson" if unit["kind"] == "lesson" else "started_practice",
                    course, chapter, unit["slug"], unit["kind"], clock,
                )  # fmt: skip
            for name in chunk["problems"]:
                rng = rng_for("problem", course["slug"], name)
                clock += dt.timedelta(seconds=rng.randrange(40, 115))
                base = bases[chapter_key] + rng.gauss(0, 0.06 * clamp((1 - chapter["target"]) * 5, 0.2, 1.0))
                # A chapter that `improves` starts below its base and ends above it.
                progress = (met.get(chapter_key, 0) + 0.5) / in_chapter[chapter_key]
                met[chapter_key] = met.get(chapter_key, 0) + 1
                base += chapter.get("improves", 0.0) * (progress - 0.5)
                p = chance_right(course, chapter, base, clock, planted, shock)
                record = problems.setdefault(
                    name,
                    {"unit": unit, "tries": [], "viewed": False},
                )
                correct = rng.random() < p
                record["tries"].append(correct)
                emit(
                    "answered_solvable", course, chapter, unit["slug"], unit["kind"], clock,
                    problem=name, correct=correct, tries_made=len(record["tries"]),
                )  # fmt: skip
                while not correct and len(record["tries"]) < 3 and rng.random() < chapter["grit"]:
                    clock += dt.timedelta(seconds=rng.randrange(15, 50))
                    p_again = clamp(p + RETRY_BOOST, 0.1, 0.95)
                    correct = rng.random() < p_again
                    record["tries"].append(correct)
                    emit(
                        "answered_solvable", course, chapter, unit["slug"], unit["kind"], clock,
                        problem=name, correct=correct, tries_made=len(record["tries"]),
                    )  # fmt: skip
                solved = any(record["tries"])
                first_try = record["tries"][0]
                view_chance = 0.02 if first_try else (0.25 if solved else 0.65)
                record["viewed"] = rng.random() < view_chance
            if chunk["last"]:
                clock += dt.timedelta(seconds=25)
                if unit["answered"] == unit["size"]:  # a cut-short lesson is left open
                    emit(
                        "finished_lesson" if unit["kind"] == "lesson" else "finished_practice",
                        course, chapter, unit["slug"], unit["kind"], clock,
                    )  # fmt: skip
                lessons_done[unit["slug"]] = {"unit": unit, "completed": clock}
                if unit["last_in_chapter"] and chapter["finished"]:
                    emit("finished_chapter", course, chapter, chapter["slug"], "chapter", clock)
            clock += dt.timedelta(seconds=rng_for("gap", unit["slug"], chunk["problems"][0]).randrange(20, 90))
    return {"events": events, "problems": problems, "lessons": lessons_done}


def calibrate(sittings: list[dict]) -> dict:
    """Tunes each chapter's base chance so the simulated first-try accuracy
    (what the dashboard shows) lands near its target, whatever the hours and
    weekdays it was studied at."""
    bases = {
        (c["slug"], ch["slug"]): ch["target"] for c in COURSES for ch in c["chapters"]
    }
    for _ in range(14):
        result = simulate(sittings, bases)
        tally: dict[tuple, list[int]] = {}
        for e in result["events"]:
            first_try = e["action"] == "answered_solvable" and e["tries_made"] == 1
            if first_try and e["day"] not in PLANTED_DAYS:
                t = tally.setdefault((e["course"]["slug"], e["chapter"]["slug"]), [0, 0])
                t[0] += 1
                t[1] += 1 if e["correct"] else 0
        for key, (n, right) in tally.items():
            target = next(
                ch["target"] for c in COURSES for ch in c["chapters"] if (c["slug"], ch["slug"]) == key
            )
            bases[key] = clamp(bases[key] + (target - right / n) * 0.9, 0.05, 0.99)
    return bases


# -----------------------------------------------------------------------------
# Writing the export files
# -----------------------------------------------------------------------------


def event_row(n: int, e: dict) -> dict:
    course = e["course"]
    chapter = e["chapter"]
    row = {
        "student_action_id": f"sa_{n:05d}",
        "action": e["action"],
        "course_id": None,
        "course_name": course["name"],
        "course_slug": course["slug"],
        "chapter_slug": None if chapter is None else chapter["slug"],
        "content_slug": e["content"],
        "content_type": e["content_type"],
        "answer_was_correct": e.get("correct"),
        "created_at": utc_text(e["when"]),
        "problem_name": e.get("problem"),
        "learning_experience": "interactive",
        "tries_made": e.get("tries_made"),
        # Telemetry the scrubber drops
        "ip_address": "203.0.113.7",
        "ident": "sample-device-ident",
    }
    return row


def peek_events(active_days: set[str]) -> list[dict]:
    names = {c["slug"]: c for c in COURSES}
    names[NEURAL_NETWORKS["slug"]] = {"name": NEURAL_NETWORKS["name"], "slug": NEURAL_NETWORKS["slug"]}
    out = []
    for i, (slug, day, lesson) in enumerate(PEEKS):
        course = names[slug]
        if day == "auto":  # the first day after the first week with nothing on it
            start = to_date(course["window"][0]) + dt.timedelta(days=7)
            while start.isoformat() in active_days:
                start += dt.timedelta(days=1)
            day = start.isoformat()
        when = local_at(to_date(day), 21, 5 + i)
        if lesson is None:
            out.append({"when": when, "day": when.date().isoformat(), "seq": 0, "action": "started_course", "course": course,
                        "chapter": None, "content": slug, "content_type": "course"})  # fmt: skip
            continue
        chapter = next(ch for ch in course["chapters"] if any(l["slug"] == lesson for l in ch["lessons"]))
        out.append({"when": when, "day": when.date().isoformat(), "seq": 0, "action": "started_lesson", "course": course,
                    "chapter": chapter, "content": lesson, "content_type": "lesson"})  # fmt: skip
    return out


def build_files() -> dict[str, list[dict]]:
    PLANTED_DAYS.clear()
    units_by_course = {c["slug"]: build_units(c) for c in COURSES}
    sittings = []
    for course in COURSES:
        sittings.extend(plan_course(course, units_by_course[course["slug"]]))

    bases = calibrate(sittings)
    result = simulate(sittings, bases)
    # Peeks only add "opened, didn't answer" days; they come after planning.
    active_days = {e["day"] for e in result["events"]}
    all_events = sorted(result["events"] + peek_events(active_days), key=lambda e: (e["when"], e["seq"]))
    event_rows = [event_row(i + 1, e) for i, e in enumerate(all_events)]

    # --- per-course timing, for the course state rows
    first_seen: dict[str, dt.datetime] = {}
    last_seen: dict[str, dt.datetime] = {}
    for e in all_events:
        slug = e["course"]["slug"]
        first_seen.setdefault(slug, e["when"])
        last_seen[slug] = e["when"]

    course_rows = []
    recommendation_rows = []
    for course in COURSES:
        course_rows.append(
            {
                "course_info_id": course["id"],
                "course_version_id": course["version"],
                "percent_complete": course["percent"],
                "started_ts": utc_text(first_seen[course["slug"]]),
                "last_active_ts": utc_text(last_seen[course["slug"]]),
            }
        )
        current = course["current"]
        recommendation_rows.append(
            {
                "course_info_id": course["id"],
                "course_slug": course["slug"],
                "course_name": course["name"],
                **({"current_chapter_slug": current[0], "current_chapter_percent_complete": current[1]} if current else {}),
                "generated_uuid": f"6f1c2b9e-0000-4000-8000-{course['id']:012d}",
                "image_url": f"https://example.invalid/courses/{course['slug']}.png",
                "recommended_content": None,
                "user_id": 10000001,
            }
        )
    nn = NEURAL_NETWORKS
    course_rows.append(
        {
            "course_info_id": nn["id"],
            "course_version_id": 1,
            "percent_complete": 0.0,
            "started_ts": utc_text(first_seen[nn["slug"]]),
            "last_active_ts": utc_text(last_seen[nn["slug"]]),
        }
    )
    recommendation_rows.append(
        {
            "course_info_id": nn["id"],
            "course_slug": nn["slug"],
            "course_name": nn["name"],
            "generated_uuid": f"6f1c2b9e-0000-4000-8000-{nn['id']:012d}",
            "image_url": f"https://example.invalid/courses/{nn['slug']}.png",
            "recommended_content": None,
            "user_id": 10000001,
        }
    )
    # Recommended but never started: no Course node, so nothing links to it.
    recommendation_rows.append(
        {
            "course_info_id": 199,
            "course_slug": "linear-algebra",
            "course_name": "Linear Algebra",
            "generated_uuid": "6f1c2b9e-0000-4000-8000-000000000199",
            "image_url": "https://example.invalid/courses/linear-algebra.png",
            "recommended_content": None,
            "user_id": 10000001,
        }
    )

    # --- lesson and practice states, from the simulated problems
    lesson_rows, practice_rows = [], []
    unit_ids: dict[str, int] = {}
    for course in COURSES:
        for unit in units_by_course[course["slug"]]:
            unit_ids[unit["slug"]] = len(unit_ids)
    for slug, done in sorted(result["lessons"].items(), key=lambda kv: kv[1]["completed"]):
        unit = done["unit"]
        pool = unit["problems"]
        answered = {n: result["problems"][n] for n in pool if n in result["problems"]}
        started = min(
            e["when"]
            for e in all_events
            if e.get("content") == slug and e["action"] != "answered_solvable"
        )
        entries = []
        for name in pool:
            record = answered.get(name)
            state = "unattempted" if record is None else ("correct" if any(record["tries"]) else "incorrect")
            if unit["kind"] == "lesson":
                entry = {"asset_id": f"{name}_Solvable", "block_num": len(entries) + 1, "difficulty": "basic",
                         "state": state, "viewed_solution": bool(record and record["viewed"]),
                         "user_answer": "…"}  # fmt: skip
            else:
                entry = {"problem_name": name, "problem_num": len(entries) + 1, "state": state,
                         "viewed_solution": bool(record and record["viewed"])}  # fmt: skip
            entries.append(entry)
        n_done = len(answered)
        total = len(pool)
        finished = n_done == total
        progress = {"attempts": sum(len(r["tries"]) for r in answered.values()), "problems": entries}
        if unit["kind"] == "lesson":
            lesson_rows.append(
                {
                    "lesson_info_id": 2000 + unit_ids[slug],
                    "lesson_version_id": 1,
                    "blocks_completed": n_done,
                    "blocks_total": total,
                    "completed_ts": utc_text(done["completed"]) if finished else None,
                    "started_ts": utc_text(started),
                    "last_active_ts": utc_text(done["completed"]),
                    "node_completed_ts": utc_text(done["completed"]) if finished else None,
                    "progress_data": progress,
                }
            )
        else:
            right = sum(1 for e in entries if e["state"] == "correct")
            practice_rows.append(
                {
                    "practice_set_id": 3000 + unit_ids[slug],
                    "problems_completed": n_done,
                    "problems_total": total,
                    "best_score": round(100 * right / total),
                    "completed_ts": utc_text(done["completed"]) if finished else None,
                    "started_ts": utc_text(started),
                    "last_active_ts": utc_text(done["completed"]),
                    "progress_data": progress,
                }
            )

    # --- files the scrubber must drop, shaped like the real ones
    categories = [
        {"category_info_id": 401 + i, "category_version_id": 1, "level_number": lvl,
         "assigned_ts": ts, "last_updated_ts": "2026-10-30T20:00:00Z", "was_recommended": i % 2 == 0}
        for i, (lvl, ts) in enumerate(
            [(4, "2026-01-04T17:00:00Z"), (3, "2026-03-22T05:00:00Z"), (2, "2026-07-13T16:00:00Z"), (1, "2026-10-22T18:00:00Z")]
        )
    ]  # fmt: skip
    interactions = [
        {"id": 5000 + i, "category_id": 401 + i % 3, "problem_id": 1000 + i % 40, "problem_type": 1,
         "action": 1 if e["correct"] else 2, "ts": utc_text(e["when"])}
        for i, e in enumerate([e for e in all_events if e["action"] == "answered_solvable"][::25])
    ]  # fmt: skip

    return {
        "production/courses_courseuserstate.json": course_rows,
        "production/courses_courseuserrecommendation.json": recommendation_rows,
        "production/courses_lessonuserstate.json": lesson_rows,
        "production/practice_practiceuserstate.json": practice_rows,
        "production/categories_categoryuserstate.json": categories,
        "production/stats_userprobleminteraction.json": interactions,
        "analytics/stg_events__student_action.json": event_rows,
    }


def to_ndjson(data: list[dict]) -> bytes:
    return "".join(
        json.dumps(row, separators=(",", ":"), ensure_ascii=False) + "\n" for row in data
    ).encode("utf-8")


def generate_export_bundle() -> None:
    files = build_files()
    for relative, rows in files.items():
        print(f"  {relative}: {len(rows)} rows")

    SAMPLE_ZIP_PATH.parent.mkdir(parents=True, exist_ok=True)
    # Sorted entries and a fixed timestamp keep the zip byte-stable across runs.
    with zipfile.ZipFile(SAMPLE_ZIP_PATH, "w", zipfile.ZIP_DEFLATED) as zf:
        for relative in sorted(files):
            info = zipfile.ZipInfo(relative, date_time=(2026, 11, 2, 9, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            zf.writestr(info, to_ndjson(files[relative]))
    print(f"Successfully created zip bundle at {SAMPLE_ZIP_PATH} ({SAMPLE_ZIP_PATH.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    generate_export_bundle()
