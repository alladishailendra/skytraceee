# SKYTRACE platform implementation notes

## Explore the sky
- Uses the NASA Image and Video Library search API (`https://images-api.nasa.gov/search`).
- Search results are live provider records; no local hardcoded celestial-object list is used.
- Results are paginated 30 per request. NASA's public search API has a finite result window (commonly up to 10,000 matches per query), so "infinite" means continued live pagination, not an unlimited NASA database.
- Gaia is deliberately not used on Explore. Gaia DR3 remains in Object Catalogue.

## Object detail and assistant
- Individual NASA media records show NASA-supplied title, description, date, centre, photographer, keywords, assets and source URL.
- The Science Assistant uses a local Ollama model and includes the NASA record as context. It does not fine-tune/train a new model; it grounds an existing model in the retrieved record.
- To enable it locally:
  1. Install Ollama from https://ollama.com/download or with `brew install ollama`.
  2. Start Ollama.
  3. Run `ollama pull qwen2.5:7b`.
  4. Optional `.env.local` values: `OLLAMA_BASE_URL=http://127.0.0.1:11434` and `OLLAMA_MODEL=qwen2.5:7b`.
- Without a running local model, NASA browsing still works and the assistant returns a clear setup message.

## Image analysis
- Upload and pixel inspection run in the browser. The original image is not uploaded or persisted.
- Current metrics: dimensions, mean luminance, luminance standard deviation, clipped-highlight fraction and histogram.
- These are image-quality measurements, not calibrated photometry or object detection. Star detection, plate solving and ML inference require separate validated services.

## Research, Analytics and Archive
- Research pages query the signed-in user's Supabase-visible records.
- Analytics charts are generated from observations, analysis jobs and sensor telemetry; empty states are shown when there is no data.
- Archive lists observation records and is separate from curated datasets.
- Observatory and ML Lab show actual registered records and explicitly identify services that are not yet connected.

## NASA media use
- Check the NASA record's photographer and description for attribution and third-party credits.
- NASA's media archive is not a uniform scientific object catalogue. For physical/orbital measurements, use specialist scientific catalogues and retain their own provenance.
