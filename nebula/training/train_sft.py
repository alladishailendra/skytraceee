#!/usr/bin/env python3
"""Adapt an explicitly selected foundation checkpoint using reviewed NEBULA data."""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, help="Approved Hugging Face model ID or local checkpoint path.")
    parser.add_argument("--data-dir", type=Path, required=True, help="Directory containing train.jsonl and eval.jsonl.")
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--full-finetune", action="store_true", help="Update all weights instead of training a LoRA adapter.")
    parser.add_argument("--epochs", type=float, default=2.0)
    parser.add_argument("--learning-rate", type=float, default=None)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--gradient-accumulation", type=int, default=16)
    parser.add_argument("--max-length", type=int, default=4096)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--assistant-only-loss",
        action="store_true",
        help="Mask user/system tokens. Use only when the selected model chat template supports assistant generation markers.",
    )
    parser.add_argument("--bf16", action="store_true")
    parser.add_argument("--trust-remote-code", action="store_true")
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    train_file = args.data_dir / "train.jsonl"
    eval_file = args.data_dir / "eval.jsonl"
    manifest_file = args.data_dir / "manifest.json"
    for path in (train_file, eval_file):
        if not path.is_file():
            raise SystemExit(f"Missing prepared dataset file: {path}")
    if not manifest_file.is_file():
        raise SystemExit("Missing manifest.json. Run prepare_dataset.py first.")

    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    if manifest.get("training_examples", 0) < 10 or manifest.get("evaluation_examples", 0) < 1:
        raise SystemExit("The reviewed dataset is too small for this training configuration.")

    try:
        import torch
        from datasets import load_dataset
        from peft import LoraConfig
        from trl import SFTConfig, SFTTrainer
    except ImportError as error:
        raise SystemExit(
            "Training packages are not installed. Run: pip install -r nebula/training/requirements.txt"
        ) from error

    if args.batch_size < 1 or args.gradient_accumulation < 1:
        raise SystemExit("Batch size and gradient accumulation must be positive.")
    if args.max_length < 512:
        raise SystemExit("max-length must be at least 512 tokens.")

    dtype = torch.bfloat16 if args.bf16 else "auto"
    default_lr = 2e-5 if args.full_finetune else 1e-4
    learning_rate = args.learning_rate or default_lr

    dataset = load_dataset(
        "json",
        data_files={"train": str(train_file), "eval": str(eval_file)},
    )

    training_args = SFTConfig(
        output_dir=str(args.output_dir),
        num_train_epochs=args.epochs,
        learning_rate=learning_rate,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        gradient_accumulation_steps=args.gradient_accumulation,
        max_length=args.max_length,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=3,
        logging_steps=10,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        gradient_checkpointing=True,
        gradient_checkpointing_kwargs={"use_reentrant": False},
        bf16=args.bf16,
        fp16=False,
        report_to="none",
        seed=args.seed,
        model_init_kwargs={
            "trust_remote_code": args.trust_remote_code,
            "dtype": dtype,
        },
        assistant_only_loss=args.assistant_only_loss,
    )

    adapter_config = None if args.full_finetune else LoraConfig(
        r=32,
        lora_alpha=64,
        lora_dropout=0.05,
        bias="none",
        task_type="CAUSAL_LM",
        target_modules="all-linear",
    )

    trainer = SFTTrainer(
        model=args.model,
        args=training_args,
        train_dataset=dataset["train"],
        eval_dataset=dataset["eval"],
        peft_config=adapter_config,
    )

    trainer.train()
    metrics = trainer.evaluate()
    final_dir = args.output_dir / "final"
    final_dir.mkdir(parents=True, exist_ok=True)

    if args.full_finetune:
        trainer.save_model(str(final_dir))
    else:
        # vLLM serves a merged checkpoint. Keep the adapter artifact separately
        # as well, so the training result can be audited and continued later.
        adapter_dir = args.output_dir / "adapter"
        trainer.save_model(str(adapter_dir))
        if not hasattr(trainer.model, "merge_and_unload"):
            raise RuntimeError("The trained PEFT model cannot be merged; retain the adapter and use a vLLM LoRA serving configuration.")
        merged_model = trainer.model.merge_and_unload()
        merged_model.save_pretrained(str(final_dir), safe_serialization=True)

    trainer.processing_class.save_pretrained(str(final_dir))

    run_metadata = {
        "base_model": args.model,
        "training_mode": "full_finetune" if args.full_finetune else "lora_adapter_merged_for_serving",
        "learning_rate": learning_rate,
        "epochs": args.epochs,
        "max_length": args.max_length,
        "seed": args.seed,
        "dataset_manifest": str(manifest_file),
        "evaluation_metrics": metrics,
        "warning": "This is a domain-adaptation run, not foundation pretraining from random initialization.",
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "nebula-run.json").write_text(
        json.dumps(run_metadata, indent=2, default=str) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(run_metadata, indent=2, default=str))


if __name__ == "__main__":
    main()
