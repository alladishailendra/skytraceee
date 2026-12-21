
-- ============================================================
-- SKYTRACE — INITIAL DATABASE SCHEMA
-- Migration: 001_initial_schema.sql
-- ============================================================

create extension if not exists pgcrypto;

-- ============================================================
-- 1. PROFILES
-- ============================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  institution text,
  avatar_url text,
  bio text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 2. RESEARCH PROJECTS
-- ============================================================

create table public.research_projects (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  owner_id uuid not null references auth.users(id) on delete restrict,
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  status text not null default 'active'
    check (status in ('active', 'archived', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 3. PROJECT MEMBERS
-- ============================================================

create table public.project_members (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.research_projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'researcher'
    check (role in ('owner', 'admin', 'researcher', 'viewer')),
  joined_at timestamptz not null default now(),
  unique (project_id, user_id)
);

-- ============================================================
-- 4. OBSERVATORIES
-- ============================================================

create table public.observatories (
  id uuid primary key default gen_random_uuid(),
  project_id uuid references public.research_projects(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  location_name text,
  latitude double precision,
  longitude double precision,
  elevation_m double precision,
  timezone text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (latitude is null or (latitude between -90 and 90)),
  check (longitude is null or (longitude between -180 and 180))
);

-- ============================================================
-- 5. DEVICES
-- ============================================================

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  observatory_id uuid references public.observatories(id) on delete set null,
  project_id uuid references public.research_projects(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  device_type text not null default 'sky_station',
  hardware_id text unique,
  firmware_version text,
  connection_type text not null default 'wifi'
    check (connection_type in ('wifi', 'bluetooth', 'ethernet', 'other')),
  status text not null default 'offline'
    check (status in ('online', 'offline', 'maintenance', 'error')),
  last_seen_at timestamptz,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 6. OBSERVATIONS
-- ============================================================

create table public.observations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references auth.users(id) on delete set null,
  project_id uuid references public.research_projects(id) on delete set null,
  observatory_id uuid references public.observatories(id) on delete set null,
  device_id uuid references public.devices(id) on delete set null,
  title text not null,
  description text,
  observation_type text not null default 'image'
    check (observation_type in ('image', 'video', 'sensor', 'manual')),
  image_path text,
  thumbnail_path text,
  captured_at timestamptz,
  uploaded_at timestamptz not null default now(),
  latitude double precision,
  longitude double precision,
  exposure_seconds double precision,
  iso_value integer,
  camera_model text,
  visibility text not null default 'private'
    check (visibility in ('private', 'project', 'public')),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 7. SENSOR READINGS
-- ============================================================

create table public.sensor_readings (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.devices(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  temperature_c double precision,
  humidity_percent double precision,
  pressure_hpa double precision,
  light_lux double precision,
  sky_brightness double precision,
  cloud_estimate_percent double precision,
  wind_speed_ms double precision,
  rain_detected boolean,
  battery_voltage double precision,
  payload jsonb not null default '{}'::jsonb
);

-- ============================================================
-- 8. DATASETS
-- ============================================================

create table public.datasets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  name text not null,
  description text,
  dataset_type text not null default 'astronomical_images',
  storage_path text,
  visibility text not null default 'private'
    check (visibility in ('private', 'project', 'public')),
  observation_count integer not null default 0,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================
-- 9. DATASET OBSERVATIONS
-- ============================================================

create table public.dataset_observations (
  dataset_id uuid not null references public.datasets(id) on delete cascade,
  observation_id uuid not null references public.observations(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (dataset_id, observation_id)
);

-- ============================================================
-- 10. ANALYSIS JOBS
-- ============================================================

create table public.analysis_jobs (
  id uuid primary key default gen_random_uuid(),
  observation_id uuid not null references public.observations(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  analysis_type text not null default 'astronomical_image',
  status text not null default 'queued'
    check (status in ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  processing_method text not null default 'opencv',
  parameters jsonb not null default '{}'::jsonb,
  error_message text,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 11. ANALYSIS RESULTS
-- ============================================================

create table public.analysis_results (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.analysis_jobs(id) on delete cascade,
  observation_id uuid not null references public.observations(id) on delete cascade,
  result_type text not null,
  summary text,
  detected_objects jsonb not null default '[]'::jsonb,
  measurements jsonb not null default '{}'::jsonb,
  confidence double precision,
  result_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  check (confidence is null or (confidence between 0 and 1))
);

-- ============================================================
-- 12. ML EXPERIMENTS
-- ============================================================

create table public.ml_experiments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.research_projects(id) on delete set null,
  dataset_id uuid references public.datasets(id) on delete set null,
  name text not null,
  description text,
  task_type text not null,
  framework text not null default 'pytorch',
  status text not null default 'created'
    check (status in ('created', 'queued', 'running', 'completed', 'failed', 'cancelled')),
  configuration jsonb not null default '{}'::jsonb,
  metrics jsonb not null default '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 13. ML MODELS
-- ============================================================

create table public.ml_models (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid references public.ml_experiments(id) on delete set null,
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  description text,
  framework text not null default 'pytorch',
  model_version text,
  storage_path text,
  model_type text,
  metrics jsonb not null default '{}'::jsonb,
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================
-- 14. HELPER FUNCTIONS
-- ============================================================

create or replace function public.is_project_member(p_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_project_role(
  p_project_id uuid,
  p_roles text[]
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.project_members pm
    where pm.project_id = p_project_id
      and pm.user_id = (select auth.uid())
      and pm.role = any(p_roles)
  );
$$;

revoke all on function public.is_project_member(uuid) from public;
revoke all on function public.has_project_role(uuid, text[]) from public;
grant execute on function public.is_project_member(uuid) to authenticated;
grant execute on function public.has_project_role(uuid, text[]) to authenticated;

-- ============================================================
-- 15. AUTOMATIC PROFILE CREATION
-- ============================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'display_name', '')
  );

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- ============================================================
-- 16. AUTOMATIC PROJECT OWNER MEMBERSHIP
-- ============================================================

create or replace function public.add_project_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.project_members (project_id, user_id, role)
  values (new.id, new.owner_id, 'owner');

  return new;
end;
$$;

revoke all on function public.add_project_owner() from public;

create trigger on_project_created
after insert on public.research_projects
for each row execute procedure public.add_project_owner();

-- ============================================================
-- 17. ENABLE ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles enable row level security;
alter table public.research_projects enable row level security;
alter table public.project_members enable row level security;
alter table public.observatories enable row level security;
alter table public.devices enable row level security;
alter table public.observations enable row level security;
alter table public.sensor_readings enable row level security;
alter table public.datasets enable row level security;
alter table public.dataset_observations enable row level security;
alter table public.analysis_jobs enable row level security;
alter table public.analysis_results enable row level security;
alter table public.ml_experiments enable row level security;
alter table public.ml_models enable row level security;

-- ============================================================
-- 18. PROFILES POLICIES
-- ============================================================

create policy "Users can view their own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

-- ============================================================
-- 19. RESEARCH PROJECT POLICIES
-- ============================================================

create policy "Users can view accessible projects"
on public.research_projects for select
to anon, authenticated
using (
  visibility = 'public'
  or owner_id = (select auth.uid())
  or public.is_project_member(id)
);

create policy "Authenticated users can create projects"
on public.research_projects for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "Project admins can update projects"
on public.research_projects for update
to authenticated
using (
  public.has_project_role(id, array['owner', 'admin'])
)
with check (
  public.has_project_role(id, array['owner', 'admin'])
);

create policy "Project owners can delete projects"
on public.research_projects for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 20. PROJECT MEMBERS POLICIES
-- ============================================================

create policy "Members can view project membership"
on public.project_members for select
to authenticated
using (
  user_id = (select auth.uid())
  or public.is_project_member(project_id)
);

create policy "Project admins can add members"
on public.project_members for insert
to authenticated
with check (
  public.has_project_role(project_id, array['owner', 'admin'])
);

create policy "Project admins can update members"
on public.project_members for update
to authenticated
using (
  public.has_project_role(project_id, array['owner', 'admin'])
)
with check (
  public.has_project_role(project_id, array['owner', 'admin'])
);

create policy "Project admins can remove members"
on public.project_members for delete
to authenticated
using (
  public.has_project_role(project_id, array['owner', 'admin'])
);

-- ============================================================
-- 21. OBSERVATORY POLICIES
-- ============================================================

create policy "Users can view their observatories"
on public.observatories for select
to authenticated
using (
  owner_id = (select auth.uid())
  or (project_id is not null and public.is_project_member(project_id))
);

create policy "Users can create observatories"
on public.observatories for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or public.has_project_role(project_id, array['owner', 'admin', 'researcher'])
  )
);

create policy "Owners can update observatories"
on public.observatories for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Owners can delete observatories"
on public.observatories for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 22. DEVICE POLICIES
-- ============================================================

create policy "Users can view their devices"
on public.devices for select
to authenticated
using (
  owner_id = (select auth.uid())
  or (project_id is not null and public.is_project_member(project_id))
);

create policy "Users can register devices"
on public.devices for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or public.has_project_role(project_id, array['owner', 'admin', 'researcher'])
  )
);

create policy "Device owners can update devices"
on public.devices for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Device owners can delete devices"
on public.devices for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 23. OBSERVATION POLICIES
-- ============================================================

create policy "Users can view accessible observations"
on public.observations for select
to anon, authenticated
using (
  visibility = 'public'
  or owner_id = (select auth.uid())
  or (
    visibility = 'project'
    and project_id is not null
    and public.is_project_member(project_id)
  )
);

create policy "Authenticated users can upload observations"
on public.observations for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or public.has_project_role(project_id, array['owner', 'admin', 'researcher'])
  )
);

create policy "Observation owners can update observations"
on public.observations for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Observation owners can delete observations"
on public.observations for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 24. SENSOR READING POLICIES
-- Sensor ingestion will be performed by a protected backend.
-- No direct client write policy is created.
-- ============================================================

create policy "Device owners can view sensor readings"
on public.sensor_readings for select
to authenticated
using (
  exists (
    select 1
    from public.devices d
    where d.id = sensor_readings.device_id
      and (
        d.owner_id = (select auth.uid())
        or (d.project_id is not null and public.is_project_member(d.project_id))
      )
  )
);

-- ============================================================
-- 25. DATASET POLICIES
-- ============================================================

create policy "Users can view accessible datasets"
on public.datasets for select
to anon, authenticated
using (
  visibility = 'public'
  or owner_id = (select auth.uid())
  or (
    visibility = 'project'
    and project_id is not null
    and public.is_project_member(project_id)
  )
);

create policy "Users can create datasets"
on public.datasets for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or public.has_project_role(project_id, array['owner', 'admin', 'researcher'])
  )
);

create policy "Dataset owners can update datasets"
on public.datasets for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Dataset owners can delete datasets"
on public.datasets for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 26. DATASET OBSERVATION POLICIES
-- ============================================================

create policy "Users can view accessible dataset links"
on public.dataset_observations for select
to authenticated
using (
  exists (
    select 1
    from public.datasets ds
    where ds.id = dataset_observations.dataset_id
      and (
        ds.owner_id = (select auth.uid())
        or (
          ds.visibility = 'project'
          and ds.project_id is not null
          and public.is_project_member(ds.project_id)
        )
      )
  )
);

create policy "Dataset owners can add observations"
on public.dataset_observations for insert
to authenticated
with check (
  exists (
    select 1
    from public.datasets ds
    where ds.id = dataset_observations.dataset_id
      and ds.owner_id = (select auth.uid())
  )
);

create policy "Dataset owners can remove observations"
on public.dataset_observations for delete
to authenticated
using (
  exists (
    select 1
    from public.datasets ds
    where ds.id = dataset_observations.dataset_id
      and ds.owner_id = (select auth.uid())
  )
);

-- ============================================================
-- 27. ANALYSIS JOB POLICIES
-- Job creation and processing will be controlled by the backend.
-- ============================================================

create policy "Users can view their analysis jobs"
on public.analysis_jobs for select
to authenticated
using (owner_id = (select auth.uid()));

create policy "Users can request analysis"
on public.analysis_jobs for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and exists (
    select 1
    from public.observations o
    where o.id = analysis_jobs.observation_id
      and o.owner_id = (select auth.uid())
  )
);

-- ============================================================
-- 28. ANALYSIS RESULT POLICIES
-- ============================================================

create policy "Users can view their analysis results"
on public.analysis_results for select
to authenticated
using (
  exists (
    select 1
    from public.analysis_jobs j
    where j.id = analysis_results.job_id
      and j.owner_id = (select auth.uid())
  )
);

-- ============================================================
-- 29. ML EXPERIMENT POLICIES
-- ============================================================

create policy "Users can view their ML experiments"
on public.ml_experiments for select
to authenticated
using (owner_id = (select auth.uid()));

create policy "Users can create ML experiments"
on public.ml_experiments for insert
to authenticated
with check (
  owner_id = (select auth.uid())
  and (
    project_id is null
    or public.has_project_role(project_id, array['owner', 'admin', 'researcher'])
  )
);

create policy "Users can update their ML experiments"
on public.ml_experiments for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Users can delete their ML experiments"
on public.ml_experiments for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 30. ML MODEL POLICIES
-- ============================================================

create policy "Users can view their ML models"
on public.ml_models for select
to authenticated
using (
  owner_id = (select auth.uid())
  or is_published = true
);

create policy "Users can register ML models"
on public.ml_models for insert
to authenticated
with check (owner_id = (select auth.uid()));

create policy "Model owners can update models"
on public.ml_models for update
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Model owners can delete models"
on public.ml_models for delete
to authenticated
using (owner_id = (select auth.uid()));

-- ============================================================
-- 31. TABLE PRIVILEGES
-- RLS still controls which rows each user can access.
-- ============================================================

grant usage on schema public to anon, authenticated;

grant select on public.research_projects,
  public.observations,
  public.datasets
to anon;

grant select, insert, update, delete on
  public.profiles,
  public.research_projects,
  public.project_members,
  public.observatories,
  public.devices,
  public.observations,
  public.datasets,
  public.dataset_observations,
  public.analysis_jobs,
  public.ml_experiments,
  public.ml_models
to authenticated;

grant select on public.sensor_readings,
  public.analysis_results
to authenticated;

grant usage, select on all sequences in schema public to authenticated;

-- ============================================================
-- 32. INDEXES
-- ============================================================

create index idx_project_members_user
  on public.project_members(user_id);

create index idx_project_members_project
  on public.project_members(project_id);

create index idx_observatories_owner
  on public.observatories(owner_id);

create index idx_observatories_project
  on public.observatories(project_id);

create index idx_devices_owner
  on public.devices(owner_id);

create index idx_devices_project
  on public.devices(project_id);

create index idx_devices_status
  on public.devices(status);

create index idx_observations_owner
  on public.observations(owner_id);

create index idx_observations_project
  on public.observations(project_id);

create index idx_observations_captured
  on public.observations(captured_at desc);

create index idx_observations_visibility
  on public.observations(visibility);

create index idx_sensor_readings_device_time
  on public.sensor_readings(device_id, recorded_at desc);

create index idx_datasets_owner
  on public.datasets(owner_id);

create index idx_datasets_project
  on public.datasets(project_id);

create index idx_analysis_jobs_owner
  on public.analysis_jobs(owner_id);

create index idx_analysis_jobs_status
  on public.analysis_jobs(status);

create index idx_analysis_results_job
  on public.analysis_results(job_id);

create index idx_ml_experiments_owner
  on public.ml_experiments(owner_id);

create index idx_ml_models_owner
  on public.ml_models(owner_id);

-- ============================================================
-- END OF SKYTRACE INITIAL SCHEMA
-- ============================================================
