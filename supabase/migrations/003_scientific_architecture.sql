-- ============================================================
-- SKYTRACE — MIGRATION 003
-- SCIENTIFIC DATA ARCHITECTURE
--
-- Catalogue: external providers + locally cached records
-- Locations: permission-based detection + manually saved
-- Sharing: private by default, controlled project/public
--
-- Additive migration. Do not execute before final review.
-- ============================================================

BEGIN;

-- ============================================================
-- 1. EXTERNAL DATA SOURCES
-- Trusted backend-managed catalogue and event providers.
-- ============================================================

CREATE TABLE public.external_data_sources (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source_name text NOT NULL UNIQUE,
    provider_name text NOT NULL,
    base_url text,
    description text,
    attribution_text text,
    license_name text,
    license_url text,
    is_active boolean NOT NULL DEFAULT true,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- 2. CELESTIAL OBJECTS
-- Cached records from external astronomical catalogues.
-- ============================================================

CREATE TABLE public.celestial_objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    primary_source_id uuid
        REFERENCES public.external_data_sources(id)
        ON DELETE RESTRICT,

    primary_source_record_id text,

    canonical_name text,
    display_name text,
    object_type text NOT NULL,

    right_ascension_deg double precision,
    declination_deg double precision,

    coordinate_system text,
    coordinate_epoch text,

    angular_size_arcmin double precision,
    apparent_magnitude double precision,
    spectral_type text,
    constellation text,
    description text,

    source_url text,
    attribution_text text,

    source_updated_at timestamptz,
    last_synced_at timestamptz,

    data_quality text NOT NULL DEFAULT 'unverified'
        CHECK (
            data_quality IN (
                'unverified',
                'catalogue_verified',
                'crossmatched'
            )
        ),

    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        right_ascension_deg IS NULL
        OR (
            right_ascension_deg >= 0
            AND right_ascension_deg < 360
        )
    ),

    CHECK (
        declination_deg IS NULL
        OR declination_deg BETWEEN -90 AND 90
    ),

    CHECK (
        angular_size_arcmin IS NULL
        OR angular_size_arcmin >= 0
    ),

    UNIQUE (primary_source_id, primary_source_record_id)
);

-- ============================================================
-- 3. OBJECT CATALOGUE IDENTIFIERS
-- ============================================================

CREATE TABLE public.object_catalogue_ids (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    object_id uuid NOT NULL
        REFERENCES public.celestial_objects(id)
        ON DELETE CASCADE,

    source_id uuid
        REFERENCES public.external_data_sources(id)
        ON DELETE RESTRICT,

    catalogue_name text NOT NULL,
    catalogue_id text NOT NULL,
    source_url text,

    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (catalogue_name, catalogue_id),
    UNIQUE (object_id, catalogue_name, catalogue_id)
);

-- ============================================================
-- 4. USER SAVED TARGETS
-- ============================================================

CREATE TABLE public.user_saved_targets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    user_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    object_id uuid NOT NULL
        REFERENCES public.celestial_objects(id)
        ON DELETE CASCADE,

    list_name text NOT NULL DEFAULT 'Favourites',
    notes text,

    created_at timestamptz NOT NULL DEFAULT now(),

    UNIQUE (user_id, object_id, list_name)
);

-- ============================================================
-- 5. ASTRONOMICAL EVENTS
-- ============================================================

CREATE TABLE public.astronomical_events (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    source_id uuid
        REFERENCES public.external_data_sources(id)
        ON DELETE RESTRICT,

    external_event_id text,

    event_name text NOT NULL,
    event_type text NOT NULL,
    description text,

    starts_at timestamptz NOT NULL,
    ends_at timestamptz,

    visibility_scope text NOT NULL DEFAULT 'global'
        CHECK (
            visibility_scope IN (
                'global',
                'regional',
                'location_specific'
            )
        ),

    latitude double precision,
    longitude double precision,

    source_url text,
    attribution_text text,

    last_synced_at timestamptz,

    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CHECK (ends_at IS NULL OR ends_at >= starts_at),
    CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
    CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180),

    UNIQUE (source_id, external_event_id)
);

-- ============================================================
-- 6. OBSERVING LOCATIONS
-- Only explicitly saved locations are persisted.
-- Browser geolocation must be requested by the application.
-- ============================================================

