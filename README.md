# SKYTRACE

SKYTRACE is an astronomical observation and research platform. Its scientific Research Assistant is being developed around **NEBULA**, a local-first space-science intelligence engine.

## NEBULA: local-first scientific intelligence

NEBULA separates four assets that must be developed and evaluated independently:

1. **Model weights** — a domain-adapted foundation checkpoint trained with reviewed astronomy and astrophysics instruction data.
2. **Scientific knowledge** — a provenance- and licence-aware knowledge base, searchable with PostgreSQL full-text search.
3. **Scientific tools** — reproducible calculations, analysis workflows and later domain-specific tool execution.
4. **Evaluation** — held-out factual, numerical, source-attribution and uncertainty tests.

The Research Assistant uses the private NEBULA inference endpoint by default. Gemini 3 is an optional, explicitly selected online engine. A local NEBULA session does not require a Gemini API key.

Start with [the NEBULA implementation guide](nebula/README.md), then configure a local/private inference endpoint and apply migration \`006_nebula_knowledge.sql\`.

## Run SKYTRACE locally

\`\`\`bash
npm install
npm run dev
\`\`\`

Open [http://localhost:3000](http://localhost:3000).

## Configure engines

Copy the NEBULA settings from [nebula/.env.example](nebula/.env.example) into the Next.js server environment. The inference server must be reachable from the Next.js server process. See the NEBULA guide for the private vLLM deployment and model-checkpoint requirements.

Gemini 3 remains optional and is selected from the Research Assistant engine switch.

## Validate the NEBULA data pipeline

\`\`\`bash
python -m unittest discover -s nebula/tests -v
\`\`\`

Prepare a provenance-labelled instruction dataset with \`nebula/training/prepare_dataset.py\`. Run the configurable training workflow on a suitable GPU host using \`nebula/training/train_sft.py\`. Use \`nebula/evaluation/run_benchmark.py\` to collect outputs from the self-hosted model for scientific review.

## Important model status

The repository contains the NEBULA architecture, knowledge schema, ingestion tools and training workflow. It does **not** yet contain finished NEBULA model weights or a validated astronomy corpus. A foundation checkpoint must be selected under a suitable licence, trained on approved data, evaluated and deployed before NEBULA can answer locally. It is not advertised as perfectly accurate or as already trained.
