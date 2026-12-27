import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only service-role client. Import this from route handlers only.
 * Never expose the service key to a Client Component or NEXT_PUBLIC variable.
 */
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for trusted scientific result storage.");
  }

  return createSupabaseClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