CREATE TABLE public.observing_locations (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    name text NOT NULL,
    location_name text,

    latitude double precision NOT NULL,
    longitude double precision NOT NULL,

    elevation_m double precision,
    timezone text,

    location_source text NOT NULL DEFAULT 'manual'
        CHECK (
            location_source IN (
                'manual',
                'browser_saved',
                'imported'
            )
        ),

    is_default boolean NOT NULL DEFAULT false,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CHECK (latitude BETWEEN -90 AND 90),
    CHECK (longitude BETWEEN -180 AND 180),

    UNIQUE (id, owner_id)
);

CREATE UNIQUE INDEX idx_observing_locations_one_default
ON public.observing_locations(owner_id)
WHERE is_default = true;

-- ============================================================
-- 7. EQUIPMENT
-- ============================================================

CREATE TABLE public.equipment (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    project_id uuid
        REFERENCES public.research_projects(id)
        ON DELETE RESTRICT,

    name text NOT NULL,

    equipment_type text NOT NULL
        CHECK (
            equipment_type IN (
                'telescope',
                'camera',
                'lens',
                'filter',
                'mount',
                'eyepiece',
                'accessory',
                'other'
            )
        ),

    manufacturer text,
    model text,

    aperture_mm double precision,
    focal_length_mm double precision,
    focal_ratio double precision,

    sensor_width_mm double precision,
    sensor_height_mm double precision,

    serial_number text,

    visibility text NOT NULL DEFAULT 'private'
        CHECK (
            visibility IN ('private', 'project', 'public')
        ),

    specifications jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    CHECK (aperture_mm IS NULL OR aperture_mm > 0),
    CHECK (focal_length_mm IS NULL OR focal_length_mm > 0),
    CHECK (focal_ratio IS NULL OR focal_ratio > 0),
    CHECK (sensor_width_mm IS NULL OR sensor_width_mm > 0),
    CHECK (sensor_height_mm IS NULL OR sensor_height_mm > 0),

    CHECK (
        visibility <> 'project'
        OR project_id IS NOT NULL
    ),

    UNIQUE (id, owner_id)
);

-- ============================================================
-- 8. OBSERVATION PLANS
-- ============================================================

-- The existing observatories table has a primary key on id.
-- This additional unique index supports the composite ownership FK.
CREATE UNIQUE INDEX IF NOT EXISTS idx_observatories_id_owner
ON public.observatories(id, owner_id);

CREATE TABLE public.observation_plans (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    owner_id uuid NOT NULL
        REFERENCES auth.users(id)
        ON DELETE CASCADE,

    project_id uuid
        REFERENCES public.research_projects(id)
        ON DELETE RESTRICT,

    location_id uuid,
    observatory_id uuid,

    title text NOT NULL,
    description text,

    scheduled_start timestamptz,
    scheduled_end timestamptz,

    status text NOT NULL DEFAULT 'planned'
        CHECK (
            status IN (
                'draft',
                'planned',
                'in_progress',
                'completed',
                'cancelled'
            )
        ),

    visibility text NOT NULL DEFAULT 'private'
        CHECK (
            visibility IN ('private', 'project', 'public')
        ),

    notes text,

    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (location_id, owner_id)
        REFERENCES public.observing_locations(id, owner_id)
        ON DELETE SET NULL (location_id),

    FOREIGN KEY (observatory_id, owner_id)
        REFERENCES public.observatories(id, owner_id)
        ON DELETE SET NULL (observatory_id),

    CHECK (
        scheduled_end IS NULL
        OR scheduled_start IS NULL
        OR scheduled_end > scheduled_start
    ),

    CHECK (
        visibility <> 'project'
        OR project_id IS NOT NULL
    ),

    UNIQUE (id, owner_id)
);

-- ============================================================
-- 9. OBSERVATION PLAN TARGETS
-- Equipment must belong to the plan owner.
-- Composite foreign key enforces this relationship.
-- ============================================================

CREATE TABLE public.observation_plan_targets (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    plan_id uuid NOT NULL,
    plan_owner_id uuid NOT NULL,

    object_id uuid NOT NULL
        REFERENCES public.celestial_objects(id)
        ON DELETE RESTRICT,

    equipment_id uuid,

    sequence_number integer NOT NULL DEFAULT 1,

    planned_duration_minutes integer,

    status text NOT NULL DEFAULT 'pending'
        CHECK (
            status IN ('pending', 'observed', 'skipped')
        ),

    notes text,

    created_at timestamptz NOT NULL DEFAULT now(),

    FOREIGN KEY (plan_id, plan_owner_id)
        REFERENCES public.observation_plans(id, owner_id)
        ON DELETE CASCADE,

    FOREIGN KEY (equipment_id, plan_owner_id)
        REFERENCES public.equipment(id, owner_id)
        ON DELETE SET NULL (equipment_id),

    CHECK (sequence_number > 0),

    CHECK (
        planned_duration_minutes IS NULL
        OR planned_duration_minutes > 0
    ),

    UNIQUE (plan_id, object_id),
    UNIQUE (plan_id, sequence_number)
);

