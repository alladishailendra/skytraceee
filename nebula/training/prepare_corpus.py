#!/usr/bin/env python3
"""Validate, deduplicate and split licensed raw astronomy text for continued pretraining."""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import re
from collections import Counter
from pathlib import Path
from typing import Any


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def validate(record: Any, line_number: int) -> dict[str, str]:
    if not isinstance(record, dict):
        raise ValueError(f"line {line_number}: expected a JSON object")

    required = ("source_uri", "license_name", "rights_basis", "text")
    missing = [key for key in required if not str(record.get(key, "")).strip()]
    if missing:
        raise ValueError(f"line {line_number}: missing {', '.join(missing)}")

    source_uri = str(record["source_uri"]).strip()
    if not source_uri.startswith(("https://", "http://")):
        raise ValueError(f"line {line_number}: source_uri must be an HTTP(S) URL")

    text = normalize(str(record["text"]))
    if len(text) < 300:
        raise ValueError(f"line {line_number}: source text is too short for continued pretraining")

    return {
        "source_uri": source_uri,
        "license_name": str(record["license_name"]).strip(),
        "rights_basis": str(record["rights_basis"]).strip(),
        "text": text,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output-dir", required=True, type=Path)
    parser.add_argument("--eval-fraction", type=float, default=0.05)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    if not 0.01 <= args.eval_fraction <= 0.25:
        parser.error("--eval-fraction must be between 0.01 and 0.25")
    if not args.input.is_file():
        parser.error(f"Input file does not exist: {args.input}")

    records: list[dict[str, str]] = []
    hashes: set[str] = set()
    licenses: Counter[str] = Counter()
    duplicates = 0

    with args.input.open("r", encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, start=1):
            if not line.strip():
                continue
            try:
                record = validate(json.loads(line), line_number)
            except (json.JSONDecodeError, ValueError) as error:
                raise SystemExit(f"Corpus validation failed: {error}") from error

            digest = hashlib.sha256(record["text"].encode("utf-8")).hexdigest()
            if digest in hashes:
                duplicates += 1
                continue
            hashes.add(digest)
            record["content_hash"] = digest
            records.append(record)
            licenses[record["license_name"]] += 1

    if len(records) < 20:
        raise SystemExit(
            f"Only {len(records)} unique documents passed validation. "
            "Collect and review a broader corpus before training."
        )

    random.Random(args.seed).shuffle(records)
    eval_count = max(1, round(len(records) * args.eval_fraction))
    evaluation = records[:eval_count]
    training = records[eval_count:]
    args.output_dir.mkdir(parents=True, exist_ok=True)

    for name, rows in (("train", training), ("eval", evaluation)):
        with (args.output_dir / f"{name}.jsonl").open("w", encoding="utf-8") as output:
            for row in rows:
                output.write(json.dumps({"text": row["text"]}, ensure_ascii=False) + "\n")

    manifest = {
        "input": str(args.input),
        "unique_documents": len(records),
        "training_documents": len(training),
        "evaluation_documents": len(evaluation),
        "duplicates_removed": duplicates,
        "licenses": dict(licenses),
        "record_hashes": [row["content_hash"] for row in records],
        "warning": (
            "This checks structure and declared rights only. It does not validate the licence, "
            "source accuracy, OCR quality, document completeness or scientific reliability."
        ),
    }
    (args.output_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )
    print(json.dumps({
        "training_documents": len(training),
        "evaluation_documents": len(evaluation),
        "duplicates_removed": duplicates,
        "manifest": str(args.output_dir / "manifest.json"),
    }, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
