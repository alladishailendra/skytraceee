
-- ============================================================
-- SKYTRACE — STORAGE ARCHITECTURE
-- Migration: 002_storage_setup.sql
-- All buckets are PRIVATE by default.
-- ============================================================

-- 1. CREATE STORAGE BUCKETS

INSERT INTO storage.buckets (
    id,
    name,
    public,
    file_size_limit,
    allowed_mime_types
)
VALUES
(
    'skytrace-originals',
    'skytrace-originals',
    false,
    52428800,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/tiff',
        'image/fits',
        'application/fits'
    ]
),
(
    'skytrace-processed',
    'skytrace-processed',
    false,
    104857600,
    ARRAY[
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/tiff',
        'image/fits',
        'application/fits'
    ]
),
(
    'skytrace-research',
    'skytrace-research',
    false,
    104857600,
    ARRAY[
        'application/pdf',
        'text/csv',
        'application/json',
        'application/zip',
        'text/plain',
        'image/jpeg',
        'image/png',
        'image/webp'
    ]
)
ON CONFLICT (id)
DO UPDATE SET
    public = false,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;


-- 2. ORIGINAL IMAGE ACCESS POLICIES

CREATE POLICY "Users can view their original files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'skytrace-originals'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can upload their original files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'skytrace-originals'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can update their original files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'skytrace-originals'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
)
WITH CHECK (
    bucket_id = 'skytrace-originals'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can delete their original files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'skytrace-originals'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);


-- 3. PROCESSED IMAGE ACCESS POLICIES

CREATE POLICY "Users can view their processed files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'skytrace-processed'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can upload their processed files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'skytrace-processed'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can update their processed files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'skytrace-processed'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
)
WITH CHECK (
    bucket_id = 'skytrace-processed'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can delete their processed files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'skytrace-processed'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);


-- 4. RESEARCH FILE ACCESS POLICIES

CREATE POLICY "Users can view their research files"
ON storage.objects
FOR SELECT
TO authenticated
USING (
    bucket_id = 'skytrace-research'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can upload their research files"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
    bucket_id = 'skytrace-research'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can update their research files"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
    bucket_id = 'skytrace-research'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
)
WITH CHECK (
    bucket_id = 'skytrace-research'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);

CREATE POLICY "Users can delete their research files"
ON storage.objects
FOR DELETE
TO authenticated
USING (
    bucket_id = 'skytrace-research'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
);


-- ============================================================
-- END OF SKYTRACE STORAGE MIGRATION
-- ============================================================