-- ============================================================
-- 10. SCIENTIFIC MEASUREMENTS
-- ============================================================

CREATE TABLE public.scientific_measurements (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    observation_id uuid NOT NULL
        REFERENCES public.observations(id)
        ON DELETE CASCADE,

    analysis_job_id uuid
        REFERENCES public.analysis_jobs(id)
        ON DELETE SET NULL,

    measurement_type text NOT NULL,

    numeric_value double precision,
    text_value text,
    unit text,

    uncertainty double precision,

    provenance text NOT NULL
        CHECK (
            provenance IN (
                'measured',
                'calculated',
                'estimated',
                'user_entered'
            )
        ),

    method text,
    instrument_name text,
    measured_at timestamptz,

    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        numeric_value IS NOT NULL
        OR text_value IS NOT NULL
    ),

    CHECK (
        uncertainty IS NULL
        OR uncertainty >= 0
    )
);

-- ============================================================
-- 11. IMAGE PROCESSING HISTORY
-- ============================================================

CREATE TABLE public.processing_runs (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

    observation_id uuid NOT NULL
        REFERENCES public.observations(id)
        ON DELETE CASCADE,

    analysis_job_id uuid
        REFERENCES public.analysis_jobs(id)
        ON DELETE SET NULL,

    processing_method text NOT NULL,

    software_name text,
    software_version text,

    input_storage_path text,
    output_storage_path text,

    status text NOT NULL DEFAULT 'completed'
        CHECK (
            status IN (
                'queued',
                'processing',
                'completed',
                'failed',
                'cancelled'
            )
        ),

    parameters jsonb NOT NULL DEFAULT '{}'::jsonb,

    started_at timestamptz,
    completed_at timestamptz,
    error_message text,

    created_at timestamptz NOT NULL DEFAULT now(),

    CHECK (
        completed_at IS NULL
        OR started_at IS NULL
        OR completed_at >= started_at
    )
);

-- ============================================================
-- 12. RELATIONSHIP VALIDATION
-- Ensure referenced analysis jobs belong to the same
-- observation as their measurement or processing record.
-- ============================================================

CREATE OR REPLACE FUNCTION public.validate_scientific_record()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.analysis_job_id IS NOT NULL
       AND NOT EXISTS (
           SELECT 1
           FROM public.analysis_jobs j
           WHERE j.id = NEW.analysis_job_id
             AND j.observation_id = NEW.observation_id
       )
    THEN
        RAISE EXCEPTION
            'Analysis job must belong to the same observation';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_scientific_record() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.validate_scientific_record() FROM anon;
REVOKE ALL ON FUNCTION public.validate_scientific_record() FROM authenticated;

CREATE TRIGGER validate_measurement_analysis_job
BEFORE INSERT OR UPDATE
ON public.scientific_measurements
FOR EACH ROW
EXECUTE FUNCTION public.validate_scientific_record();

CREATE TRIGGER validate_processing_analysis_job
BEFORE INSERT OR UPDATE
ON public.processing_runs
FOR EACH ROW
EXECUTE FUNCTION public.validate_scientific_record();

-- ============================================================
-- 13. INDEXES
-- ============================================================

CREATE INDEX idx_celestial_objects_type
ON public.celestial_objects(object_type);

CREATE INDEX idx_celestial_objects_name
ON public.celestial_objects(display_name);

CREATE INDEX idx_celestial_objects_coordinates
ON public.celestial_objects(
    right_ascension_deg,
    declination_deg
);

CREATE INDEX idx_celestial_objects_magnitude
ON public.celestial_objects(apparent_magnitude);

CREATE INDEX idx_object_catalogue_ids_object
ON public.object_catalogue_ids(object_id);

CREATE INDEX idx_object_catalogue_ids_lookup
ON public.object_catalogue_ids(catalogue_name, catalogue_id);

CREATE INDEX idx_user_saved_targets_user
ON public.user_saved_targets(user_id);

