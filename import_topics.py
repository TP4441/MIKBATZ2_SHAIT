#!/usr/bin/env python3
"""Import question sub-topic classifications from Gemini Markdown / CSV / TSV into Cluster-2-Topics.json."""

from __future__ import annotations

import argparse
import csv
import difflib
import json
import re
import sys
from collections import defaultdict
from pathlib import Path
from typing import Any

DEFAULT_BANK = Path(__file__).resolve().parent / "questions_data.js"
DEFAULT_OUT = Path(__file__).resolve().parent / "Cluster-2-Topics.json"

DEFAULT_ALIASES = {
    "clostridioides difficile": "Clostridioides difficile",
    "c. difficile": "Clostridioides difficile",
    "c.difficile": "Clostridioides difficile",
    "mgus וmm": "MGUS ו-MM",
    "ibd": "מחלת מעי דלקתית IBD",
    "גישה ל vte והפרעות בתיפקודי קרישה": "VTE",
    "זיהומים בcns": "זיהומים במערכת העצבים המרכזית",
    "mpn": "מחלות מיילופרוליפרטיביות CML, MPN",
    "מחלות מיילופרוליפרטיביות cml": "מחלות מיילופרוליפרטיביות CML, MPN",
}

MD_ESCAPE_RE = re.compile(r"\\([+\-=.#*_\[\]()|`~<>!\\])")
CID_RE = re.compile(r"\(cid:\d+\)")
NON_WORD_RE = re.compile(r"[^\w\u0590-\u05FF]+")


def unescape_md(text: str) -> str:
    if not text:
        return ""
    cleaned = MD_ESCAPE_RE.sub(r"\1", text)
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned


def normalize_text(text: str) -> str:
    if not text:
        return ""
    t = unescape_md(text)
    t = CID_RE.sub("", t)
    t = t.lower()
    t = NON_WORD_RE.sub(" ", t)
    return re.sub(r"\s+", " ", t).strip()


def normalize_topic_key(topic: str) -> str:
    return re.sub(r"\s+", " ", unescape_md(topic)).strip().lower()


def load_question_bank(bank_path: Path) -> dict[str, Any]:
    raw = bank_path.read_text(encoding="utf-8")
    match = re.search(r"window\.EXAM_DATA\s*=\s*(\{.*\});?\s*$", raw, re.S)
    if not match:
        raise ValueError(f"Could not find window.EXAM_DATA JSON in {bank_path}")
    return json.loads(match.group(1))


def load_existing_topics(out_path: Path) -> dict[str, Any]:
    if out_path.exists():
        data = json.loads(out_path.read_text(encoding="utf-8"))
        data.setdefault("cluster", 2)
        data.setdefault("version", 1)
        data.setdefault("taxonomy", {})
        data.setdefault("aliases", {})
        data.setdefault("topicByQuestionId", {})
        for k, v in DEFAULT_ALIASES.items():
            data["aliases"].setdefault(k, v)
        return data
    return {
        "cluster": 2,
        "version": 1,
        "taxonomy": {},
        "aliases": dict(DEFAULT_ALIASES),
        "topicByQuestionId": {},
    }


def split_md_row(line: str) -> list[str]:
    stripped = line.strip()
    if stripped.startswith("|"):
        stripped = stripped[1:]
    if stripped.endswith("|"):
        stripped = stripped[:-1]
    cells: list[str] = []
    cur: list[str] = []
    escaped = False
    for ch in stripped:
        if escaped:
            cur.append("\\" + ch)
            escaped = False
        elif ch == "\\":
            escaped = True
        elif ch == "|":
            cells.append("".join(cur).strip())
            cur = []
        else:
            cur.append(ch)
    if escaped:
        cur.append("\\")
    cells.append("".join(cur).strip())
    return cells


def is_md_separator_row(cells: list[str]) -> bool:
    if not cells:
        return False
    return all(re.fullmatch(r":?-{2,}:?", c.strip()) is not None for c in cells if c.strip())


def map_header_indices(headers: list[str]) -> dict[str, int]:
    idx: dict[str, int] = {}
    for i, raw_h in enumerate(headers):
        h = unescape_md(raw_h).strip().lower()
        if h in ("נושא", "מקצוע", "subject"):
            idx["subject"] = i
        elif h in ("תת נושא", "תת-נושא", "subtopic", "topic"):
            idx["topic"] = i
        elif h in ("שאלה", "stem", "question"):
            idx["stem"] = i
        elif h in ("מספר שאלה", "מספר", "num", "number", "question_num"):
            idx["num"] = i
        elif h in ("מועד", "מבחן", "exam", "year"):
            idx["exam"] = i
    return idx


