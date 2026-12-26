"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import type { ComponentType, KeyboardEvent as ReactKeyboardEvent, ReactNode } from "react";
import {
  Aperture, Archive, ArrowUpRight, BarChart3,
  BrainCircuit, Command, Compass, Database, FlaskConical,
  FolderKanban, Image as ImageIcon, Menu, Search, Settings, Telescope, Cable, Cloud, CalendarDays, NotebookPen,
  X,
} from "lucide-react";
import { TabSessionGate } from "@/components/auth/tab-session-gate";
import { SpaceNewsTicker } from "@/components/news/space-news-ticker";

type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
  description: string;
  shortcut?: string;
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const navGroups: NavGroup[] = [
  {
    label: "THE UNIVERSE",
    items: [
      { label: "Mission Control", href: "/dashboard", icon: Command, description: "Your scientific workspace", shortcut: "01" },
      { label: "Sky Explorer", href: "/explore", icon: Compass, description: "Discover NASA imagery and objects", shortcut: "02" },
      { label: "Object Catalogue", href: "/catalogue", icon: Database, description: "Search ESA Gaia DR3 records", shortcut: "03" },
    ],
  },
  {
    label: "OBSERVATION",
    items: [
      { label: "Observatory Network", href: "/research/observatory", icon: Telescope, description: "Manage observing sites and instruments" },
      { label: "Device Control", href: "/device", icon: Cable, description: "Connect controllers and inspect live telemetry" },
      { label: "Observation Session", href: "/observation", icon: NotebookPen, description: "Capture images, FITS and field notes" },
      { label: "Environment", href: "/environment", icon: Cloud, description: "Read real instrument sensor measurements" },
      { label: "Astronomical Events", href: "/events", icon: CalendarDays, description: "Browse synchronized celestial events" },
      { label: "Observation Archive", href: "/archive", icon: Archive, description: "Your recorded observations" },
    ],
  },
  {
    label: "RESEARCH",
    items: [
      { label: "Scientific Analysis", href: "/analytics", icon: BarChart3, description: "Research activity and measurements" },
      { label: "Image Workbench", href: "/image-analysis", icon: ImageIcon, description: "Inspect astronomical images" },
      { label: "Datasets", href: "/research/datasets", icon: Database, description: "Curated scientific collections" },
      { label: "Research Projects", href: "/research/projects", icon: FolderKanban, description: "Organise investigations" },
      { label: "ML Laboratory", href: "/research/ml-lab", icon: FlaskConical, description: "Experiments and model registry" },
    ],
  },
  {
    label: "INTELLIGENCE",
    items: [
      { label: "Research Assistant", href: "/intelligence", icon: BrainCircuit, description: "Explore scientific questions" },
    ],
  },
];

const allNavigation = navGroups.flatMap((group) => group.items);

function isPathActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(href + "/");
}

function NavigationItem({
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
      aria-current={active ? "page" : undefined}
      title={item.description}
      className={"st-nav-item" + (active ? " is-active" : "")}
    >
      <span className="st-nav-item__icon"><Icon size={16} strokeWidth={1.65} /></span>
      <span className="st-nav-item__label">{item.label}</span>
      {item.shortcut && <span className="st-nav-item__index">{item.shortcut}</span>}
      {active && <span className="st-nav-item__active-mark" />}
    </Link>
  );
}

function CommandPalette({
  open,
  onClose,
  onNavigate,
}: {
  open: boolean;
  onClose: () => void;
  onNavigate: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const matches = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return allNavigation;
    return allNavigation.filter((item) =>
      (item.label + " " + item.description).toLowerCase().includes(term)
    );
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [open]);

  function close() {
    setQuery("");
    setActiveIndex(0);
    onClose();
  }

  function choose(item: NavItem) {
    router.push(item.href);
    onNavigate();
    close();
  }

  function updateQuery(value: string) {
    setQuery(value);
    setActiveIndex(0);
  }

  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    }
    if (event.key === "Enter" && matches[activeIndex]) {
      event.preventDefault();
      choose(matches[activeIndex]);
    }
    if (event.key === "Escape") close();
  }

  if (!open) return null;

  return (
    <div className="st-command-backdrop" onMouseDown={close}>
      <section
        className="st-command-palette"
        role="dialog"
        aria-modal="true"
        aria-label="Navigate SKYTRACE"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="st-command-search">
          <Search size={18} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => updateQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Find a workspace, catalogue or research tool…"
            aria-label="Search SKYTRACE workspaces"
          />
          <kbd>ESC</kbd>
        </div>
        <div className="st-command-results">
          <p className="st-command-caption">{query ? "MATCHING WORKSPACES" : "JUMP TO WORKSPACE"}</p>
          {matches.length ? matches.map((item, index) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.href}
                className={"st-command-result" + (index === activeIndex ? " is-selected" : "")}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(item)}
              >
                <Icon size={16} />
                <span><strong>{item.label}</strong><small>{item.description}</small></span>
                <ArrowUpRight size={14} />
              </button>
            );
          }) : (
            <p className="st-command-empty">No workspace matches “{query}”. Try a different term.</p>
          )}
        </div>
        <div className="st-command-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> TO NAVIGATE</span>
          <span><kbd>↵</kbd> TO OPEN</span>
        </div>
      </section>
    </div>
  );
}

function AppShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [databaseState, setDatabaseState] = useState<"checking" | "online" | "offline">("checking");
  const closeSidebar = () => setSidebarOpen(false);

  const currentItem = allNavigation.find((item) => isPathActive(pathname, item.href));
  const pageName = currentItem?.label ?? "Workspace";

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setCommandOpen(false);
        setSidebarOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function checkDatabase() {
      try {
        const response = await fetch("/api/health", { cache: "no-store" });
        const result = await response.json();
        if (!cancelled) setDatabaseState(response.ok && result.status === "connected" ? "online" : "offline");
      } catch {
        if (!cancelled) setDatabaseState("offline");
      }
    }
    void checkDatabase();
    const interval = window.setInterval(checkDatabase, 120000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, []);

  if (pathname === "/" || pathname === "/auth" || pathname.startsWith("/auth/")) {
    return <>{children}</>;
  }

  return (
    <div className="st-app-shell">
      <aside className={"st-sidebar" + (sidebarOpen ? " is-open" : "")} id="skytrace-sidebar" aria-label="Main navigation">
        <div className="st-sidebar-brand">
          <Link href="/dashboard" className="st-brand">
            <span className="st-brand__symbol"><Aperture size={22} strokeWidth={1.45} /></span>
            <span className="st-brand__wordmark">SKYTRACE<small>OBSERVE · UNDERSTAND · DISCOVER</small></span>
          </Link>
          <button type="button" className="st-sidebar-close" onClick={closeSidebar} aria-label="Close navigation"><X size={18} /></button>
        </div>

        <div className="st-sidebar-intro">
          <span>THE UNIVERSE IS NOT A DISTANCE.</span>
          <p>It is a question waiting to be explored.</p>
        </div>

        <nav className="st-sidebar-nav">
          {navGroups.map((group) => (
            <div className="st-nav-group" key={group.label}>
              <p className="st-nav-group__label">{group.label}</p>
              {group.items.map((item) => (
                <NavigationItem
                  key={item.href}
                  item={item}
                  active={isPathActive(pathname, item.href)}
                  onNavigate={closeSidebar}
                />
              ))}
            </div>
          ))}
        </nav>

        <div className="st-sidebar-bottom">
          <div className="st-service-state">
            <span className={"st-service-state__dot is-" + databaseState} />
            <span>{databaseState === "checking" ? "CHECKING DATA SERVICES" : databaseState === "online" ? "DATABASE SERVICE AVAILABLE" : "DATABASE SERVICE UNAVAILABLE"}</span>
          </div>
          <p>Service reachability only. Instrument connectivity is reported separately by registered device records.</p>
          <Link href="/settings" className="st-settings-link" onClick={closeSidebar}>
            <Settings size={15} /> Workspace settings <ArrowUpRight size={13} />
          </Link>
        </div>
      </aside>

      {sidebarOpen && <button type="button" className="st-sidebar-scrim" aria-label="Close navigation" onClick={closeSidebar} />}

      <div className="st-shell-main">
        <header className="st-topbar">
          <div className="st-topbar__left">
            <button
              type="button"
              className="st-menu-button"
              onClick={() => setSidebarOpen((open) => !open)}
              aria-label={sidebarOpen ? "Close navigation" : "Open navigation"}
              aria-expanded={sidebarOpen}
              aria-controls="skytrace-sidebar"
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>
            <div className="st-breadcrumb">
              <span>SKYTRACE</span><i>/</i><strong>{pageName}</strong>
            </div>
          </div>
          <div className="st-topbar__actions">
            <button type="button" className="st-command-trigger" onClick={() => setCommandOpen(true)}>
              <Search size={15} /><span>Quick navigation</span><kbd>⌘ K</kbd>
            </button>
            <span className={"st-topbar-service is-" + databaseState}>
              <i />{databaseState === "checking" ? "CHECKING" : databaseState === "online" ? "DATA SERVICE" : "SERVICE OFFLINE"}
            </span>
          </div>
        </header>

        <div className="st-news-region"><SpaceNewsTicker /></div>

        <TabSessionGate>
          <main className="st-main-content">
            <div className="st-page-stage page-enter">{children}</div>
            <footer className="st-global-footer">
              <span>SKYTRACE · ASTRONOMICAL EXPLORATION & RESEARCH</span>
              <span>SCIENTIFIC RECORDS · VERIFIED SOURCES · TRACEABLE METHODS</span>
            </footer>
          </main>
        </TabSessionGate>
      </div>

      <CommandPalette
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        onNavigate={closeSidebar}
      />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<div className="st-app-loading"><Aperture size={24} /> SKYTRACE</div>}>
      <AppShellContent>{children}</AppShellContent>
    </Suspense>
  );
}
