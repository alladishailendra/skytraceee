"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { TabSessionGate } from "@/components/auth/tab-session-gate";
import { SpaceNewsTicker } from "@/components/news/space-news-ticker";
import { Suspense, useEffect, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import {
  Activity, Aperture, Archive, ArrowUpRight, BarChart3, ChevronDown,
  Compass, Database, FlaskConical, FolderKanban, Menu, Orbit, Settings,
  Telescope, X, BrainCircuit, Radio, Command,
} from "lucide-react";

type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; className?: string }>;
  note?: string;
};

const primaryLinks: NavItem[] = [
  { label: "Mission control", href: "/dashboard", icon: Command, note: "01" },
  { label: "Sky explorer", href: "/explore", icon: Compass, note: "02" },
  { label: "Observatory", href: "/research/observatory", icon: Telescope, note: "03" },
  { label: "Scientific analysis", href: "/analytics", icon: BarChart3, note: "04" },
  { label: "AI intelligence", href: "/intelligence", icon: BrainCircuit, note: "05" },
];

const researchLinks: NavItem[] = [
  { label: "Data catalogue", href: "/catalogue", icon: Database },
  { label: "Research datasets", href: "/research/datasets", icon: Archive },
  { label: "ML laboratory", href: "/research/ml-lab", icon: FlaskConical },
  { label: "Research projects", href: "/research/projects", icon: FolderKanban },
  { label: "Image inspection", href: "/image-analysis", icon: Orbit },
];

function NavigationLink({ item, active, onNavigate }: {
  item: NavItem; active: boolean; onNavigate: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link href={item.href} onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={`group relative flex min-h-10 items-center gap-3 border px-3 py-2.5 text-[12px] transition-all duration-200 ${
        active
          ? "nav-active border-[rgba(142,184,200,.22)] text-[#e7eef2]"
          : "border-transparent text-slate-400 hover:border-white/[.06] hover:bg-white/[.035] hover:text-slate-100"
      }`}>
      <Icon size={16} className={active ? "text-[var(--cyan)]" : "text-slate-500 group-hover:text-slate-300"} />
      <span className="flex-1">{item.label}</span>
      {item.note && <span className="font-mono text-[9px] text-slate-600">{item.note}</span>}
      {active && <ArrowUpRight size={12} className="text-[var(--cyan)]" />}
    </Link>
  );
}

function AppShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [researchOpen, setResearchOpen] = useState(true);
  const closeSidebar = () => setSidebarOpen(false);

  useEffect(() => { closeSidebar(); }, [pathname]);
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeSidebar();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  if (pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/")) {
    return <>{children}</>;
  }

  const isActive = (href: string) =>
    pathname === href || (href !== "/research" && pathname.startsWith(href + "/"));

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      <header className="fixed inset-x-0 top-0 z-50 flex h-[62px] items-center justify-between border-b border-[var(--border)] bg-[#080c12]/95 px-4 backdrop-blur-2xl sm:px-6 lg:pl-[286px]">
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => setSidebarOpen((open) => !open)}
            className="flex h-9 w-9 items-center justify-center border border-[var(--border)] text-[var(--muted)] hover:text-white lg:hidden"
            aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={sidebarOpen} aria-controls="skytrace-sidebar">
            {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <Link href="/dashboard" className="flex items-center gap-3">
            <span className="brand-mark flex h-9 w-9 items-center justify-center text-[var(--amber)]">
              <Aperture size={19} />
            </span>
            <span>
              <span className="block text-[14px] font-semibold tracking-[.2em]">SKYTRACE</span>
              <span className="hidden text-[8px] tracking-[.2em] text-slate-500 sm:block">OBSERVATION · SCIENCE · DISCOVERY</span>
            </span>
          </Link>
        </div>
        <div className="hidden items-center gap-5 lg:flex">
          <span className="text-[9px] tracking-[.18em] text-slate-600">GLOBAL OBSERVATORY NETWORK</span>
          <span className="h-4 w-px bg-white/10" />
          <span className="flex items-center gap-2 text-[10px] text-slate-400">
            <span className="status-dot warning" /> INSTRUMENT LINK PENDING
          </span>
        </div>
        <Link href="/settings" className="flex items-center gap-2 border border-[var(--border)] px-3 py-2 text-[11px] text-slate-300 transition hover:border-[var(--border-strong)] hover:text-white">
          <Settings size={14} /><span className="hidden sm:inline">Workspace settings</span>
        </Link>
      </header>

      {sidebarOpen && <button type="button" aria-label="Close navigation menu" onClick={closeSidebar}
        className="fixed inset-0 z-[55] bg-black/70 backdrop-blur-sm lg:hidden" />}

      <aside id="skytrace-sidebar" aria-label="Main navigation"
        className={`fixed bottom-0 left-0 top-[62px] z-[60] flex w-[264px] max-w-[86vw] flex-col border-r border-[var(--border)] bg-[#090d13] transition-transform duration-300 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}>
        <div className="border-b border-[var(--border)] px-5 py-5">
          <p className="text-[9px] font-semibold tracking-[.22em] text-[var(--amber)]">RESEARCH CONSOLE</p>
          <p className="mt-2 text-[11px] leading-5 text-slate-500">A unified workspace for observing and understanding the universe.</p>
        </div>
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <p className="mb-2 px-3 text-[9px] font-semibold tracking-[.2em] text-slate-600">OPERATIONS</p>
          <nav className="space-y-1">
            {primaryLinks.map((item) => <NavigationLink key={item.href} item={item} active={isActive(item.href)} onNavigate={closeSidebar} />)}
          </nav>
          <div className="mb-2 mt-7 flex items-center justify-between px-3">
            <span className="text-[9px] font-semibold tracking-[.2em] text-slate-600">RESEARCH & DATA</span>
            <button type="button" onClick={() => setResearchOpen((open) => !open)}
              className="text-slate-500 hover:text-white" aria-label="Toggle research navigation" aria-expanded={researchOpen}>
              <ChevronDown size={14} className={`transition-transform ${researchOpen ? "" : "-rotate-90"}`} />
            </button>
          </div>
          {researchOpen && <nav className="space-y-1">
            {researchLinks.map((item) => <NavigationLink key={item.href} item={item} active={isActive(item.href)} onNavigate={closeSidebar} />)}
          </nav>}
          <div className="mb-2 mt-7 px-3 text-[9px] font-semibold tracking-[.2em] text-slate-600">RECORDS</div>
          <NavigationLink item={{ label: "Observation archive", href: "/archive", icon: Archive }} active={isActive("/archive")} onNavigate={closeSidebar} />
        </div>
        <div className="border-t border-[var(--border)] p-4">
          <div className="flex items-center gap-2">
            <span className="status-dot warning" />
            <span className="text-[10px] text-slate-400">Hardware integration pending</span>
          </div>
          <p className="mt-2 text-[9px] leading-4 text-slate-600">Connect an observatory to begin receiving instrument telemetry.</p>
          <p className="mt-3 font-mono text-[8px] tracking-[.12em] text-slate-700">SKYTRACE / RESEARCH SYSTEM</p>
        </div>
      </aside>

      <TabSessionGate>
        <main className="min-h-screen pt-[62px] lg:pl-[264px]">
          <SpaceNewsTicker />
          <div className="page-enter min-h-[calc(100vh-108px)] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            {children}
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] px-6 py-4 text-[9px] tracking-wide text-slate-600">
            <span>SKYTRACE · ASTRONOMICAL OBSERVATION & RESEARCH</span>
            <span>SCIENTIFIC DATA · INSTRUMENT OPERATIONS · DISCOVERY</span>
          </footer>
        </main>
      </TabSessionGate>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
    <AppShellContent>{children}</AppShellContent>
  </Suspense>;
}
