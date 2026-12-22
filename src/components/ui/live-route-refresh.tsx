"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

type Props = {
  intervalMs?: number;
};

export function LiveRouteRefresh({ intervalMs = 30000 }: Props) {
  const router = useRouter();

  useEffect(() => {
    function refreshWhenVisible() {
      if (document.visibilityState === "visible") {
        router.refresh();
      }
    }

    const interval = window.setInterval(refreshWhenVisible, intervalMs);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("focus", refreshWhenVisible);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("focus", refreshWhenVisible);
    };
  }, [router, intervalMs]);

  return (
    <span className="st-live-route-refresh" aria-label="Database-backed page data refreshes automatically while this tab is visible">
      <i /> AUTO-REFRESH / {Math.round(intervalMs / 1000)} SEC
    </span>
  );
}
