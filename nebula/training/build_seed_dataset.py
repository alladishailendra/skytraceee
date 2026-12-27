#!/usr/bin/env python3
"""Build a small, provenance-labelled NEBULA pilot SFT dataset from public Hub datasets.

This is a starter training corpus, not an expert-verified astronomy textbook.
Every source carries its dataset-card licence declaration into the output
manifest. Human review is still required before production use.
"""

from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import Counter
from pathlib import Path
from typing import Any

SCIENCE_DATASET = "stindardlogic/science-qa-sft-100k"
ASTRONOMER_DATASET = "jhu-clsp/astro-llms-full-query-data"

SCIENCE_SOURCE_URI = "https://huggingface.co/datasets/stindardlogic/science-qa-sft-100k"
ASTRONOMER_SOURCE_URI = "https://huggingface.co/datasets/jhu-clsp/astro-llms-full-query-data"

SCIENCE_RIGHTS = (
    "The dataset repository card declares Apache-2.0 for this synthetic science-QA dataset. "
    "Retain the upstream card and inspect its terms before redistribution."
)
ASTRONOMER_RIGHTS = (
    "The dataset repository card declares MIT for the published AstroLLMs query/response dataset. "
    "Only examples with thumbs_up >= 1 and thumbs_down == 0 are retained; only anonymous question and "
    "response text is used. User IDs, channel IDs, timestamps and other interaction metadata are excluded."
)

SYSTEM_MESSAGE = (
    "You are NEBULA, SKYTRACE's astronomy and space-science research assistant. "
    "Explain scientific concepts carefully, show the relevant method and equations when useful, "
    "check units and assumptions, distinguish established knowledge from uncertainty, and never "
    "invent observations, citations or numerical results."
)


def clean_text(value: Any) -> str:
    if value is None:
        return ""
    text = str(value).strip()
    text = re.sub(r"<@!?[A-Z0-9]+>", "", text)
    text = re.sub(r"<(https?://[^>|]+)\|([^>]+)>", r"\2 (\1)", text)
    text = text.replace("\\r\\n", "\\n").replace("\\r", "\\n")
    text = re.sub(r"[ \\t]+", " ", text)
    text = re.sub(r" *\\n *", "\\n", text)
    text = re.sub(r"\\n{3,}", "\\n\\n", text)
    return text.strip()


def make_record(
    question: str,
    answer: str,
    source_uri: str,
    license_name: str,
    rights_basis: str,
    source_kind: str,
) -> dict[str, Any] | None:
    question = clean_text(question)
    answer = clean_text(answer)
    if len(question) < 12 or len(answer) < 60:
        return None

    lowered = answer.casefold()
    if lowered in {"i cannot answer.", "i cannot answer", "i don't know.", "i don't know"}:
        return None

    return {
        "messages": [
            {"role": "system", "content": SYSTEM_MESSAGE},
            {"role": "user", "content": question},
            {"role": "assistant", "content": answer},
        ],
        "source_uri": source_uri,
        "license_name": license_name,
        "rights_basis": rights_basis,
        "metadata": {"source_kind": source_kind},
    }