CREATE INDEX idx_astronomical_events_start
ON public.astronomical_events(starts_at);

CREATE INDEX idx_astronomical_events_type
ON public.astronomical_events(event_type);

CREATE INDEX idx_observing_locations_owner
ON public.observing_locations(owner_id);

CREATE INDEX idx_equipment_owner
ON public.equipment(owner_id);

CREATE INDEX idx_equipment_project
ON public.equipment(project_id);

CREATE INDEX idx_observation_plans_owner
ON public.observation_plans(owner_id);

CREATE INDEX idx_observation_plans_project
ON public.observation_plans(project_id);

CREATE INDEX idx_observation_plans_schedule
ON public.observation_plans(scheduled_start);

CREATE INDEX idx_plan_targets_plan
ON public.observation_plan_targets(plan_id);

CREATE INDEX idx_plan_targets_object
ON public.observation_plan_targets(object_id);

CREATE INDEX idx_scientific_measurements_observation
ON public.scientific_measurements(observation_id);

CREATE INDEX idx_scientific_measurements_type
ON public.scientific_measurements(measurement_type);

CREATE INDEX idx_processing_runs_observation
ON public.processing_runs(observation_id);

CREATE INDEX idx_processing_runs_status
ON public.processing_runs(status);

-- ============================================================
-- 14. ENABLE ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.external_data_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.celestial_objects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.object_catalogue_ids ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_saved_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.astronomical_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observing_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observation_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observation_plan_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scientific_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.processing_runs ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- 15. CATALOGUE AND EVENT READ POLICIES
-- Backend/service-role integrations manage writes.
-- ============================================================

CREATE POLICY "Authenticated users can read data sources"
ON public.external_data_sources
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can read celestial objects"
ON public.celestial_objects
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can read catalogue identifiers"
ON public.object_catalogue_ids
FOR SELECT TO authenticated
USING (true);

CREATE POLICY "Authenticated users can read astronomical events"
ON public.astronomical_events
FOR SELECT TO authenticated
USING (true);

-- ============================================================
-- 16. SAVED TARGET POLICIES
-- ============================================================

CREATE POLICY "Users can view their saved targets"
ON public.user_saved_targets
FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create their saved targets"
ON public.user_saved_targets
FOR INSERT TO authenticated
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their saved targets"
ON public.user_saved_targets
FOR UPDATE TO authenticated
USING (user_id = (SELECT auth.uid()))
WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete their saved targets"
ON public.user_saved_targets
FOR DELETE TO authenticated
USING (user_id = (SELECT auth.uid()));

-- ============================================================
-- 17. OBSERVING LOCATION POLICIES
-- ============================================================

CREATE POLICY "Users can view their observing locations"
ON public.observing_locations
FOR SELECT TO authenticated
USING (owner_id = (SELECT auth.uid()));

CREATE POLICY "Users can create their observing locations"
ON public.observing_locations
FOR INSERT TO authenticated
WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Users can update their observing locations"
ON public.observing_locations
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (owner_id = (SELECT auth.uid()));

CREATE POLICY "Users can delete their observing locations"
ON public.observing_locations
FOR DELETE TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- ============================================================
-- 18. EQUIPMENT POLICIES
-- ============================================================

CREATE POLICY "Users can view accessible equipment"
ON public.equipment
FOR SELECT TO authenticated
USING (
    owner_id = (SELECT auth.uid())
    OR visibility = 'public'
    OR (
        visibility = 'project'
        AND project_id IS NOT NULL
        AND public.is_project_member(project_id)
    )
);

CREATE POLICY "Users can create their equipment"
ON public.equipment
FOR INSERT TO authenticated
WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR public.has_project_role(
            project_id,
            ARRAY['owner','admin','researcher']
        )
    )
);

CREATE POLICY "Equipment owners can update equipment"
ON public.equipment
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR public.has_project_role(
            project_id,
            ARRAY['owner','admin','researcher']
        )
    )
);

CREATE POLICY "Equipment owners can delete equipment"
ON public.equipment
FOR DELETE TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- ============================================================
-- 19. OBSERVATION PLAN POLICIES
-- Project membership grants read access only.
-- Only the plan owner can modify or delete the plan.
-- ============================================================

CREATE POLICY "Users can view accessible observation plans"
ON public.observation_plans
FOR SELECT TO authenticated
USING (
    owner_id = (SELECT auth.uid())
    OR visibility = 'public'
    OR (
        visibility = 'project'
        AND project_id IS NOT NULL
        AND public.is_project_member(project_id)
    )
);

