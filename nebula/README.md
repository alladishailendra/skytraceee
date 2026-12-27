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

## 6. First actual NEBULA training run: Qwen3.8-27B

The first selected foundation checkpoint is \`Qwen/Qwen3.8-27B\`, a 27-billion-parameter vision-language model published with an Apache-2.0 licence. This is not a 3B/4B model. Its architecture is in the Qwen3.5 family; the training command uses the model-aware \`qwen3_5\` type supported by ms-swift.

Official model card: https://huggingface.co/Qwen/Qwen3.8-27B

### Pilot corpus

The cloud launcher builds a capped pilot corpus automatically; no manual dataset-repository upload is required.

- Astronomy and physics: up to 3,000 examples sampled from \`stindardlogic/science-qa-sft-100k\`. Its Hub card declares Apache-2.0 and labels the dataset synthetic.
- Astronomer feedback: when enabled, add only published AstroLLMs questions with at least one thumbs-up and no thumbs-down, keeping only the anonymous query and response text. Its Hub card declares MIT.

The resulting dataset is deduplicated, shuffled with a fixed seed and split into 95% training / 5% held-out evaluation. It records source URLs, declared licences and rights notes. The science set is synthetic; positive reactions are only a weak quality signal. This is a first pilot corpus, not expert-verified science. Review it before commercial or production use, and never claim that the resulting model is perfectly accurate.

Source dataset cards:
- https://huggingface.co/datasets/stindardlogic/science-qa-sft-100k
- https://huggingface.co/datasets/jhu-clsp/astro-llms-full-query-data

### Model training method

The pilot uses ms-swift's Qwen3.8-aware SFT path with 4-bit BNB/NF4 quantization and LoRA. The 27B base model remains frozen; the run creates a trainable NEBULA adapter. The vision encoder and alignment layers are frozen because the pilot data is text-only. Image-understanding weights are retained from the base model but are not adapted in this first run.

The script enforces at least 1,000 training examples, 50 held-out examples and visible GPU memory of at least 80 GB. The cloud launcher defaults to one epoch, a maximum of 220 optimizer steps and a 96 GB NVIDIA RTX PRO 6000 GPU.

### Launch the cloud training job

1. Install the Hugging Face client and authenticate in your own terminal. The access token stays on your machine; do not paste it into chat or add it to Git.

\`\`\`bash
python -m pip install -U huggingface_hub
hf auth login
\`\`\`

2. Pull the latest SKYTRACE branch and run the budget-capped launcher:

\`\`\`bash
git pull --ff-only origin redesign/observatory-console
python nebula/training/launch_qwen38_hf_job.py --budget-usd 11
\`\`\`

The launcher checks the live Hugging Face Jobs hardware price, calculates the maximum cost for the four-hour time cap, creates a private model repository under your Hugging Face account, builds the pilot dataset, trains the adapter and uploads the adapter plus a provenance report. It submits no paid job unless the declared budget covers the full time cap.

At the currently published rate, the RTX PRO 6000 (96 GB) is USD 2.75/hour, so four hours is an **USD 11 compute cap** before any applicable tax or storage. Hugging Face Jobs require a positive compute-credit balance and are billed while the job is starting/running. The launcher prints the job ID and monitoring commands after successful submission. Recheck live rates and account credits before running.

To use a different account repository or a different time cap:

\`\`\`bash
python nebula/training/launch_qwen38_hf_job.py \\
  --output-model-repo YOUR_ACCOUNT/skytrace-nebula-qwen38-27b \\
  --flavor rtx-pro-6000 \\
  --max-hours 4 \\
  --budget-usd 11
\`\`\`

### After a successful training run

The private Hugging Face model repository contains the LoRA adapter under \`adapter/\` and a \`nebula-run.json\` record. Download that adapter onto a private Linux NVIDIA inference host. Set:

\`\`\`dotenv
NEBULA_API_BASE_URL=http://127.0.0.1:8000/v1
NEBULA_MODEL=nebula-space
NEBULA_BASE_MODEL=Qwen/Qwen3.8-27B
NEBULA_ADAPTER_DIR=/absolute/path/to/adapter
NEBULA_MAX_MODEL_LEN=8192
\`\`\`

Start the adapter-enabled vLLM server:

\`\`\`bash
docker compose -f nebula/serve/compose.qwen38.yaml up -d
\`\`\`

The server exposes the trained adapter under the model name \`nebula-space\`, used by the SKYTRACE API. The base model and adapter run on the private GPU host; Gemini is not used in this path. Do not expose the inference port directly to the public internet.

### What this first run does and does not do

A successful run will produce actual NEBULA adapter weights on top of Qwen3.8-27B. It does not train all 27B base parameters from random initialization, and it does not update the vision encoder. This pilot is a first specialization pass, not a production-grade scientific model. Use held-out tests, subject-matter review, source checks and regression benchmarks before promoting it into a client demo or production deployment.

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
