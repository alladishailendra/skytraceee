#!/usr/bin/env python3
"""Launch the first SKYTRACE NEBULA Qwen3.8-27B LoRA run on Hugging Face GPU Jobs.

The launcher requires an authenticated Hugging Face account and an explicit
maximum USD budget. It checks the current Jobs hardware price before it submits
any paid compute. No token is written to the repository.
"""

from __future__ import annotations

import argparse
import os
import shlex
import sys


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--output-model-repo",
        default=None,
        help="Private Hugging Face model repo. Defaults to YOUR_ACCOUNT/skytrace-nebula-qwen38-27b.",
    )
    parser.add_argument("--flavor", default="rtx-pro-6000",
                        help="Hugging Face GPU flavor. Default is the 96 GB RTX PRO 6000.")
    parser.add_argument("--max-hours", type=float, default=4.0)
    parser.add_argument("--budget-usd", type=float, required=True,
                        help="Explicit maximum compute spend in USD. No paid job is submitted if it is too low.")
    parser.add_argument("--branch", default="redesign/observatory-console")
    parser.add_argument("--max-science-examples", type=int, default=3000)
    parser.add_argument("--max-steps", type=int, default=220)
    parser.add_argument("--name", default="skytrace-nebula-qwen38-27b-pilot")
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    if args.max_hours <= 0 or args.max_hours > 8:
        raise SystemExit("--max-hours must be greater than 0 and no more than 8 for the first pilot.")
    if args.max_science_examples < 1200 or args.max_science_examples > 10000:
        raise SystemExit("--max-science-examples must be between 1,200 and 10,000.")
    if args.max_steps < 10 or args.max_steps > 2000:
        raise SystemExit("--max-steps must be between 10 and 2,000.")

    try:
        from huggingface_hub import HfApi, get_token
    except ImportError as error:
        raise SystemExit("Install huggingface_hub>=1.0 first: python -m pip install -U huggingface_hub") from error

    token = os.environ.get("HF_TOKEN", "").strip() or (get_token() or "")
    if not token:
        raise SystemExit(
            "No Hugging Face login was found. Run hf auth login in this terminal first. "
            "Never paste the access token into chat or commit it."
        )

    api = HfApi(token=token)
    identity = api.whoami()
    namespace = str(identity.get("name", "")).strip()
    if not namespace:
        raise SystemExit("Could not determine the authenticated Hugging Face account name.")

    output_repo = args.output_model_repo or f"{namespace}/skytrace-nebula-qwen38-27b"
    if "/" not in output_repo:
        raise SystemExit("--output-model-repo must be in namespace/repository form.")

    hardware_options = api.list_jobs_hardware()
    hardware = next((item for item in hardware_options if item.name == args.flavor), None)
    if hardware is None:
        available = ", ".join(sorted(item.name for item in hardware_options if getattr(item, "accelerator", None)))
        raise SystemExit(f"GPU flavor {args.flavor!r} is not currently listed. Available GPU flavors: {available}")

    price_per_hour = float(hardware.unit_cost_usd) * 60.0
    max_compute_cost = price_per_hour * args.max_hours
    if args.budget_usd + 1e-9 < max_compute_cost:
        raise SystemExit(
            f"No job was submitted. Current {args.flavor} price is "
            f"{price_per_hour:.2f} USD/hour; {args.max_hours:g} hours can cost up to "
            f"{max_compute_cost:.2f} USD. Increase --budget-usd or reduce --max-hours."
        )

    availability = getattr(hardware, "availability", None)
    if availability == "not_available":
        raise SystemExit(f"{args.flavor} is currently marked unavailable. No paid job was submitted.")

    # Create/verify the private output repository before requesting GPU time.
    api.create_repo(
        repo_id=output_repo,
        repo_type="model",
        private=True,
        exist_ok=True,
    )

    branch = shlex.quote(args.branch)
    output_repo_shell = shlex.quote(output_repo)
    max_science_examples = str(args.max_science_examples)
    max_steps = str(args.max_steps)

    command = f"""set -euo pipefail
export HF_HOME=/workspace/hf-cache
mkdir -p /workspace
git clone --depth 1 --branch {branch} https://github.com/alladishailendra/skytraceee.git /workspace/skytrace
cd /workspace/skytrace
python -m pip install --upgrade pip
python -m pip install -r nebula/training/requirements-qwen38-27b.txt
python nebula/training/build_seed_dataset.py \\
  --output-dir /workspace/nebula-data/raw \\
  --max-science-examples {max_science_examples} \\
  --include-astronomer-feedback
python nebula/training/prepare_dataset.py \\
  --input /workspace/nebula-data/raw/raw-instructions.jsonl \\
  --output-dir /workspace/nebula-data/processed \\
  --eval-fraction 0.05
python nebula/training/train_qwen38_27b_qlora.py \\
  --model Qwen/Qwen3.8-27B \\
  --data-dir /workspace/nebula-data/processed \\
  --output-dir /workspace/nebula-output \\
  --hub-model-id {output_repo_shell} \\
  --max-steps {max_steps}
"""

    job = api.run_job(
        name=args.name,
        image="pytorch/pytorch:2.6.0-cuda12.4-cudnn9-devel",
        command=["bash", "-lc", command],
        flavor=args.flavor,
        timeout=f"{args.max_hours:g}h",
        secrets={"HF_TOKEN": token},
        env={
            "HF_HOME": "/workspace/hf-cache",
            "NEBULA_BASE_MODEL": "Qwen/Qwen3.8-27B",
            "NEBULA_OUTPUT_MODEL_REPO": output_repo,
        },
        token=token,
    )

    print("Submitted Hugging Face Job:", job.id)
    print("Job page:", job.url)
    print("Private adapter repo:", f"https://huggingface.co/{output_repo}")
    print(
        f"Maximum compute estimate: {max_compute_cost:.2f} USD "
        f"({args.max-hours if False else args.max_hours:g} hours at {price_per_hour:.2f} USD/hour)"
    )
    print("Monitor with: hf jobs inspect " + str(job.id))
    print("Logs with: hf jobs logs " + str(job.id))
    print("The job is asynchronous. A trained adapter exists only after the job succeeds and uploads its weights.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