CREATE POLICY "Users can create observation plans"
ON public.observation_plans
FOR INSERT TO authenticated
WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR public.has_project_role(
            project_id,
            ARRAY['owner','admin','researcher']
        )
    )
);

CREATE POLICY "Plan owners can update observation plans"
ON public.observation_plans
FOR UPDATE TO authenticated
USING (owner_id = (SELECT auth.uid()))
WITH CHECK (
    owner_id = (SELECT auth.uid())
    AND (
        project_id IS NULL
        OR public.has_project_role(
            project_id,
            ARRAY['owner','admin','researcher']
        )
    )
);

CREATE POLICY "Plan owners can delete observation plans"
ON public.observation_plans
FOR DELETE TO authenticated
USING (owner_id = (SELECT auth.uid()));

-- ============================================================
-- 20. PLAN TARGET POLICIES
-- ============================================================

CREATE POLICY "Users can view accessible plan targets"
ON public.observation_plan_targets
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.observation_plans p
        WHERE p.id = plan_id
    )
);

CREATE POLICY "Plan owners can add targets"
ON public.observation_plan_targets
FOR INSERT TO authenticated
WITH CHECK (
    plan_owner_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.observation_plans p
        WHERE p.id = plan_id
          AND p.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Plan owners can update targets"
ON public.observation_plan_targets
FOR UPDATE TO authenticated
USING (
    plan_owner_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.observation_plans p
        WHERE p.id = plan_id
          AND p.owner_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    plan_owner_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.observation_plans p
        WHERE p.id = plan_id
          AND p.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Plan owners can delete targets"
ON public.observation_plan_targets
FOR DELETE TO authenticated
USING (
    plan_owner_id = (SELECT auth.uid())
    AND EXISTS (
        SELECT 1
        FROM public.observation_plans p
        WHERE p.id = plan_id
          AND p.owner_id = (SELECT auth.uid())
    )
);

-- ============================================================
-- 21. SCIENTIFIC MEASUREMENT POLICIES
-- Reads inherit observation visibility.
-- Writes are restricted to observation owners.
-- ============================================================

CREATE POLICY "Users can view accessible measurements"
ON public.scientific_measurements
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
    )
);

CREATE POLICY "Observation owners can add measurements"
ON public.scientific_measurements
FOR INSERT TO authenticated
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
          AND o.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Observation owners can update measurements"
ON public.scientific_measurements
FOR UPDATE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
          AND o.owner_id = (SELECT auth.uid())
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
          AND o.owner_id = (SELECT auth.uid())
    )
);

CREATE POLICY "Observation owners can delete measurements"
ON public.scientific_measurements
FOR DELETE TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
          AND o.owner_id = (SELECT auth.uid())
    )
);

-- ============================================================
-- 22. PROCESSING RUN POLICIES
-- Trusted backend creates and updates processing records.
-- ============================================================

CREATE POLICY "Users can view accessible processing runs"
ON public.processing_runs
FOR SELECT TO authenticated
USING (
    EXISTS (
        SELECT 1
        FROM public.observations o
        WHERE o.id = observation_id
    )
);

-- ============================================================
-- 23. EXPLICIT PRIVILEGES
-- No anonymous access to the new scientific tables.
-- ============================================================

REVOKE ALL ON TABLE
    public.external_data_sources,
    public.celestial_objects,
    public.object_catalogue_ids,
    public.user_saved_targets,
    public.astronomical_events,
    public.observing_locations,
    public.equipment,
    public.observation_plans,
    public.observation_plan_targets,
    public.scientific_measurements,
    public.processing_runs
FROM PUBLIC, anon;

GRANT SELECT ON
    public.external_data_sources,
    public.celestial_objects,
    public.object_catalogue_ids,
    public.astronomical_events,
    public.user_saved_targets,
    public.observing_locations,
    public.equipment,
    public.observation_plans,
    public.observation_plan_targets,
    public.scientific_measurements,
    public.processing_runs
TO authenticated;

GRANT INSERT, UPDATE, DELETE ON
    public.user_saved_targets,
    public.observing_locations,
    public.equipment,
    public.observation_plans,
    public.observation_plan_targets,
    public.scientific_measurements
TO authenticated;

COMMIT;

-- ============================================================
-- END OF SKYTRACE MIGRATION 003
-- ============================================================
