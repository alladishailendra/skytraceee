#!/usr/bin/env python3
"""Train a SKYTRACE NEBULA astronomy adapter on Qwen3.8-27B using 4-bit QLoRA.

This is a 27B-parameter foundation model adaptation, not a small-model run and
not foundation pretraining from random initialization.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
from pathlib import Path

DEFAULT_MODEL = "Qwen/Qwen3.8-27B"
MIN_TRAIN_EXAMPLES = 1000
MIN_EVAL_EXAMPLES = 50
MIN_DISTINCT_SOURCES = 10


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", default=DEFAULT_MODEL)
    parser.add_argument("--data-dir", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--hub-model-id", required=True, help="Destination model repo, e.g. username/skytrace-nebula-qwen38-27b.")
    parser.add_argument("--epochs", type=float, default=1.0)
    parser.add_argument("--learning-rate", type=float, default=5e-6)
    parser.add_argument("--max-length", type=int, default=2048)
    parser.add_argument("--gradient-accumulation", type=int, default=16)
    parser.add_argument("--eval-steps", type=int, default=100)
    parser.add_argument("--save-steps", type=int, default=100)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--min-vram-gb", type=float, default=40.0)
    parser.add_argument("--allow-smaller-dataset", action="store_true",
                        help="Research-only pilot override. Do not use the result as a production checkpoint.")
    return parser.parse_args()


def main() -> int:
    args = parse_args()

    train_file = args.data_dir / "train.jsonl"
    eval_file = args.data_dir / "eval.jsonl"
    manifest_file = args.data_dir / "manifest.json"
    for path in (train_file, eval_file, manifest_file):
        if not path.is_file():
            raise SystemExit(f"Missing prepared NEBULA dataset file: {path}")

    manifest_bytes = manifest_file.read_bytes()
    manifest = json.loads(manifest_bytes)
    train_count = int(manifest.get("training_examples", 0))
    eval_count = int(manifest.get("evaluation_examples", 0))
    source_count = int(manifest.get("distinct_sources", 0))

    if not args.allow_smaller_dataset:
        if train_count < MIN_TRAIN_EXAMPLES:
            raise SystemExit(
                f"Training blocked: {train_count} train examples found; "
                f"NEBULA Qwen3.8-27B requires at least {MIN_TRAIN_EXAMPLES} reviewed examples for this run."
            )
        if eval_count < MIN_EVAL_EXAMPLES:
            raise SystemExit(
                f"Training blocked: {eval_count} evaluation examples found; "
                f"at least {MIN_EVAL_EXAMPLES} held-out examples are required."
            )
        if source_count < MIN_DISTINCT_SOURCES:
            raise SystemExit(
                f"Training blocked: only {source_count} distinct sources; "
                f"at least {MIN_DISTINCT_SOURCES} independently reviewed sources are required."
            )

    token = os.environ.get("HF_TOKEN", "").strip()
    if not token:
        raise SystemExit("Set HF_TOKEN as an environment secret so the trained adapter can be saved to its private model repository.")

    if args.max_length < 512 or args.max_length > 8192:
        raise SystemExit("--max-length must be between 512 and 8192 for this first QLoRA recipe.")

    try:
        import torch
        from datasets import load_dataset
        from huggingface_hub import HfApi
        from peft import LoraConfig, prepare_model_for_kbit_training
        from transformers import AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig
        from trl import SFTConfig, SFTTrainer
    except ImportError as error:
        raise SystemExit(
            "Missing training packages. Install nebula/training/requirements-qwen38-27b.txt first."
        ) from error

    if not torch.cuda.is_available():
        raise SystemExit(
            "Qwen3.8-27B QLoRA requires a CUDA GPU. This process has no CUDA device; "
            "use a 48 GB or larger NVIDIA GPU runner."
        )

    gpu_devices = [
        {
            "name": torch.cuda.get_device_name(index),
            "memory_gb": round(torch.cuda.get_device_properties(index).total_memory / (1024 ** 3), 1),
        }
        for index in range(torch.cuda.device_count())
    ]
    total_vram = sum(item["memory_gb"] for item in gpu_devices)
    if total_vram < args.min_vram_gb:
        raise SystemExit(
            f"Insufficient visible GPU memory: {total_vram:.1f} GB; "
            f"this run requires at least {args.min_vram_gb:.1f} GB across visible GPUs."
        )
    if not torch.cuda.is_bf16_supported():
        raise SystemExit("The selected GPU must support bfloat16 for this QLoRA configuration.")

    tokenizer = AutoTokenizer.from_pretrained(args.model, token=token)
    if not tokenizer.chat_template:
        raise SystemExit("The selected model tokenizer has no chat template; refusing to train on incorrectly formatted conversations.")
    if "{% generation" not in tokenizer.chat_template:
        raise SystemExit(
            "The tokenizer chat template does not expose assistant-generation spans. "
            "Do not silently train user prompts as target answers; add a verified template before proceeding."
        )

    quantization = BitsAndBytesConfig(
        load_in_4bit=True,
        bnb_4bit_quant_type="nf4",
        bnb_4bit_use_double_quant=True,
        bnb_4bit_compute_dtype=torch.bfloat16,
    )

    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        token=token,
        quantization_config=quantization,
        torch_dtype=torch.bfloat16,
        device_map="auto",
        low_cpu_mem_usage=True,
    )
    model.config.use_cache = False
    model = prepare_model_for_kbit_training(
        model,
        use_gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
    )

    datasets = load_dataset(
        "json",
        data_files={
            "train": str(train_file),
            "eval": str(eval_file),
        },
    )
    if len(datasets["train"]) != train_count or len(datasets["eval"]) != eval_count:
        raise SystemExit("Manifest example counts do not match the JSONL files. Rebuild the prepared dataset.")

    lora = LoraConfig(
        r=32,
        lora_alpha=64,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules="all-linear",
    )

    args.output_dir.mkdir(parents=True, exist_ok=True)
    adapter_dir = args.output_dir / "adapter"

    training_config = SFTConfig(
        output_dir=str(args.output_dir / "checkpoints"),
        num_train_epochs=args.epochs,
        learning_rate=args.learning_rate,
        per_device_train_batch_size=1,
        per_device_eval_batch_size=1,
        gradient_accumulation_steps=args.gradient_accumulation,
        max_length=args.max_length,
        eval_strategy="steps",
        eval_steps=args.eval_steps,
        save_strategy="steps",
        save_steps=args.save_steps,
        save_total_limit=2,
        logging_steps=10,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        warmup_ratio=0.03,
        lr_scheduler_type="cosine",
        weight_decay=0.01,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        bf16=True,
        fp16=False,
        assistant_only_loss=True,
        packing=False,
        report_to="none",
        seed=args.seed,
        dataset_num_proc=4,
    )

    trainer = SFTTrainer(
        model=model,
        args=training_config,
        train_dataset=datasets["train"],
        eval_dataset=datasets["eval"],
        peft_config=lora,
        processing_class=tokenizer,
    )

    trainer.train()
    evaluation_metrics = trainer.evaluate()
    trainer.save_model(str(adapter_dir))
    tokenizer.save_pretrained(str(adapter_dir))

    run_metadata = {
        "run_name": "SKYTRACE-NEBULA-Qwen3.8-27B-QLoRA",
        "base_model": args.model,
        "base_model_license": "Apache-2.0 (verify current base-model terms before redistribution)",
        "method": "4-bit NF4 QLoRA supervised fine-tuning",
        "train_examples": train_count,
        "evaluation_examples": eval_count,
        "distinct_sources": source_count,
        "dataset_manifest_sha256": hashlib.sha256(manifest_bytes).hexdigest(),
        "max_length": args.max_length,
        "epochs": args.epochs,
        "learning_rate": args.learning_rate,
        "gradient_accumulation": args.gradient_accumulation,
        "seed": args.seed,
        "gpu_devices": gpu_devices,
        "evaluation_metrics": evaluation_metrics,
        "limitations": [
            "This produces a NEBULA LoRA adapter; the original Qwen3.8-27B checkpoint remains the frozen base.",
            "This is supervised domain adaptation, not foundation pretraining from random initialization.",
            "Loss and phrase matching do not establish scientific correctness; evaluate held-out answers with subject-matter reviewers.",
        ],
    }
    metadata_path = args.output_dir / "nebula-run.json"
    metadata_path.write_text(json.dumps(run_metadata, indent=2, default=str) + "\n", encoding="utf-8")

    api = HfApi(token=token)
    api.create_repo(
        repo_id=args.hub_model_id,
        repo_type="model",
        private=True,
        exist_ok=True,
    )
    api.upload_folder(
        repo_id=args.hub_model_id,
        repo_type="model",
        folder_path=str(adapter_dir),
        path_in_repo="adapter",
        commit_message="Upload trained SKYTRACE NEBULA Qwen3.8-27B adapter",
    )
    api.upload_file(
        repo_id=args.hub_model_id,
        repo_type="model",
        path_or_fileobj=str(metadata_path),
        path_in_repo="nebula-run.json",
        commit_message="Record NEBULA training provenance and evaluation metrics",
    )

    print(json.dumps({
        "status": "training_complete",
        "base_model": args.model,
        "adapter_repo": args.hub_model_id,
        "adapter_directory": str(adapter_dir),
        "evaluation_metrics": evaluation_metrics,
        "metadata": str(metadata_path),
    }, indent=2, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