def sample_by_subject(rows: list[dict[str, Any]], subject: str, maximum: int, rng: random.Random) -> list[dict[str, Any]]:
    matching = [row for row in rows if clean_text(row.get("subject")).casefold() == subject]
    if len(matching) <= maximum:
        return matching
    return rng.sample(matching, maximum)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--max-science-examples", type=int, default=3000,
                        help="Total cap for astronomy+physics examples. Default is 3000 for a capped first pilot.")
    parser.add_argument("--astronomy-share", type=float, default=0.7,
                        help="Fraction of science examples drawn from astronomy; the remainder is physics.")
    parser.add_argument("--include-astronomer-feedback", action="store_true",
                        help="Add anonymous astronomer-chat answers with at least one thumbs-up and no thumbs-down.")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if args.max_science_examples < 1200:
        parser.error("--max-science-examples must be at least 1200.")
    if not 0.5 <= args.astronomy_share <= 0.9:
        parser.error("--astronomy-share must be between 0.5 and 0.9.")

    try:
        from datasets import load_dataset
    except ImportError as error:
        raise SystemExit("Install datasets first: python -m pip install datasets") from error

    rng = random.Random(args.seed)
    print(f"Loading {SCIENCE_DATASET} ...", flush=True)
    science = load_dataset(SCIENCE_DATASET, split="train")
    science_rows = [dict(row) for row in science]

    astronomy_count = round(args.max_science_examples * args.astronomy_share)
    physics_count = args.max_science_examples - astronomy_count
    selected = (
        sample_by_subject(science_rows, "astronomy", astronomy_count, rng)
        + sample_by_subject(science_rows, "physics", physics_count, rng)
    )
    rng.shuffle(selected)

    records: list[dict[str, Any]] = []
    counts: Counter[str] = Counter()
    skipped = 0

    for row in selected:
        explanation = clean_text(row.get("explanation"))
        answer = clean_text(row.get("answer"))
        if not explanation or not answer:
            skipped += 1
            continue

        response = (
            "## Explanation\n\n" + explanation +
            "\n\n## Concise answer\n\n" + answer +
            "\n\nThis is a synthetic seed example; verify important claims against primary sources."
        )
        record = make_record(
            row.get("question", ""),
            response,
            SCIENCE_SOURCE_URI,
            "Apache-2.0",
            SCIENCE_RIGHTS,
            "synthetic_astronomy_physics_qa",
        )
        if record:
            records.append(record)
            counts["science_qa"] += 1
        else:
            skipped += 1

    if args.include_astronomer_feedback:
        print(f"Loading {ASTRONOMER_DATASET} ...", flush=True)
        astronomer_rows = load_dataset(ASTRONOMER_DATASET, split="train")
        for row in astronomer_rows:
            try:
                thumbs_up = int(row.get("thumbs_up") or 0)
                thumbs_down = int(row.get("thumbs_down") or 0)
            except (TypeError, ValueError):
                continue
            if thumbs_up < 1 or thumbs_down > 0:
                continue

            query = clean_text(row.get("full_user_query"))
            response = clean_text(row.get("response"))
            if re.search(r"\b(i cannot answer|i cannot determine)\b", response, re.IGNORECASE):
                continue

            record = make_record(
                query,
                response,
                ASTRONOMER_SOURCE_URI,
                "MIT",
                ASTRONOMER_RIGHTS,
                "astronomer_chat_positive_feedback",
            )
            if record:
                records.append(record)
                counts["astronomer_positive_feedback"] += 1
            else:
                skipped += 1

    # Deduplicate by the actual conversational content, while preserving the
    # first source record and its licence/provenance metadata.
    unique: list[dict[str, Any]] = []
    seen: set[tuple[str, str]] = set()
    duplicates = 0
    for record in records:
        user_turn = next(item["content"] for item in record["messages"] if item["role"] == "user")
        assistant_turn = next(item["content"] for item in record["messages"] if item["role"] == "assistant")
        key = (user_turn.casefold(), assistant_turn.casefold())
        if key in seen:
            duplicates += 1
            continue
        seen.add(key)
        unique.append(record)

    if len(unique) < 1000:
        raise SystemExit(
            f"Only {len(unique)} unique seed examples were created. "
            "Refusing to prepare a NEBULA training run with fewer than 1,000 examples."
        )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    raw_path = args.output_dir / "raw-instructions.jsonl"
    with raw_path.open("w", encoding="utf-8") as stream:
        for record in unique:
            stream.write(json.dumps(record, ensure_ascii=False) + "\n")

    report = {
        "science_dataset": {
            "id": SCIENCE_DATASET,
            "uri": SCIENCE_SOURCE_URI,
            "declared_license": "Apache-2.0",
            "selected_subjects": ["astronomy", "physics"],
            "synthetic": True,
            "examples": counts["science_qa"],
        },
        "astronomer_feedback_dataset": {
            "id": ASTRONOMER_DATASET if args.include_astronomer_feedback else None,
            "uri": ASTRONOMER_SOURCE_URI if args.include_astronomer_feedback else None,
            "declared_license": "MIT" if args.include_astronomer_feedback else None,
            "filter": "thumbs_up >= 1 and thumbs_down == 0; no user/channel identifiers retained",
            "examples": counts["astronomer_positive_feedback"],
        },
        "unique_examples": len(unique),
        "duplicates_removed": duplicates,
        "invalid_or_empty_examples_skipped": skipped,
        "random_seed": args.seed,
        "warning": (
            "This is a starter corpus, not a verified scientific reference set. The first source is synthetic. "
            "Positive reactions are weak quality signals, not proof of correctness. The dataset-card licences "
            "and underlying rights must be reviewed before redistribution or commercial use."
        ),
    }
    (args.output_dir / "seed-manifest.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(report, indent=2), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