def parse_markdown_file(path: Path) -> list[dict[str, str]]:
    rows: list[dict[str, str]] = []
    lines = path.read_text(encoding="utf-8").splitlines()
    current_headers: dict[str, int] | None = None

    for line in lines:
        s = line.strip()
        if not (s.startswith("|") and s.endswith("|")):
            if s and not s.startswith("|"):
                current_headers = None
            continue

        cells = split_md_row(s)
        if is_md_separator_row(cells):
            continue

        header_map = map_header_indices(cells)
        has_stem_header = "stem" in header_map and ("topic" in header_map or "subject" in header_map)
        has_id_header = "exam" in header_map and "num" in header_map and "topic" in header_map
        if has_stem_header or has_id_header:
            current_headers = header_map
            continue

        if not current_headers:
            continue

        def get_cell(key: str) -> str:
            pos = current_headers.get(key)
            if pos is None or pos >= len(cells):
                return ""
            return unescape_md(cells[pos])

        stem = get_cell("stem")
        exam = get_cell("exam")
        num = get_cell("num")
        if not stem and not (exam and num):
            continue
        rows.append(
            {
                "subject": get_cell("subject"),
                "topic": get_cell("topic"),
                "stem": stem,
                "num": num,
                "exam": exam,
                "source": path.name,
            }
        )
    return rows


def parse_delimited_file(path: Path) -> list[dict[str, str]]:
    delimiter = "\t" if path.suffix.lower() == ".tsv" else ","
    rows: list[dict[str, str]] = []
    with path.open("r", encoding="utf-8-sig", newline="") as fh:
        reader = csv.reader(fh, delimiter=delimiter)
        header_row = next(reader, None)
        if not header_row:
            return rows
        header_map = map_header_indices(header_row)
        for cells in reader:
            def get_cell(key: str) -> str:
                pos = header_map.get(key)
                if pos is None or pos >= len(cells):
                    return ""
                return unescape_md(cells[pos])

            stem = get_cell("stem")
            exam = get_cell("exam")
            num = get_cell("num")
            if not stem and not (exam and num):
                continue
            rows.append(
                {
                    "subject": get_cell("subject"),
                    "topic": get_cell("topic"),
                    "stem": stem,
                    "num": num,
                    "exam": exam,
                    "source": path.name,
                }
            )
    return rows


def parse_input_paths(paths: list[Path]) -> list[dict[str, str]]:
    files: list[Path] = []
    for p in paths:
        if p.is_dir():
            for ext in ("*.md", "*.csv", "*.tsv"):
                files.extend(sorted(p.glob(ext)))
        elif p.is_file():
            files.append(p)
        else:
            raise FileNotFoundError(f"Input path not found: {p}")

    all_rows: list[dict[str, str]] = []
    for f in files:
        if f.suffix.lower() == ".md":
            all_rows.extend(parse_markdown_file(f))
        elif f.suffix.lower() in (".csv", ".tsv"):
            all_rows.extend(parse_delimited_file(f))
    return all_rows


def resolve_exam_candidates(raw_exam: str, known_exams: list[str]) -> list[str]:
    if not raw_exam:
        return known_exams
    cleaned = raw_exam.strip()
    if cleaned in known_exams:
        return [cleaned]

    year_match = re.search(r"\b(20\d{2})\b", cleaned)
    year = year_match.group(1) if year_match else None
    if not year:
        short_date = re.search(r"\b\d{1,2}\.\d{1,2}\.(\d{2})\b", cleaned)
        if short_date:
            year = "20" + short_date.group(1)

    if not year:
        return known_exams

    candidates = [e for e in known_exams if e.startswith(year)]
    if len(candidates) <= 1:
        return candidates or known_exams

    if "מועד ב" in cleaned:
        narrowed = [e for e in candidates if "מועד ב" in e]
        if narrowed:
            return narrowed
    elif "מועד א" in cleaned:
        narrowed = [e for e in candidates if "מועד א" in e]
        if narrowed:
            return narrowed
    if "חלק 2" in cleaned:
        narrowed = [e for e in candidates if "חלק 2" in e]
        if narrowed:
            return narrowed
    elif "חלק 1" in cleaned:
        narrowed = [e for e in candidates if "חלק 1" in e]
        if narrowed:
            return narrowed
    if "מקבץ 1" in cleaned:
        narrowed = [e for e in candidates if "מקבץ 1" in e]
        if narrowed:
            return narrowed
    elif "מקבץ 2" in cleaned:
        narrowed = [e for e in candidates if "מקבץ 2" in e]
        if narrowed:
            return narrowed
    return candidates


