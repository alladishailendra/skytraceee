"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

export const SKYTRACE_TAB_SESSION = "skytrace_tab_authenticated";

export function TabSessionGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let active = true;

    async function verifySession() {
      if (pathname === "/auth" || pathname.startsWith("/auth/")) {
        setAllowed(true);
        return;
      }

      const tabAuthenticated =
        sessionStorage.getItem(SKYTRACE_TAB_SESSION) === "true";

      if (tabAuthenticated) {
        setAllowed(true);
        return;
      }

      setAllowed(false);

      try {
        const supabase = createClient();
        const { data, error } = await supabase.auth.getUser();

        if (!active) return;

        if (!error && data.user) {
          sessionStorage.setItem(SKYTRACE_TAB_SESSION, "true");
          setAllowed(true);
          return;
        }
      } catch {
        // Session verification failed; redirect to authentication.
      }

      if (!active) return;

      const next = `${window.location.pathname}${window.location.search}`;

      router.replace(`/auth?next=${encodeURIComponent(next)}`);
    }

    verifySession();

    return () => {
      active = false;
    };
  }, [pathname, router]);

  if (!allowed) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--background)]">
        <div className="flex items-center gap-3 text-sm text-slate-400">
          <Loader2 size={19} className="animate-spin" />
          Checking SKYTRACE access...
        </div>
      </div>
    );
  }

  return <>{children}</>;
}