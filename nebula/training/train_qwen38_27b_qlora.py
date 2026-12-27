#!/usr/bin/env python3
"""Train and publish the first SKYTRACE NEBULA Qwen3.8-27B astronomy adapter.

Uses the model-aware ms-swift Qwen3.8/Qwen3.5-family training path. This is a
27B foundation-model LoRA adaptation, not a small-model run or from-scratch
pretraining. The vision tower is frozen because this first dataset is text-only.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

DEFAULT_MODEL = "Qwen/Qwen3.8-27B"
MIN_TRAIN_EXAMPLES = 1000
MIN_EVAL_EXAMPLES = 50
MIN_GPU_MEMORY_GB = 80.0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--hub-model-id", required=True)
    parser.add_argument("--epochs", type=float, default=1.0)
    parser.add_argument("--learning-rate", type=float, default=1e-4)
    parser.add_argument("--max-length", type=int, default=2048)
    parser.add_argument("--max-steps", type=int, default=220,
                        help="Hard cap on optimizer steps for the first bounded pilot.")
    parser.add_argument("--gradient-accumulation", type=int, default=16)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--min-vram-gb", type=float, default=MIN_GPU_MEMORY_GB)
    return parser.parse_args()


def find_adapter_checkpoint(output_dir: Path) -> Path:
    configs = list(output_dir.rglob("adapter_config.json"))
    candidates = [
        directory for directory in (path.parent for path in configs)
        if any((directory / name).is_file() for name in (
            "adapter_model.safetensors",
            "adapter_model.bin",
            "adapter_model.safetensors.index.json",
        ))
    ]
    if not candidates:
        raise RuntimeError(
            "ms-swift completed without a discoverable LoRA adapter. "
            "Inspect the Swift training logs and the output directory."
        )

    def score(path: Path) -> tuple[int, float]:
        name = path.name
        if name == "checkpoint-final":
            return (2, path.stat().st_mtime)
        if name.startswith("checkpoint-"):
            digits = "".join(character for character in name if character.isdigit())
            return (1, float(digits or 0))
        return (0, path.stat().st_mtime)

    return max(candidates, key=score)


def main() -> int:
    args = parse_args()
    train_file = args.data_dir / "train.jsonl"
    eval_file = args.data_dir / "eval.jsonl"
    manifest_file = args.data_dir / "manifest.json"
    seed_manifest_file = args.data_dir.parent / "raw" / "seed-manifest.json"

    for path in (train_file, eval_file, manifest_file):
        if not path.is_file():
            raise SystemExit(f"Missing prepared NEBULA dataset file: {path}")

    manifest_bytes = manifest_file.read_bytes()
    manifest = json.loads(manifest_bytes)
    train_count = int(manifest.get("training_examples", 0))
    eval_count = int(manifest.get("evaluation_examples", 0))
    source_count = int(manifest.get("distinct_sources", 0))

    if train_count < MIN_TRAIN_EXAMPLES:
        raise SystemExit(
            f"Training blocked: {train_count} train examples found; "
            f"at least {MIN_TRAIN_EXAMPLES} are required."
        )
    if eval_count < MIN_EVAL_EXAMPLES:
        raise SystemExit(
            f"Training blocked: {eval_count} held-out examples found; "
            f"at least {MIN_EVAL_EXAMPLES} are required."
        )
    if source_count < 1:
        raise SystemExit("Training blocked: the dataset manifest contains no source provenance.")

    token = os.environ.get("HF_TOKEN", "").strip()
    if not token:
        raise SystemExit("HF_TOKEN is missing. Authenticate with hf auth login before launching the private training job.")

    if args.max_length < 512 or args.max_length > 4096:
        raise SystemExit("--max-length must be between 512 and 4096 for this pilot.")
    if args.max_steps < 10 or args.max_steps > 2000:
        raise SystemExit("--max-steps must be between 10 and 2000.")

    try:
        import torch
        from huggingface_hub import HfApi
    except ImportError as error:
        raise SystemExit("Install ms-swift, bitsandbytes and huggingface_hub first.") from error

    if not torch.cuda.is_available():
        raise SystemExit("NEBULA Qwen3.8-27B QLoRA requires an NVIDIA CUDA GPU. No CUDA device is visible.")
    devices = [
        {
            "name": torch.cuda.get_device_name(index),
            "memory_gb": round(torch.cuda.get_device_properties(index).total_memory / (1024 ** 3), 1),
        }
        for index in range(torch.cuda.device_count())
    ]
    total_vram = sum(item["memory_gb"] for item in devices)
    if total_vram < args.min_vram_gb:
        raise SystemExit(
            f"Insufficient GPU memory: {total_vram:.1f} GB visible; "
            f"this Qwen3.8-27B QLoRA recipe requires at least {args.min_vram_gb:.1f} GB."
        )
    if not torch.cuda.is_bf16_supported():
        raise SystemExit("The selected GPU must support bfloat16 for this QLoRA recipe.")

    args.output_dir.mkdir(parents=True, exist_ok=True)
    swift_version = subprocess.run(
        ["swift", "--version"],
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()

    command = [
        "swift", "sft",
        "--model", args.model,
        "--model_type", "qwen3_5",
        "--dataset", str(train_file),
        "--val_dataset", str(eval_file),
        "--tuner_type", "lora",
        "--quant_method", "bnb",
        "--quant_bits", "4",
        "--bnb_4bit_compute_dtype", "bfloat16",
        "--bnb_4bit_quant_type", "nf4",
        "--bnb_4bit_use_double_quant", "true",
        "--torch_dtype", "bfloat16",
        "--lora_rank", "8",
        "--lora_alpha", "32",
        "--target_modules", "all-linear",
        "--freeze_vit", "true",
        "--freeze_aligner", "true",
        "--num_train_epochs", str(args.epochs),
        "--max_steps", str(args.max_steps),
        "--per_device_train_batch_size", "1",
        "--per_device_eval_batch_size", "1",
        "--gradient_accumulation_steps", str(args.gradient_accumulation),
        "--gradient_checkpointing", "true",
        "--learning_rate", str(args.learning_rate),
        "--warmup_ratio", "0.05",
        "--max_length", str(args.max_length),
        "--eval_strategy", "steps",
        "--eval_steps", "50",
        "--save_strategy", "steps",
        "--save_steps", "50",
        "--save_total_limit", "2",
        "--save_only_model", "true",
        "--logging_steps", "10",
        "--dataloader_num_workers", "4",
        "--dataset_num_proc", "4",
        "--report_to", "none",
        "--seed", str(args.seed),
        "--output_dir", str(args.output_dir / "swift-output"),
    ]

    environment = os.environ.copy()
    environment["USE_SWIFT_V5"] = "1"
    environment["HF_TOKEN"] = token
    print("Starting model-aware ms-swift command:", " ".join(command), flush=True)
    subprocess.run(command, check=True, env=environment)

    adapter_source = find_adapter_checkpoint(args.output_dir / "swift-output")
    adapter_dir = args.output_dir / "adapter"
    if adapter_dir.exists():
        shutil.rmtree(adapter_dir)
    shutil.copytree(adapter_source, adapter_dir)

    api = HfApi(token=token)
    api.create_repo(
        repo_id=args.hub_model_id,
        repo_type="model",
        private=True,
        exist_ok=True,
    )

    seed_manifest = {}
    if seed_manifest_file.is_file():
        seed_manifest = json.loads(seed_manifest_file.read_text(encoding="utf-8"))

    run_metadata = {
        "run_name": "SKYTRACE-NEBULA-Qwen3.8-27B-LoRA",
        "base_model": args.model,
        "base_model_license": "Apache-2.0 (verify current model card before redistribution)",
        "training_framework": swift_version,
        "method": "ms-swift supervised fine-tuning with LoRA and 4-bit BNB NF4 quantization",
        "vision_tower": "frozen; the initial training corpus is text-only",
        "train_examples": train_count,
        "evaluation_examples": eval_count,
        "distinct_sources": source_count,
        "dataset_manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
        "seed_dataset_summary": seed_manifest,
        "max_length": args.max_length,
        "max_steps": args.max_steps,
        "epochs": args.epochs,
        "learning_rate": args.learning_rate,
        "gradient_accumulation": args.gradient_accumulation,
        "seed": args.seed,
        "gpu_devices": devices,
        "hub_model_id": args.hub_model_id,
        "job_id": os.environ.get("HF_JOB_ID"),
        "limitations": [
            "This is a Qwen3.8-27B LoRA adapter, not a new foundation model trained from random initialization.",
            "The seed science-QA dataset is synthetic; the astronomer-chat records are prior chatbot responses filtered by positive feedback.",
            "This pilot is not expert-verified and must not be advertised as scientifically accurate without independent evaluation.",
            "The vision encoder and multimodal alignment weights are frozen in this text-only SFT run.",
        ],
    }
    metadata_path = args.output_dir / "nebula-run.json"
    metadata_path.write_text(json.dumps(run_metadata, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")

    api.upload_folder(
        repo_id=args.hub_model_id,
        repo_type="model",
        folder_path=str(adapter_dir),
        path_in_repo="adapter",
        commit_message="Upload trained SKYTRACE NEBULA Qwen3.8-27B LoRA adapter",
    )
    api.upload_file(
        repo_id=args.hub_model_id,
        repo_type="model",
        path_or_fileobj=str(metadata_path),
        path_in_repo="nebula-run.json",
        commit_message="Record NEBULA training provenance",
    )

    print(json.dumps({
        "status": "training_complete",
        "base_model": args.model,
        "adapter_repo": args.hub_model_id,
        "adapter_directory": str(adapter_dir),
        "train_examples": train_count,
        "evaluation_examples": eval_count,
        "gpu_devices": devices,
        "metadata": str(metadata_path),
    }, indent=2), flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