def stem_similarity(a: str, b: str) -> float:
    na = normalize_text(a)
    nb = normalize_text(b)
    if not na or not nb:
        return 0.0
    if na == nb:
        return 1.0
    if na in nb or nb in na:
        return 0.92
    return difflib.SequenceMatcher(None, na, nb).ratio()


def match_row_to_question(
    row: dict[str, str],
    questions: list[dict[str, Any]],
    by_exam_num: dict[tuple[str, int], dict[str, Any]],
    known_exams: list[str],
) -> tuple[dict[str, Any] | None, float, str]:
    exam_candidates = resolve_exam_candidates(row.get("exam", ""), known_exams)
    num_str = row.get("num", "").strip()
    num_val = int(num_str) if num_str.isdigit() else None

    # Stage 1: Direct exam + num match (with text similarity verification when stem is provided)
    if num_val is not None:
        no_stem_matches: list[dict[str, Any]] = []
        for exam in exam_candidates:
            q = by_exam_num.get((exam, num_val))
            if q:
                if row["stem"]:
                    sim = stem_similarity(row["stem"], q.get("stem", ""))
                    if sim >= 0.45:
                        return q, sim, "exact_exam_num"
                elif len(exam_candidates) == 1:
                    return q, 1.0, "exact_exam_num"
                else:
                    no_stem_matches.append(q)

        if not row["stem"] and no_stem_matches:
            if len(no_stem_matches) == 1:
                return no_stem_matches[0], 1.0, "exact_exam_num"
            row_subj = row.get("subject", "").strip()
            if row_subj:
                subj_matches = [
                    q
                    for q in no_stem_matches
                    if q.get("subject") == row_subj or q.get("baseSubject") == row_subj
                ]
                if len(subj_matches) == 1:
                    return subj_matches[0], 1.0, "exact_exam_num_subject"

    # Stage 2: Fuzzy stem match within candidate exams (preferring same subject)
    row_subject = row.get("subject", "").strip()
    pool = [q for q in questions if q["exam"] in exam_candidates]
    if row_subject:
        subj_pool = [q for q in pool if q.get("subject") == row_subject or q.get("baseSubject") == row_subject]
        if subj_pool:
            pool = subj_pool

    best_q = None
    best_sim = 0.0
    for q in pool:
        sim = stem_similarity(row["stem"], q.get("stem", ""))
        if sim > best_sim:
            best_sim = sim
            best_q = q

    if best_q and best_sim >= 0.72:
        return best_q, best_sim, "fuzzy_stem"
    return best_q, best_sim, "unmatched"


def resolve_canonical_topic(raw_topic: str, aliases: dict[str, str], existing_canonical: dict[str, str]) -> str:
    cleaned = unescape_md(raw_topic)
    if not cleaned:
        return ""
    key = normalize_topic_key(cleaned)
    if key in aliases:
        return aliases[key]
    if key in existing_canonical:
        return existing_canonical[key]
    return cleaned


def print_gem_prompt(data: dict[str, Any]) -> None:
    taxonomy = data.get("taxonomy", {})
    print("=== רשימת תתי-נושא קנונית ל-Gem (@מאחד-ומסווג-מבחני-מקבץ-2) ===\n")
    print("השתמש אך ורק בשמות תתי-הנושא המדויקים הבאים לכל מקצוע (אם שאלה לא מתאימה לאף אחד, השאר ריק או ציין הצעה חדשה):\n")
    for subject, topics in taxonomy.items():
        print(f"## {subject} ({len(topics)} תתי-נושא)")
        for t in topics:
            print(f"- {t}")
        print()


