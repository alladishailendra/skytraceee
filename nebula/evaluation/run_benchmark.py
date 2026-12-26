#!/usr/bin/env python3
"""Run reproducible smoke checks against a self-hosted NEBULA chat endpoint."""

from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def ask_model(base_url: str, model: str, prompt: str, token: str | None) -> str:
    payload = json.dumps({
        "model": model,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are NEBULA, a careful astronomy assistant. Give accurate, "
                    "self-contained answers. State uncertainty rather than guessing."
                ),
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0,
        "stream": False,
        "max_tokens": 1200,
    }).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    request = Request(base_url.rstrip("/") + "/chat/completions", data=payload, headers=headers, method="POST")
    try:
        with urlopen(request, timeout=120) as response:
            result = json.loads(response.read().decode("utf-8"))
    except HTTPError as error:
        details = error.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Model server returned HTTP {error.code}: {details[:800]}") from error
    except (URLError, TimeoutError) as error:
        raise RuntimeError(f"Could not reach the local NEBULA endpoint: {error}") from error

    try:
        return str(result["choices"][0]["message"]["content"]).strip()
    except (KeyError, IndexError, TypeError) as error:
        raise RuntimeError("The model endpoint returned an unexpected Chat Completions response.") from error


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, required=True, help="JSONL test cases with prompts and review criteria.")
    parser.add_argument("--output", type=Path, default=Path("nebula-benchmark-results.json"))
    parser.add_argument("--base-url", default=os.getenv("NEBULA_API_BASE_URL", "http://127.0.0.1:8000/v1"))
    parser.add_argument("--model", default=os.getenv("NEBULA_MODEL", "nebula-space"))
    parser.add_argument("--fail-on-misses", action="store_true")
    args = parser.parse_args()

    if not args.cases.is_file():
        parser.error(f"Test file does not exist: {args.cases}")

    token = os.getenv("NEBULA_AUTH_TOKEN")
    results = []
    with args.cases.open("r", encoding="utf-8") as stream:
        for line_number, line in enumerate(stream, start=1):
            if not line.strip():
                continue
            case = json.loads(line)
            if not all(key in case for key in ("id", "prompt", "must_include")):
                raise SystemExit(f"line {line_number}: expected id, prompt and must_include")
            started = time.time()
            answer = ask_model(args.base_url, args.model, case["prompt"], token)
            normalized = answer.casefold()
            required = [term for term in case["must_include"] if term.casefold() not in normalized]
            forbidden = [
                term for term in case.get("must_not_include", [])
                if term.casefold() in normalized
            ]
            item = {
                "id": case["id"],
                "category": case.get("category", "unspecified"),
                "answer": answer,
                "missing_required_phrases": required,
                "forbidden_phrases_found": forbidden,
                "latency_seconds": round(time.time() - started, 2),
                "mechanical_smoke_check_passed": not required and not forbidden,
            }
            results.append(item)
            print(
                f"{item['id']}: {'PASS' if item['mechanical_smoke_check_passed'] else 'REVIEW'} "
                f"({item['latency_seconds']}s)"
            )

    passed = sum(1 for item in results if item["mechanical_smoke_check_passed"])
    report = {
        "model": args.model,
        "endpoint": args.base_url,
        "cases": len(results),
        "mechanical_smoke_checks_passed": passed,
        "mechanical_smoke_check_rate": round(passed / len(results), 4) if results else 0,
        "results": results,
        "warning": (
            "Phrase checks are not a scientific accuracy benchmark. A human reviewer must assess "
            "correctness, reasoning, uncertainty, sources, and safety before release."
        ),
    }
    args.output.write_text(json.dumps(report, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in (
        "model", "cases", "mechanical_smoke_checks_passed", "mechanical_smoke_check_rate", "warning"
    )}, indent=2))
    return 1 if args.fail_on_misses and passed != len(results) else 0


if __name__ == "__main__":
    sys.exit(main())
