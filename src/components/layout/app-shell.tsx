"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabSessionGate } from "@/components/auth/tab-session-gate";
import { SpaceNewsTicker } from "@/components/news/space-news-ticker";
import { Suspense, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import {
  Activity,
  Aperture,
  BarChart3,
  ChevronDown,
  Database,
  FlaskConical,
  FolderKanban,
  Image,
  Menu,
  Orbit,
  Settings,
  Telescope,
  X,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; className?: string }>;
};

const publicLinks: NavItem[] = [
  { label: "Explore the sky", href: "/explore", icon: Orbit },
  { label: "Object catalogue", href: "/catalogue", icon: Database },
  { label: "Image analysis", href: "/image-analysis", icon: Image },
  { label: "Intelligence", href: "/intelligence", icon: Activity },
];

const researchLinks: NavItem[] = [
  { label: "Research overview", href: "/research", icon: Activity },
  { label: "Observatory devices", href: "/research/observatory", icon: Telescope },
  { label: "Scientific datasets", href: "/research/datasets", icon: Database },
  { label: "ML laboratory", href: "/research/ml-lab", icon: FlaskConical },
  { label: "Research projects", href: "/research/projects", icon: FolderKanban },
];

function NavigationLink({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate: () => void;
}) {
  const Icon = item.icon;

  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      className={`flex items-center gap-3 rounded-md border px-3 py-3 text-[13px] transition-colors ${
        active
          ? "border-[#496579] bg-[#182633] text-[#b5d2df]"
          : "border-transparent text-slate-400 hover:bg-white/[0.045] hover:text-slate-100"
      }`}
    >
      <Icon size={17} />
      <span>{item.label}</span>
    </Link>
  );
}

function AppShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [researchOpen, setResearchOpen] = useState(true);

  const closeSidebar = () => setSidebarOpen(false);

  useEffect(() => {
    closeSidebar();
  }, [pathname]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeSidebar();
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // Public landing and authentication pages use their own layouts.
  if (pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/")) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[#0a0e14]/95 px-4 backdrop-blur-xl sm:px-6 lg:pl-[270px]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center border border-[var(--border)] text-[var(--muted)] transition hover:border-[var(--amber)] hover:text-white lg:hidden"
            aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={sidebarOpen}
            aria-controls="skytrace-sidebar"
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <Link href="/explore" className="flex items-center gap-2.5">
            <div className="brand-mark flex h-9 w-9 items-center justify-center border border-[var(--border)] bg-[#1b1e1d] text-[var(--amber)]">
              <Aperture size={20} />
            </div>

            <div>
              <div className="text-[15px] font-bold tracking-[0.19em] text-[var(--foreground)]">
                SKYTRACE
              </div>
              <div className="hidden text-[9px] tracking-[0.15em] text-[var(--muted)] sm:block">
                GLOBAL ASTRONOMICAL PLATFORM
              </div>
            </div>
          </Link>
        </div>

        <div className="hidden items-center gap-5 text-xs text-slate-400 lg:flex">
          <span className="flex items-center gap-2">
            <span className="status-dot offline" />
            No observatory connected
          </span>
        </div>

        <Link
          href="/settings"
          className="flex items-center gap-2 rounded-md border border-[var(--border)] px-3 py-2.5 text-xs text-slate-300 transition hover:bg-white/5 hover:text-white"
        >
          <Settings size={15} />
          <span className="hidden sm:inline">Settings</span>
        </Link>
      </header>

      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          onClick={closeSidebar}
          className="fixed inset-0 z-[55] bg-black/65 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        id="skytrace-sidebar"
        aria-label="Main navigation"
        aria-hidden={false}
        className={`fixed bottom-0 left-0 top-14 z-[60] flex w-[248px] max-w-[85vw] flex-col border-r border-[var(--border)] bg-[#0a0e14] transition-transform duration-300 ease-out lg:translate-x-0 lg:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.18em] text-[#a8c5d3]">
              NAVIGATION
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Explore the SKYTRACE platform
            </p>
          </div>

          <button
            type="button"
            onClick={closeSidebar}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-slate-500 transition hover:bg-white/5 hover:text-white"
          >
            <X size={17} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-5">
          <div className="mb-2 px-3 text-[9px] font-bold tracking-[0.18em] text-[#8e9188]">
            DISCOVER
          </div>

          <nav className="space-y-0.5">
            {publicLinks.map((item) => (
              <NavigationLink
                key={item.href}
                item={item}
                active={pathname === item.href || pathname.startsWith(item.href + "/")}
                onNavigate={closeSidebar}
              />
            ))}
          </nav>

          <div className="mb-2 mt-6 flex items-center justify-between px-3">
            <span className="text-[10px] font-semibold tracking-[0.15em] text-slate-600">
              RESEARCH WORKSPACE
            </span>

            <button
              type="button"
              onClick={() => setResearchOpen((open) => !open)}
              className="text-slate-500 transition hover:text-slate-200"
              aria-label="Toggle research navigation"
              aria-expanded={researchOpen}
            >
              <ChevronDown
                size={15}
                className={`transition-transform ${researchOpen ? "" : "-rotate-90"}`}
              />
            </button>
          </div>

          {researchOpen && (
            <nav className="space-y-1">
              {researchLinks.map((item) => (
                <NavigationLink
                  key={item.href}
                  item={item}
                  active={
                    pathname === item.href ||
                    (item.href !== "/research" &&
                      pathname.startsWith(item.href + "/"))
                  }
                  onNavigate={closeSidebar}
                />
              ))}
            </nav>
          )}

          <div className="mb-2 mt-6 px-3 text-[9px] font-bold tracking-[0.18em] text-[#8e9188]">
            PLATFORM
          </div>

          <nav className="space-y-1">
            <NavigationLink
              item={{
                label: "Analytics",
                href: "/analytics",
                icon: BarChart3,
              }}
              active={pathname === "/analytics"}
              onNavigate={closeSidebar}
            />

            <NavigationLink
              item={{
                label: "Archive",
                href: "/archive",
                icon: Database,
              }}
              active={pathname === "/archive"}
              onNavigate={closeSidebar}
            />

            <NavigationLink
              item={{
                label: "Settings",
                href: "/settings",
                icon: Settings,
              }}
              active={pathname === "/settings"}
              onNavigate={closeSidebar}
            />
          </nav>
        </div>

        <div className="border-t border-[var(--border)] p-4">
          <div className="flex items-center gap-2">
            <span className="status-dot warning" />
            <span className="text-[11px] text-slate-400">
              Device integration pending
            </span>
          </div>
          <div className="mt-2 text-[10px] text-slate-600">
            SKYTRACE · Global Astronomy Platform
          </div>
        </div>
      </aside>

      <TabSessionGate>
        <main className="min-h-screen pt-14 lg:pl-[248px]">
          <SpaceNewsTicker />
          <div className="min-h-[calc(100vh-100px)] px-4 py-5 sm:px-6 lg:px-7 lg:py-6">
            {children}
          </div>

          <footer className="border-t border-[var(--border)] px-6 py-3 text-[9px] tracking-wide text-slate-600">
            SKYTRACE · Global Astronomical Observation & Intelligence Platform
          </footer>
        </main>
      </TabSessionGate>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[var(--background)]" />
      }
    >
      <AppShellContent>{children}</AppShellContent>
    </Suspense>
  );
}
