#!/usr/bin/env python3
"""Launch the NEBULA Qwen3.8-27B training job on Hugging Face GPU compute.

This launcher requires an explicit budget cap and a Hugging Face account with
available Jobs credits. It never stores the access token in source control.
"""

from __future__ import annotations

import argparse
import os
import shlex
import sys

# Published Hugging Face Jobs list prices checked 2026-12-27.
# Always re-check live hardware availability and pricing before submission.
RATES_USD_PER_HOUR = {
    "rtx-pro-6000": 2.75,
    "l40sx1": 1.80,
    "a100-large": 2.50,
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dataset-repo", required=True,
                        help="Dataset repo with train.jsonl, eval.jsonl and manifest.json.")
    parser.add_argument("--output-model-repo", required=True,
                        help="Private Hub repo for the trained adapter, e.g. username/skytrace-nebula-qwen38-27b.")
    parser.add_argument("--flavor", choices=sorted(RATES_USD_PER_HOUR), default="rtx-pro-6000")
    parser.add_argument("--max-hours", type=float, default=4.0)
    parser.add_argument("--budget-usd", type=float, required=True,
                        help="Explicit maximum GPU budget in USD; the job is not submitted if the time cap exceeds it.")
    parser.add_argument("--branch", default="redesign/observatory-console")
    parser.add_argument("--max-length", type=int, default=2048)
    parser.add_argument("--scheduling-timeout", default="30m")
    parser.add_argument("--name", default="skytrace-nebula-qwen38-27b")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    if args.max_hours <= 0 or args.max_hours > 24:
        raise SystemExit("--max-hours must be greater than 0 and no more than 24.")
    if args.max_length < 512 or args.max_length > 8192:
        raise SystemExit("--max-length must be between 512 and 8192.")

    try:
        from huggingface_hub import get_token, run_job
    except ImportError as error:
        raise SystemExit("Install huggingface_hub>=0.30 first: pip install -U huggingface_hub") from error

    token = os.environ.get("HF_TOKEN", "").strip() or (get_token() or "")
    if not token:
        raise SystemExit(
            "No Hugging Face token found. Run hf auth login or export HF_TOKEN in your private terminal. "
            "Never paste the token into chat or commit it."
        )

    hourly_rate = RATES_USD_PER_HOUR[args.flavor]
    maximum_estimate = hourly_rate * args.max_hours
    if args.budget_usd < maximum_estimate:
        raise SystemExit(
            f"Budget cap is too low. The selected time limit could cost up to "
            f"{maximum_estimate:.2f} USD at the currently listed {hourly_rate:.2f} USD/hour "
            f"rate for {args.flavor}. No job was launched."
        )

    dataset_repo = shlex.quote(args.dataset_repo)
    output_repo = shlex.quote(args.output_model_repo)
    branch = shlex.quote(args.branch)
    max_length = str(args.max_length)

    command = f"""set -euo pipefail
export HF_HOME=/workspace/hf-cache
mkdir -p /workspace
git clone --depth 1 --branch {branch} https://github.com/alladishailendra/skytraceee.git /workspace/skytrace
cd /workspace/skytrace
python -m pip install --upgrade pip
python -m pip install -r nebula/training/requirements-qwen38-27b.txt
hf download {dataset_repo} --repo-type dataset --local-dir /workspace/nebula-data
python nebula/training/train_qwen38_27b_qlora.py \\
  --model Qwen/Qwen3.8-27B \\
  --data-dir /workspace/nebula-data \\
  --output-dir /workspace/nebula-output \\
  --hub-model-id {output_repo} \\
  --max-length {max_length}
"""

    job = run_job(
        name=args.name,
        image="pytorch/pytorch:2.6.0-cuda12.4-cudnn9-devel",
        command=["bash", "-lc", command],
        flavor=args.flavor,
        timeout=f"{args.max_hours:g}h",
        scheduling_timeout=args.scheduling_timeout,
        secrets={"HF_TOKEN": token},
        env={
            "NEBULA_DATASET_REPO": args.dataset_repo,
            "NEBULA_OUTPUT_MODEL_REPO": args.output_model_repo,
            "NEBULA_BASE_MODEL": "Qwen/Qwen3.8-27B",
        },
    )

    print(f"Submitted Hugging Face Job: {job.id}")
    print(f"Private adapter repo: https://huggingface.co/{args.output_model_repo}")
    print(f"Maximum GPU budget: {maximum_estimate:.2f} USD (time cap: {args.max_hours:g} hours)")
    print("Monitor with: hf jobs inspect " + str(job.id))
    print("Logs with: hf jobs logs " + str(job.id))
    return 0


if __name__ == "__main__":
    sys.exit(main())
