#!/usr/bin/env python3
"""Import provenance-labelled scientific documents into the NEBULA knowledge store."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
import time
from pathlib import Path
from typing import Any
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen


ALLOWED_SOURCE_TYPES = {
    "mission_documentation",
    "paper",
    "textbook",
    "catalogue",
    "instrument_manual",
    "dataset_documentation",
    "research_note",
    "other",
}


def chunks_from_text(text: str, max_chars: int) -> list[str]:
    paragraphs = [part.strip() for part in re.split(r"\n\s*\n", text) if part.strip()]
    chunks: list[str] = []
    current = ""

    for paragraph in paragraphs:
        # Preserve long paragraphs by splitting only at whitespace boundaries.
        parts: list[str] = []
        remaining = paragraph
        while len(remaining) > max_chars:
            cut = remaining.rfind(" ", 0, max_chars)
            if cut < max_chars // 2:
                cut = max_chars
            parts.append(remaining[:cut].strip())
            remaining = remaining[cut:].strip()
        if remaining:
            parts.append(remaining)

        for part in parts:
            candidate = f"{current}\n\n{part}".strip() if current else part
            if len(candidate) > max_chars and current:
                chunks.append(current)
                current = part
            else:
                current = candidate

    if current:
        chunks.append(current)
    return chunks


def validate_document(document: Any, line_number: int) -> dict[str, Any]:
    if not isinstance(document, dict):
        raise ValueError(f"line {line_number}: expected a JSON object")

    required = ("title", "source_uri", "source_type", "license_name", "rights_basis", "content")
    missing = [key for key in required if not str(document.get(key, "")).strip()]
    if missing:
        raise ValueError(f"line {line_number}: missing {', '.join(missing)}")

    parsed = urlparse(str(document["source_uri"]).strip())
    if parsed.scheme not in {"https", "http"} or not parsed.netloc:
        raise ValueError(f"line {line_number}: source_uri must be an HTTP(S) URL")

    source_type = str(document["source_type"]).strip()
    if source_type not in ALLOWED_SOURCE_TYPES:
        raise ValueError(f"line {line_number}: unsupported source_type {source_type!r}")

    body = str(document["content"]).strip()
    if len(body) < 80:
        raise ValueError(f"line {line_number}: content is too short to be a useful scientific source")

    license_uri = str(document.get("license_uri", "")).strip() or None
    if license_uri and urlparse(license_uri).scheme not in {"https", "http"}:
        raise ValueError(f"line {line_number}: license_uri must be an HTTP(S) URL")

    digest = hashlib.sha256(
        (str(document["source_uri"]).strip() + "\n" + body).encode("utf-8")
    ).hexdigest()

    visibility = str(document.get("visibility", "public")).strip()
    if visibility not in {"public", "private"}:
        raise ValueError(f"line {line_number}: visibility must be public or private")
    owner_id = document.get("owner_id")
    if visibility == "private" and not owner_id:
        raise ValueError(f"line {line_number}: private documents require owner_id")

    return {
        "title": str(document["title"]).strip(),
        "source_uri": str(document["source_uri"]).strip(),
        "source_type": source_type,
        "license_name": str(document["license_name"]).strip(),
        "license_uri": license_uri,
        "rights_basis": str(document["rights_basis"]).strip(),
        "source_version": str(document.get("source_version", "")).strip() or None,
        "source_published_at": document.get("source_published_at") or None,
        "content_sha256": digest,
        "visibility": visibility,
        "owner_id": owner_id if visibility == "private" else None,
        "metadata": document.get("metadata") if isinstance(document.get("metadata"), dict) else {},
        "content": body,
        "heading": str(document.get("heading", "")).strip() or None,
        "page_label": str(document.get("page_label", "")).strip() or None,
    }


class SupabaseRest:
    def __init__(self, base_url: str, service_key: str) -> None:
        self.base_url = base_url.rstrip("/")
        self.service_key = service_key

    def request(self, table_path: str, payload: Any, query: str = "") -> Any:
        url = f"{self.base_url}/rest/v1/{table_path}"
        if query:
            url = f"{url}?{query}"
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        request = Request(
            url,
            data=body,
            method="POST",
            headers={
                "apikey": self.service_key,
                "Authorization": f"Bearer {self.service_key}",
                "Content-Type": "application/json",
                "Prefer": "resolution=merge-duplicates,return=representation",
            },
        )
        try:
            with urlopen(request, timeout=45) as response:
                raw = response.read().decode("utf-8")
                return json.loads(raw) if raw else None
        except HTTPError as error:
            details = error.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Supabase returned HTTP {error.code}: {details[:1200]}") from error
        except (URLError, TimeoutError) as error:
            raise RuntimeError(f"Could not reach Supabase: {error}") from error


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, help="JSONL file with source text and licence metadata")
    parser.add_argument("--chunk-chars", type=int, default=4200)
    parser.add_argument("--pause", type=float, default=0.15, help="Pause between API writes in seconds")
    args = parser.parse_args()

    if args.chunk_chars < 500 or args.chunk_chars > 18000:
        parser.error("--chunk-chars must be between 500 and 18000")
    if not args.input.is_file():
        parser.error(f"Input does not exist: {args.input}")

    base_url = os.environ.get("SUPABASE_URL", "").strip()
    service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if not base_url or not service_key:
        raise SystemExit("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the private shell environment.")

    client = SupabaseRest(base_url, service_key)
    imported = 0
    skipped = 0
    total_chunks = 0

    with args.input.open("r", encoding="utf-8") as stream:
        for line_number, raw_line in enumerate(stream, start=1):
            if not raw_line.strip():
                continue
            try:
                source = validate_document(json.loads(raw_line), line_number)
            except (json.JSONDecodeError, ValueError) as error:
                raise SystemExit(f"Input validation failed: {error}") from error

            chunks = chunks_from_text(source["content"], args.chunk_chars)
            if not chunks:
                skipped += 1
                continue

            document_payload = {
                key: source[key]
                for key in (
                    "title",
                    "source_uri",
                    "source_type",
                    "license_name",
                    "license_uri",
                    "rights_basis",
                    "source_version",
                    "source_published_at",
                    "content_sha256",
                    "visibility",
                    "owner_id",
                    "metadata",
                )
            }
            inserted = client.request(
                "nebula_knowledge_documents",
                document_payload,
                query=urlencode({"on_conflict": "content_sha256"}),
            )
            if not isinstance(inserted, list) or not inserted or not inserted[0].get("id"):
                raise RuntimeError(
                    f"Supabase did not return a document ID for input line {line_number}; "
                    "check that migration 006 has been applied."
                )
            document_id = inserted[0]["id"]

            chunk_payload = [
                {
                    "document_id": document_id,
                    "chunk_index": index,
                    "heading": source["heading"],
                    "page_label": source["page_label"],
                    "content": chunk,
                    "token_estimate": max(1, len(chunk) // 4),
                }
                for index, chunk in enumerate(chunks)
            ]
            client.request(
                "nebula_knowledge_chunks",
                chunk_payload,
                query=urlencode({"on_conflict": "document_id,chunk_index"}),
            )

            imported += 1
            total_chunks += len(chunks)
            print(f"Imported {source['title']} ({len(chunks)} chunks)")
            if args.pause:
                time.sleep(args.pause)

    print(json.dumps({
        "documents_imported": imported,
        "documents_skipped": skipped,
        "chunks_written": total_chunks,
        "note": "Licence declarations are required input, but must still be independently verified by a human reviewer.",
    }, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
