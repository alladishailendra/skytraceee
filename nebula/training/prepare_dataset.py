#!/usr/bin/env python3
"""Validate and split provenance-labelled conversational training records."""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import sys
from collections import Counter
from pathlib import Path
from typing import Any

ALLOWED_ROLES = {"system", "user", "assistant"}
REQUIRED_PROVENANCE = ("source_uri", "license_name", "rights_basis")


def canonical_json(value: Any) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


def validate_record(record: Any, line_number: int) -> dict[str, Any]:
    prefix = f"line {line_number}"
    if not isinstance(record, dict):
        raise ValueError(f"{prefix}: expected a JSON object")

    missing = [key for key in REQUIRED_PROVENANCE if not str(record.get(key, "")).strip()]
    if missing:
        raise ValueError(f"{prefix}: missing provenance fields: {', '.join(missing)}")

    if not str(record["source_uri"]).startswith(("https://", "http://")):
        raise ValueError(f"{prefix}: source_uri must be an HTTP(S) URL")

    messages = record.get("messages")
    if not isinstance(messages, list) or len(messages) < 2:
        raise ValueError(f"{prefix}: messages must contain at least a user and assistant turn")

    cleaned: list[dict[str, str]] = []
    for index, message in enumerate(messages):
        if not isinstance(message, dict):
            raise ValueError(f"{prefix}: message {index} must be an object")
        role = message.get("role")
        text = message.get("content")
        if role not in ALLOWED_ROLES or not isinstance(text, str) or not text.strip():
            raise ValueError(f"{prefix}: message {index} has an invalid role or empty content")
        cleaned.append({"role": role, "content": text.strip()})

    if not any(item["role"] == "user" for item in cleaned):
        raise ValueError(f"{prefix}: at least one user turn is required")
    if cleaned[-1]["role"] != "assistant":
        raise ValueError(f"{prefix}: the final message must be an assistant answer")

    # Training receives only the conversation. Provenance is retained in the
    # manifest, not added as noisy extra columns to the trainer's dataset.
    return {
        "messages": cleaned,
        "source_uri": str(record["source_uri"]).strip(),
        "license_name": str(record["license_name"]).strip(),
        "rights_basis": str(record["rights_basis"]).strip(),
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

    records: list[dict[str, Any]] = []
    seen: set[str] = set()
    license_counts: Counter[str] = Counter()
    source_counts: Counter[str] = Counter()
    duplicates = 0

    with args.input.open("r", encoding="utf-8") as stream:
        for line_number, raw_line in enumerate(stream, start=1):
            if not raw_line.strip():
                continue
            try:
                value = json.loads(raw_line)
                record = validate_record(value, line_number)
            except (json.JSONDecodeError, ValueError) as error:
                raise SystemExit(f"Dataset validation failed: {error}") from error

            digest = hashlib.sha256(canonical_json(record["messages"]).encode("utf-8")).hexdigest()
            if digest in seen:
                duplicates += 1
                continue
            seen.add(digest)
            record["record_hash"] = digest
            records.append(record)
            license_counts[record["license_name"]] += 1
            source_counts[record["source_uri"]] += 1

    if len(records) < 20:
        raise SystemExit(
            f"Only {len(records)} unique examples passed validation. "
            "Build a larger reviewed dataset before training."
        )

    # Deterministic shuffle; evaluation remains separate on repeated runs.
    random.Random(args.seed).shuffle(records)
    eval_count = max(1, round(len(records) * args.eval_fraction))
    evaluation = records[:eval_count]
    training = records[eval_count:]

    args.output_dir.mkdir(parents=True, exist_ok=True)

    def write_jsonl(path: Path, values: list[dict[str, Any]]) -> None:
        with path.open("w", encoding="utf-8") as stream:
            for record in values:
                stream.write(canonical_json({"messages": record["messages"]}) + "\n")

    write_jsonl(args.output_dir / "train.jsonl", training)
    write_jsonl(args.output_dir / "eval.jsonl", evaluation)

    manifest = {
        "input": str(args.input),
        "seed": args.seed,
        "eval_fraction": args.eval_fraction,
        "unique_examples": len(records),
        "training_examples": len(training),
        "evaluation_examples": len(evaluation),
        "duplicates_removed": duplicates,
        "licenses": dict(license_counts),
        "distinct_sources": len(source_counts),
        "source_counts": dict(source_counts),
        "record_hashes": [record["record_hash"] for record in records],
        "warning": (
            "Validation checks structure and declared provenance only. "
            "It does not verify licences, scientific correctness or answer quality."
        ),
    }
    (args.output_dir / "manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    print(json.dumps({
        "training_examples": len(training),
        "evaluation_examples": len(evaluation),
        "duplicates_removed": duplicates,
        "manifest": str(args.output_dir / "manifest.json"),
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