def main() -> int:
    parser = argparse.ArgumentParser(description="Import sub-topic classifications into Cluster-2-Topics.json")
    parser.add_argument("inputs", nargs="*", help="Markdown/CSV/TSV files or directories to import")
    parser.add_argument("--bank", type=Path, default=DEFAULT_BANK, help="Path to questions_data.js")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT, help="Path to Cluster-2-Topics.json")
    parser.add_argument("--dry-run", action="store_true", help="Validate and report without writing output")
    parser.add_argument("--print-gem-prompt", action="store_true", help="Print canonical taxonomy prompt for Gemini Gem")
    args = parser.parse_args()

    # Ensure UTF-8 output on Windows consoles
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    data = load_existing_topics(args.out)

    if args.print_gem_prompt:
        print_gem_prompt(data)
        if not args.inputs:
            return 0

    if not args.inputs:
        parser.error("Provide at least one input file/directory, or use --print-gem-prompt.")

    bank = load_question_bank(args.bank)
    questions: list[dict[str, Any]] = bank["questions"]
    known_exams = sorted({q["exam"] for q in questions})
    by_exam_num = {(q["exam"], int(q["num"])): q for q in questions}
    by_id = {q["id"]: q for q in questions}

    input_paths = [Path(p) for p in args.inputs]
    rows = parse_input_paths(input_paths)
    if not rows:
        print("No table rows found in input files.")
        return 1

    aliases_norm = {normalize_topic_key(k): v for k, v in data.get("aliases", {}).items()}
    existing_canonical: dict[str, str] = {}
    for topics_list in data.get("taxonomy", {}).values():
        for t in topics_list:
            existing_canonical[normalize_topic_key(t)] = t

    matched_count = 0
    assigned_count = 0
    empty_topic_ids: list[str] = []
    unmatched_rows: list[tuple[dict[str, str], dict[str, Any] | None, float]] = []
    new_topics_by_subject: dict[str, list[str]] = defaultdict(list)
    touched_exams: set[str] = set()

    for row in rows:
        q, sim, mode = match_row_to_question(row, questions, by_exam_num, known_exams)
        if mode == "unmatched" or q is None:
            unmatched_rows.append((row, q, sim))
            continue

        matched_count += 1
        touched_exams.add(q["exam"])
        canonical_topic = resolve_canonical_topic(row.get("topic", ""), aliases_norm, existing_canonical)
        if not canonical_topic:
            empty_topic_ids.append(q["id"])
            continue

        subject = q.get("subject") or q.get("baseSubject") or row.get("subject") or "אחר"
        subj_list = data["taxonomy"].setdefault(subject, [])
        if canonical_topic not in subj_list:
            subj_list.append(canonical_topic)
            existing_canonical[normalize_topic_key(canonical_topic)] = canonical_topic
            new_topics_by_subject[subject].append(canonical_topic)

        data["topicByQuestionId"][q["id"]] = canonical_topic
        assigned_count += 1

    # Sort topicByQuestionId by examIndex / num order from bank for clean diffs
    bank_order = {q["id"]: i for i, q in enumerate(questions)}
    data["topicByQuestionId"] = dict(
        sorted(data["topicByQuestionId"].items(), key=lambda kv: bank_order.get(kv[0], 10**9))
    )

    print(f"Parsed rows: {len(rows)} | Matched: {matched_count} | Classified: {assigned_count} | Empty topic: {len(empty_topic_ids)} | Unmatched: {len(unmatched_rows)}")

    if new_topics_by_subject:
        print("\nNew topics added to taxonomy:")
        for subj, tlist in new_topics_by_subject.items():
            print(f"  [{subj}] ({len(tlist)}): {', '.join(tlist)}")

    if empty_topic_ids:
        print(f"\nMatched questions with empty topic ({len(empty_topic_ids)}): {', '.join(empty_topic_ids)}")

    if unmatched_rows:
        print(f"\nUNMATCHED ROWS ({len(unmatched_rows)}):")
        for row, closest, sim in unmatched_rows:
            cid = closest["id"] if closest else "none"
            print(f"  - exam={row.get('exam')} num={row.get('num')} closest={cid} (sim={sim:.2f}): {row['stem'][:80]}...")

    # Coverage report per touched exam
    print("\nCoverage report (touched exams):")
    for exam in sorted(touched_exams):
        exam_qs = [q for q in questions if q["exam"] == exam]
        covered = [q for q in exam_qs if q["id"] in data["topicByQuestionId"]]
        missing = [q["id"] for q in exam_qs if q["id"] not in data["topicByQuestionId"]]
        print(f"  {exam}: {len(covered)}/{len(exam_qs)} classified ({len(covered) * 100 / max(1, len(exam_qs)):.1f}%)")
        if missing:
            print(f"    Missing: {', '.join(missing[:15])}" + (" ..." if len(missing) > 15 else ""))

    total_covered = sum(1 for qid in data["topicByQuestionId"] if qid in by_id)
    print(f"\nTotal bank coverage: {total_covered}/{len(questions)} ({total_covered * 100 / max(1, len(questions)):.1f}%)")

    if args.dry_run:
        print("\n[dry-run] No files written.")
    else:
        args.out.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        print(f"\nWrote {args.out}")

    return 0 if not unmatched_rows else 2


if __name__ == "__main__":
    raise SystemExit(main())
