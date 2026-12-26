#!/usr/bin/env python3
"""Continue causal-language-model pretraining on a reviewed NEBULA science corpus."""

from __future__ import annotations

import argparse
import json
from pathlib import Path


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model", required=True, help="Approved foundation model ID or local checkpoint path.")
    parser.add_argument("--data-dir", type=Path, required=True, help="Contains train.jsonl and eval.jsonl with a text field.")
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--epochs", type=float, default=1.0)
    parser.add_argument("--learning-rate", type=float, default=2e-5)
    parser.add_argument("--block-size", type=int, default=2048)
    parser.add_argument("--batch-size", type=int, default=1)
    parser.add_argument("--gradient-accumulation", type=int, default=32)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--bf16", action="store_true")
    parser.add_argument("--trust-remote-code", action="store_true")
    return parser.parse_args()


def main() -> None:
    args = parse_args()

    train_file = args.data_dir / "train.jsonl"
    eval_file = args.data_dir / "eval.jsonl"
    manifest_file = args.data_dir / "manifest.json"
    for path in (train_file, eval_file, manifest_file):
        if not path.is_file():
            raise SystemExit(f"Missing corpus preparation output: {path}")

    manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
    if manifest.get("training_documents", 0) < 10 or manifest.get("evaluation_documents", 0) < 1:
        raise SystemExit("The reviewed corpus is too small for this continued-pretraining run.")
    if args.block_size < 512:
        raise SystemExit("--block-size must be at least 512 tokens.")
    if args.batch_size < 1 or args.gradient_accumulation < 1:
        raise SystemExit("Batch size and gradient accumulation must be positive.")

    try:
        import torch
        from datasets import load_dataset
        from transformers import (
            AutoModelForCausalLM,
            AutoTokenizer,
            DataCollatorForLanguageModeling,
            Trainer,
            TrainingArguments,
        )
    except ImportError as error:
        raise SystemExit(
            "Training packages are not installed. Run: pip install -r nebula/training/requirements.txt"
        ) from error

    dtype = torch.bfloat16 if args.bf16 else "auto"
    tokenizer = AutoTokenizer.from_pretrained(
        args.model,
        trust_remote_code=args.trust_remote_code,
    )
    if tokenizer.eos_token is None:
        raise SystemExit("The selected tokenizer must define an EOS token.")
    if tokenizer.pad_token is None:
        tokenizer.pad_token = tokenizer.eos_token

    model = AutoModelForCausalLM.from_pretrained(
        args.model,
        torch_dtype=dtype,
        trust_remote_code=args.trust_remote_code,
    )
    model.config.use_cache = False

    raw = load_dataset(
        "json",
        data_files={"train": str(train_file), "eval": str(eval_file)},
    )

    def tokenize_batch(batch):
        return tokenizer(batch["text"], add_special_tokens=True, truncation=False)

    tokenized = raw.map(
        tokenize_batch,
        batched=True,
        remove_columns=raw["train"].column_names,
        desc="Tokenizing approved science corpus",
    )

    block_size = min(args.block_size, int(tokenizer.model_max_length))

    def group_texts(examples):
        concatenated = {key: sum(examples[key], []) for key in examples}
        total_length = len(concatenated["input_ids"])
        total_length = (total_length // block_size) * block_size
        if total_length == 0:
            return {key: [] for key in concatenated}
        result = {
            key: [values[index:index + block_size] for index in range(0, total_length, block_size)]
            for key, values in concatenated.items()
        }
        result["labels"] = [sequence.copy() for sequence in result["input_ids"]]
        return result

    grouped = tokenized.map(
        group_texts,
        batched=True,
        desc="Packing contiguous token blocks",
    )
    if len(grouped["train"]) == 0 or len(grouped["eval"]) == 0:
        raise SystemExit("Tokenization produced no full training/evaluation blocks. Lower block-size or add more source text.")

    training_args = TrainingArguments(
        output_dir=str(args.output_dir),
        num_train_epochs=args.epochs,
        learning_rate=args.learning_rate,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        gradient_accumulation_steps=args.gradient_accumulation,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=3,
        load_best_model_at_end=True,
        metric_for_best_model="eval_loss",
        greater_is_better=False,
        warmup_ratio=0.03,
        lr_scheduler_type="cosine",
        weight_decay=0.1,
        logging_steps=10,
        gradient_checkpointing=True,
        bf16=args.bf16,
        fp16=False,
        report_to="none",
        seed=args.seed,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=grouped["train"],
        eval_dataset=grouped["eval"],
        data_collator=DataCollatorForLanguageModeling(tokenizer=tokenizer, mlm=False),
    )
    trainer.train()
    metrics = trainer.evaluate()
    trainer.save_model(str(args.output_dir / "final"))
    tokenizer.save_pretrained(str(args.output_dir / "final"))

    report = {
        "base_model": args.model,
        "method": "continued_causal_language_model_pretraining",
        "block_size": block_size,
        "epochs": args.epochs,
        "learning_rate": args.learning_rate,
        "seed": args.seed,
        "dataset_manifest": str(manifest_file),
        "evaluation_metrics": metrics,
        "warning": "This continues pretraining from an existing foundation checkpoint. It is not training a foundation model from random initialization.",
    }
    args.output_dir.mkdir(parents=True, exist_ok=True)
    (args.output_dir / "nebula-pretraining-run.json").write_text(
        json.dumps(report, indent=2, default=str) + "\n",
        encoding="utf-8",
    )
    print(json.dumps(report, indent=2, default=str))


if __name__ == "__main__":
    main()
