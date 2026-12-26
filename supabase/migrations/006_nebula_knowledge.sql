-- ============================================================
-- SKYTRACE NEBULA — CURATED SCIENTIFIC KNOWLEDGE
-- Public scientific references and private researcher material.
-- The corpus is versioned and provenance-tracked; it is not a
-- substitute for training model weights.
-- ============================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.nebula_knowledge_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  source_uri text NOT NULL,
  source_type text NOT NULL CHECK (
    source_type IN ('mission_documentation', 'paper', 'textbook', 'catalogue',
                    'instrument_manual', 'dataset_documentation', 'research_note', 'other')
  ),
  license_name text NOT NULL,
  license_uri text,
  rights_basis text NOT NULL,
  source_version text,
  source_published_at timestamptz,
  retrieved_at timestamptz NOT NULL DEFAULT now(),
  content_sha256 text NOT NULL UNIQUE,
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  owner_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (source_uri ~ '^https?://'),
  CHECK (
    (visibility = 'public' AND owner_id IS NULL)
    OR (visibility = 'private' AND owner_id IS NOT NULL)
  )
);

CREATE TABLE IF NOT EXISTS public.nebula_knowledge_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.nebula_knowledge_documents(id) ON DELETE CASCADE,
  chunk_index integer NOT NULL CHECK (chunk_index >= 0),
  heading text,
  page_label text,
  content text NOT NULL CHECK (length(content) BETWEEN 1 AND 20000),
  token_estimate integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  search_vector tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', coalesce(heading, '')), 'A')
    || setweight(to_tsvector('english', coalesce(content, '')), 'B')
  ) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, chunk_index)
);

CREATE INDEX IF NOT EXISTS nebula_knowledge_chunks_search_idx
  ON public.nebula_knowledge_chunks USING gin (search_vector);
CREATE INDEX IF NOT EXISTS nebula_knowledge_chunks_document_idx
  ON public.nebula_knowledge_chunks (document_id, chunk_index);
CREATE INDEX IF NOT EXISTS nebula_knowledge_documents_visibility_idx
  ON public.nebula_knowledge_documents (visibility, owner_id);

ALTER TABLE public.nebula_knowledge_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nebula_knowledge_chunks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS nebula_documents_read ON public.nebula_knowledge_documents;
CREATE POLICY nebula_documents_read
  ON public.nebula_knowledge_documents
  FOR SELECT TO authenticated
  USING (visibility = 'public' OR owner_id = auth.uid());

DROP POLICY IF EXISTS nebula_chunks_read ON public.nebula_knowledge_chunks;
CREATE POLICY nebula_chunks_read
  ON public.nebula_knowledge_chunks
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.nebula_knowledge_documents d
      WHERE d.id = document_id
        AND (d.visibility = 'public' OR d.owner_id = auth.uid())
    )
  );

GRANT SELECT ON public.nebula_knowledge_documents TO authenticated;
GRANT SELECT ON public.nebula_knowledge_chunks TO authenticated;

CREATE OR REPLACE FUNCTION public.search_nebula_knowledge(
  search_text text,
  match_count integer DEFAULT 6
)
RETURNS TABLE (
  chunk_id uuid,
  document_id uuid,
  title text,
  source_uri text,
  source_type text,
  license_name text,
  heading text,
  page_label text,
  content text,
  relevance real
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH query AS (
    SELECT websearch_to_tsquery('english', left(coalesce(search_text, ''), 500)) AS tsq
  )
  SELECT
    c.id,
    d.id,
    d.title,
    d.source_uri,
    d.source_type,
    d.license_name,
    c.heading,
    c.page_label,
    c.content,
    ts_rank_cd(c.search_vector, query.tsq)::real AS relevance
  FROM public.nebula_knowledge_chunks c
  JOIN public.nebula_knowledge_documents d ON d.id = c.document_id
  CROSS JOIN query
  WHERE length(trim(coalesce(search_text, ''))) > 0
    AND c.search_vector @@ query.tsq
    AND (d.visibility = 'public' OR d.owner_id = auth.uid())
  ORDER BY ts_rank_cd(c.search_vector, query.tsq) DESC, d.title ASC
  LIMIT greatest(1, least(coalesce(match_count, 6), 12));
$$;

GRANT EXECUTE ON FUNCTION public.search_nebula_knowledge(text, integer) TO authenticated;

COMMENT ON TABLE public.nebula_knowledge_documents IS
  'Provenance-tracked astronomy and space-science material curated for SKYTRACE NEBULA retrieval.';
COMMENT ON TABLE public.nebula_knowledge_chunks IS
  'Searchable chunks from curated NEBULA documents. Source attribution and licensing are preserved.';
COMMENT ON FUNCTION public.search_nebula_knowledge(text, integer) IS
  'RLS-respecting PostgreSQL full-text retrieval for NEBULA.';

COMMIT;
