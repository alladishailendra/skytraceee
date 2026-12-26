# SKYTRACE NEBULA

NEBULA is SKYTRACE's self-hosted scientific intelligence programme. It separates model inference, domain adaptation, curated knowledge retrieval and scientific evaluation so the product is not dependent on a third-party model API.

## What this repository implements

- A local-first inference contract using a self-hosted OpenAI-compatible model endpoint.
- A provenance- and licence-aware astronomy knowledge store in Supabase/PostgreSQL.
- A JSONL ingestion utility that chunks approved source material and imports it without a hosted embedding API.
- A dataset validation/splitting utility for supervised astronomy instruction tuning.
- A configurable Hugging Face TRL training entry point. The base checkpoint is deliberately supplied by the research team; this repository does not silently choose a tiny model or claim that weights have already been trained.
- An optional Gemini 3 route. It is a consciously selected online engine, not a hidden dependency of NEBULA.

## Architecture

1. The Research Assistant selects **NEBULA local** by default.
2. Next.js calls \`NEBULA_API_BASE_URL\` from the server. No model-vendor API key is required for a local endpoint.
3. The authenticated Next.js route retrieves relevant, permitted chunks from \`nebula_knowledge_documents\` and \`nebula_knowledge_chunks\` through PostgreSQL full-text search.
4. Retrieved material is supplied as untrusted evidence. The model is instructed to distinguish evidence from general knowledge and cite the supplied sources.
5. The self-hosted model streams an OpenAI-compatible Chat Completions response. The browser receives SKYTRACE's existing NDJSON stream.
6. Gemini 3 is available only when the researcher explicitly selects it.

The knowledge store is RAG (retrieval-augmented generation), not model training. Updating a document does not update model weights. Conversely, fine-tuning model weights does not make changing mission status or new observations current.

## 1. Configure the local inference endpoint

The serving layer uses vLLM's OpenAI-compatible API. It is intended for a dedicated Linux GPU host or a suitable private inference server. Choose a foundation checkpoint only after evaluating its licence, scientific benchmarks, context length, language coverage and GPU memory requirements.

On the inference host:

\`\`\`bash
export NEBULA_MODEL_DIR=/absolute/path/to/your/nebula-checkpoint
docker compose -f nebula/serve/compose.yaml up -d
\`\`\`

The compose file binds inference to \`127.0.0.1:8000\` on the host. This is suitable when Next.js runs on the same machine. If Next.js is on another server, put inference behind a private network or authenticated reverse proxy; do not expose an unauthenticated model endpoint to the public internet.

In the Next.js server environment:

\`\`\`dotenv
NEBULA_API_BASE_URL=http://127.0.0.1:8000/v1
NEBULA_MODEL=nebula-space
# Optional only when the private inference endpoint itself requires a bearer token:
# NEBULA_AUTH_TOKEN=
\`\`\`

The app calls \`/chat/completions\` and expects streaming Chat Completions chunks. A local model does not need a Gemini API key. When running Next.js in a different container, \`127.0.0.1\` refers to that container, not the inference host; use the private service DNS name instead.

Check the service at \`GET http://127.0.0.1:8000/v1/models\`.

## 2. Install the knowledge schema

Review and apply:

\`supabase/migrations/006_nebula_knowledge.sql\`

This adds a provenance-aware document/chunk store and the RLS-respecting \`search_nebula_knowledge\` function. The schema is additive. Apply it through the Supabase migration workflow after reviewing it against the target project.

## 3. Ingest verified science material

Create a JSONL file with one document per line:

\`\`\`json
{"title":"Example mission instrument guide","source_uri":"https://example.org/instrument-guide","source_type":"instrument_manual","license_name":"CC BY 4.0","license_uri":"https://creativecommons.org/licenses/by/4.0/","rights_basis":"The publisher explicitly licenses this document under CC BY 4.0.","source_version":"2026-01","content":"Paste the actual, permitted source text here."}
\`\`\`

Required fields: \`title\`, \`source_uri\`, \`source_type\`, \`license_name\`, \`rights_basis\`, and \`content\`. Do not put a guessed licence in the file. Verify the specific resource's rights and attribution requirements before ingestion. Public-domain status must be checked per item, not assumed for everything hosted by a public agency.

Run the importer with a Supabase service-role key stored only in your private shell environment:

\`\`\`bash
export SUPABASE_URL="https://YOUR_PROJECT.supabase.co"
export SUPABASE_SERVICE_ROLE_KEY="YOUR_SERVICE_ROLE_KEY"
python nebula/knowledge/ingest_jsonl.py ./approved-space-documents.jsonl
\`\`\`

The service-role key bypasses row-level security. Never commit it, expose it to browser code, place it in \`NEXT_PUBLIC_*\`, or paste it into a client demo.

## 4. Prepare an instruction dataset

Each JSONL record must contain a conversational \`messages\` array with user and assistant turns plus source provenance:

\`\`\`json
{"messages":[{"role":"user","content":"Explain the difference between apparent and absolute magnitude."},{"role":"assistant","content":"Apparent magnitude describes observed brightness..."}],"source_uri":"https://example.org/source","license_name":"CC BY 4.0","rights_basis":"Explicit CC BY 4.0 licence for this material."}
\`\`\`

Validate, deduplicate and split:

\`\`\`bash
python nebula/training/prepare_dataset.py \\
  --input ./raw-astronomy-instructions.jsonl \\
  --output-dir ./nebula-data/processed
\`\`\`

This writes \`train.jsonl\`, \`eval.jsonl\` and a manifest with provenance counts. The tool refuses records without a declared licence and rights basis. A split is not a scientific quality check: review every source, remove poor answers, and ensure evaluation questions are not leaking into training.

## 5. Continue pretraining on astronomy text

Prepare a JSONL file with one reviewed text record per line:

\`\`\`json
{"source_uri":"https://example.org/mission-manual","license_name":"CC BY 4.0","rights_basis":"The publisher explicitly applies CC BY 4.0 to this manual.","text":"A sufficiently long extracted scientific passage..."}
\`\`\`

Verify every source's actual licence and rights. Do not assume that every document on a government, university or archive website is automatically available for model training.

Prepare and split the corpus:

\`\`\`bash
python nebula/training/prepare_corpus.py \\
  --input ./approved-space-corpus.jsonl \\
  --output-dir ./nebula-data/corpus
\`\`\`

Continue causal-language-model pretraining from an explicitly selected foundation checkpoint:

\`\`\`bash
python nebula/training/continue_pretraining.py \\
  --model /models/approved-foundation-checkpoint \\
  --data-dir ./nebula-data/corpus \\
  --output-dir ./artifacts/nebula-continued-pretraining \\
  --block-size 4096 \\
  --bf16
\`\`\`

This updates the model on the scientific language and material in the corpus. It requires substantial GPU memory and compute for a large checkpoint. Use the resulting \`final/\` checkpoint as the base for instruction tuning.

## 6. Supervised instruction tuning

Use a checkpoint whose model licence allows your intended use and redistribution. Supply its identifier/path explicitly; there is no hard-coded model size in this project.

Install the training dependencies on a supported GPU machine:

\`\`\`bash
python -m venv .venv
source .venv/bin/activate
pip install -r nebula/training/requirements.txt
\`\`\`

LoRA adapter training:

\`\`\`bash
python nebula/training/train_sft.py \\
  --model /models/approved-foundation-checkpoint \\
  --data-dir ./nebula-data/processed \\
  --output-dir ./artifacts/nebula-space-adapter
\`\`\`

Full fine-tuning (much higher compute and storage requirements):

\`\`\`bash
python nebula/training/train_sft.py \\
  --model /models/approved-foundation-checkpoint \\
  --data-dir ./nebula-data/processed \\
  --output-dir ./artifacts/nebula-space-full \\
  --full-finetune
\`\`\`

By default, the training runner saves the adapter separately and merges it into a full `final/` checkpoint for serving. Full fine-tuning writes a complete model checkpoint directly. Neither mode is a from-scratch foundation pretraining run. The optional `--assistant-only-loss` flag should be used only when the selected tokenizer's chat template supports assistant-generation markers.

## 7. Run local smoke benchmarks

Start the inference service, then copy the example cases and run:

```bash
python nebula/evaluation/run_benchmark.py \
  --cases nebula/evaluation/cases.example.jsonl \
  --output ./artifacts/nebula-smoke-results.json
```

The tool records full answers, latency, missing required phrases and forbidden phrases. These phrase checks are only mechanical smoke tests; they do not determine whether a scientific explanation is correct. Have subject-matter reviewers assess every answer before release.

## 8. Evaluate before release

Do not call a checkpoint NEBULA-ready until it passes a held-out evaluation suite covering:
- factual astronomy and astrophysics;
- numerical reasoning and unit consistency;
- instrument configuration and observing calculations;
- interpretation of catalogue quality flags;
- source attribution and refusal to fabricate citations;
- uncertainty, missing-data and adversarial prompt cases;
- regression tests against the previous checkpoint.

Record base model and licence, data manifest hash, code commit, training configuration, seeds, evaluation version, hardware, training metrics and known failures with every release.

## Honest status

This repository contains the implementation and training workflow, not a magically finished proprietary foundation model. NEBULA's weights, curated corpus and benchmark scores only exist after the team supplies appropriately licensed material, runs training on suitable hardware and evaluates the resulting checkpoint. No claim of "knows everything" or perfect scientific accuracy is made.
