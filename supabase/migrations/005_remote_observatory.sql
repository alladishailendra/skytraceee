-- SKYTRACE / Remote Observatory
-- Secure outbound-polling agent model. Telescope traffic never comes directly from a browser.

CREATE TABLE IF NOT EXISTS public.observatory_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  observatory_id uuid NOT NULL REFERENCES public.observatories(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  protocol text NOT NULL DEFAULT 'alpaca' CHECK (protocol IN ('alpaca')),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'error')),
  capabilities jsonb NOT NULL DEFAULT '{}'::jsonb,
  mount_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  latest_frame_path text,
  latest_frame_at timestamptz,
  last_seen_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.observatory_commands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES public.observatory_agents(id) ON DELETE CASCADE,
  observatory_id uuid NOT NULL REFERENCES public.observatories(id) ON DELETE CASCADE,
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  issued_by uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  command_type text NOT NULL CHECK (command_type IN (
    'slew_equatorial', 'abort_slew', 'park', 'expose', 'start_preview', 'stop_preview'
  )),
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN (
    'pending', 'dispatched', 'completed', 'failed', 'expired'
  )),
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 minutes'),
  completed_at timestamptz
);

CREATE INDEX IF NOT EXISTS observatory_agents_owner_site_idx
  ON public.observatory_agents(owner_id, observatory_id);
CREATE INDEX IF NOT EXISTS observatory_commands_agent_queue_idx
  ON public.observatory_commands(agent_id, status, created_at);

ALTER TABLE public.observatory_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.observatory_commands ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owners can view observatory agents" ON public.observatory_agents;
CREATE POLICY "Owners can view observatory agents"
  ON public.observatory_agents FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

DROP POLICY IF EXISTS "Owners can view observatory commands" ON public.observatory_commands;
CREATE POLICY "Owners can view observatory commands"
  ON public.observatory_commands FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()));

GRANT SELECT ON public.observatory_agents TO authenticated;
GRANT SELECT ON public.observatory_commands TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.observatory_agents FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.observatory_commands FROM anon, authenticated;

-- Latest camera frame is private. Uploads and signed URLs are created by server-side service-role routes.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('observatory-live-frames', 'observatory-live-frames', false, 5242880, ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = ARRAY['image/jpeg'];
