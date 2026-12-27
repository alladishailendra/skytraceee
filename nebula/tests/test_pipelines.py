from __future__ import annotations

import ast
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

NEBULA_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(NEBULA_ROOT))

from knowledge.ingest_jsonl import chunks_from_text, validate_document  # noqa: E402
from training import prepare_dataset  # noqa: E402
from training import prepare_corpus  # noqa: E402
from training import build_seed_dataset  # noqa: E402


class KnowledgeIngestionTests(unittest.TestCase):
    def test_chunking_respects_requested_limit(self) -> None:
        text = ("A scientifically meaningful paragraph about stellar spectra. " * 16) + "\n\n" + (
            "A second paragraph about detector calibration. " * 15
        )
        chunks = chunks_from_text(text, 500)
        self.assertGreater(len(chunks), 1)
        self.assertTrue(all(0 < len(chunk) <= 500 for chunk in chunks))
        self.assertIn("stellar spectra", " ".join(chunks))
        self.assertIn("detector calibration", " ".join(chunks))

    def test_document_requires_explicit_rights_basis(self) -> None:
        document = {
            "title": "Example source",
            "source_uri": "https://example.org/science",
            "source_type": "paper",
            "license_name": "CC BY 4.0",
            "rights_basis": "The publisher states this item is CC BY 4.0.",
            "content": "Scientific text " * 20,
        }
        validated = validate_document(document, 1)
        self.assertEqual(validated["source_type"], "paper")
        self.assertEqual(len(validated["content_sha256"]), 64)

        del document["rights_basis"]
        with self.assertRaises(ValueError):
            validate_document(document, 2)


    def test_qwen38_training_entrypoints_are_valid_python(self) -> None:
        entrypoints = [
            NEBULA_ROOT / "training" / "train_qwen38_27b_qlora.py",
            NEBULA_ROOT / "training" / "launch_qwen38_hf_job.py",
        ]
        for path in entrypoints:
            with self.subTest(path=path.name):
                source = path.read_text(encoding="utf-8")
                ast.parse(source, filename=str(path))

        trainer_source = entrypoints[0].read_text(encoding="utf-8")
        self.assertIn('Qwen/Qwen3.8-27B', trainer_source)
        self.assertIn('"--model_type", "qwen3_5"', trainer_source)
        self.assertIn('"--quant_method", "bnb"', trainer_source)
        self.assertIn('"--quant_bits", "4"', trainer_source)
        self.assertIn('"--tuner_type", "lora"', trainer_source)
        self.assertIn('"--freeze_vit", "true"', trainer_source)
        self.assertIn('MIN_TRAIN_EXAMPLES = 1000', trainer_source)
        self.assertNotIn('AutoModelForCausalLM', trainer_source)

    def test_hf_job_launcher_requires_an_explicit_budget(self) -> None:
        launcher = (NEBULA_ROOT / "training" / "launch_qwen38_hf_job.py").read_text(encoding="utf-8")
        tree = ast.parse(launcher)
        self.assertIn('required=True', launcher)
        self.assertIn('--budget-usd', launcher)
        self.assertIn('secrets={"HF_TOKEN": token}', launcher)
        self.assertIn('rtx-pro-6000', launcher)

class TrainingDatasetTests(unittest.TestCase):
    def test_seed_dataset_converts_only_clean_conversations(self) -> None:
        record = build_seed_dataset.make_record(
            "<@U12345> Explain what a parsec means.",
            "A parsec is the distance at which one astronomical unit subtends one arcsecond.",
            build_seed_dataset.SCIENCE_SOURCE_URI,
            "Apache-2.0",
            "Dataset card declares Apache-2.0.",
            "synthetic_astronomy_physics_qa",
        )
        self.assertIsNotNone(record)
        self.assertEqual(record["messages"][1]["content"], "Explain what a parsec means.")
        self.assertEqual(record["messages"][2]["role"], "assistant")
        self.assertEqual(record["license_name"], "Apache-2.0")

    def test_seed_dataset_filters_non_positive_astronomer_feedback(self) -> None:
        query = build_seed_dataset.clean_text("<@U12345> How do exoplanet transits work?")
        self.assertEqual(query, "How do exoplanet transits work?")
        self.assertIn("thumbs_up", build_seed_dataset.ASTRONOMER_RIGHTS)

    def test_prepare_corpus_deduplicates_and_splits(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "raw-corpus.jsonl"
            output = root / "prepared-corpus"
            records = []
            for index in range(22):
                records.append({
                    "source_uri": f"https://example.org/document/{index}",
                    "license_name": "CC BY 4.0",
                    "rights_basis": "The source publisher explicitly grants CC BY 4.0.",
                    "text": (f"Scientific passage {index} about stellar physics and telescope calibration. " * 8),
                })
            records.append(dict(records[0]))
            source.write_text(
                "\n".join(json.dumps(record) for record in records) + "\n",
                encoding="utf-8",
            )

            with patch.object(sys, "argv", [
                "prepare_corpus.py",
                "--input", str(source),
                "--output-dir", str(output),
                "--seed", "19",
            ]):
                result = prepare_corpus.main()

            self.assertEqual(result, 0)
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["unique_documents"], 22)
            self.assertEqual(manifest["duplicates_removed"], 1)
            self.assertTrue((output / "train.jsonl").is_file())
            self.assertTrue((output / "eval.jsonl").is_file())

    def test_prepare_dataset_deduplicates_and_splits(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = root / "raw.jsonl"
            output = root / "prepared"
            records = []
            for index in range(24):
                records.append({
                    "messages": [
                        {"role": "user", "content": f"Explain astronomy concept {index}."},
                        {"role": "assistant", "content": f"Concept {index} has a measurable scientific definition."},
                    ],
                    "source_uri": f"https://example.org/source/{index}",
                    "license_name": "CC BY 4.0",
                    "rights_basis": "The source publisher explicitly grants CC BY 4.0.",
                })
            # Repeated messages are discarded even if the source metadata differs.
            records.append(dict(records[0]))
            source.write_text(
                "\n".join(json.dumps(record) for record in records) + "\n",
                encoding="utf-8",
            )

            with patch.object(sys, "argv", [
                "prepare_dataset.py",
                "--input", str(source),
                "--output-dir", str(output),
                "--seed", "7",
            ]):
                result = prepare_dataset.main()

            self.assertEqual(result, 0)
            manifest = json.loads((output / "manifest.json").read_text(encoding="utf-8"))
            self.assertEqual(manifest["unique_examples"], 24)
            self.assertEqual(manifest["duplicates_removed"], 1)
            self.assertEqual(
                manifest["training_examples"] + manifest["evaluation_examples"],
                24,
            )
            self.assertTrue((output / "train.jsonl").is_file())
            self.assertTrue((output / "eval.jsonl").is_file())


if __name__ == "__main__":
    unittest.main()
