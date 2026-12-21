"use client";

import Link from "next/link";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Aperture,
  ArrowRight,
  AudioWaveform,
  Camera,
  CircleDot,
  Compass,
  Database,
  Orbit,
  ScanSearch,
  Telescope,
  Waves,
  Zap,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const activityData = [
  { time: "00:00", observations: 12, events: 2 },
  { time: "02:00", observations: 19, events: 3 },
  { time: "04:00", observations: 15, events: 2 },
  { time: "06:00", observations: 28, events: 5 },
  { time: "08:00", observations: 23, events: 3 },
  { time: "10:00", observations: 36, events: 7 },
  { time: "12:00", observations: 31, events: 4 },
  { time: "14:00", observations: 43, events: 8 },
  { time: "16:00", observations: 38, events: 6 },
  { time: "18:00", observations: 52, events: 10 },
  { time: "20:00", observations: 45, events: 7 },
  { time: "22:00", observations: 61, events: 12 },
];

const quickAccess = [
  {
    title: "Explore the sky",
    description: "Navigate celestial objects and discover astronomical targets.",
    href: "/explore",
    icon: Compass,
    accent: "text-cyan-200",
    glow: "from-cyan-400/15",
    tag: "DISCOVERY",
  },
  {
    title: "Image intelligence",
    description: "Inspect astronomical images and begin an analysis workflow.",
    href: "/image-analysis",
    icon: ScanSearch,
    accent: "text-violet-200",
    glow: "from-violet-400/15",
    tag: "ANALYSIS",
  },
  {
    title: "Observation archive",
    description: "Review stored observations and build a research history.",
    href: "/archive",
    icon: Database,
    accent: "text-amber-200",
    glow: "from-amber-400/15",
    tag: "KNOWLEDGE",
  },
];

const intelligenceSignals = [
  {
    code: "OBS-001",
    title: "Image analysis pipeline",
    detail: "Ready for an astronomical image upload",
    status: "AVAILABLE",
    color: "text-emerald-300",
    dot: "bg-emerald-300",
    icon: Camera,
  },
  {
    code: "OBS-002",
    title: "Observatory telemetry",
    detail: "No connected device is reporting telemetry",
    status: "AWAITING DEVICE",
    color: "text-amber-200",
    dot: "bg-amber-300",
    icon: Telescope,
  },
  {
    code: "OBS-003",
    title: "Research data layer",
    detail: "Connect observations and datasets to begin analysis",
    status: "FOUNDATION",
    color: "text-cyan-200",
    dot: "bg-cyan-300",
    icon: Database,
  },
];

function SectionHeading({
  eyebrow,
  title,
  detail,
}: {
  eyebrow: string;
  title: string;
  detail?: string;
}) {
  return (
    <div>
      <p className="text-[9px] font-semibold tracking-[0.24em] text-cyan-300/70">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-lg font-medium tracking-tight text-white sm:text-xl">
        {title}
      </h2>
      {detail && (
        <p className="mt-1 text-xs leading-5 text-slate-500">{detail}</p>
      )}
    </div>
  );
}

export default function IntelligencePage() {
  return (
    <div className="mx-auto max-w-[1500px] space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-[9px] tracking-[0.2em] text-slate-500">
          <span className="text-cyan-300">SKYTRACE</span>
          <span>/</span>
          <span>INTELLIGENCE CENTRE</span>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-300" />
          <span className="text-[9px] tracking-[0.12em] text-slate-400">
            OBSERVATORY NOT CONNECTED
          </span>
        </div>
      </div>

      <section className="relative isolate min-h-[360px] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#080e1c] sm:min-h-[420px]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_46%,rgba(84,83,185,0.30),transparent_38%),radial-gradient(ellipse_at_60%_70%,rgba(17,130,169,0.18),transparent_38%),linear-gradient(110deg,#080e1c_5%,rgba(8,14,28,0.92)_42%,rgba(8,14,28,0.35)_100%)]" />
        <div className="absolute inset-0 opacity-50 [background-image:radial-gradient(1px_1px_at_12%_22%,#fff_99%,transparent),radial-gradient(1px_1px_at_26%_68%,#b8e8ff_99%,transparent),radial-gradient(1px_1px_at_42%_17%,#fff_99%,transparent),radial-gradient(2px_2px_at_76%_25%,#d9caff_99%,transparent),radial-gradient(1px_1px_at_87%_64%,#fff_99%,transparent),radial-gradient(1px_1px_at_66%_82%,#fff_99%,transparent)] [background-size:260px_220px]" />
        <div className="absolute -right-12 top-1/2 h-[340px] w-[340px] -translate-y-1/2 rounded-full border border-cyan-200/[0.12] sm:right-[8%] sm:h-[440px] sm:w-[440px]">
          <div className="absolute inset-5 rounded-full border border-violet-200/[0.12]" />
          <div className="absolute inset-12 rounded-full border border-white/[0.07]" />
          <div className="absolute left-[16%] top-[22%] h-2 w-2 rounded-full bg-cyan-200 shadow-[0_0_22px_7px_rgba(103,232,249,0.35)]" />
          <div className="absolute bottom-[18%] right-[14%] h-1.5 w-1.5 rounded-full bg-violet-200 shadow-[0_0_18px_6px_rgba(196,181,253,0.45)]" />
          <div className="absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-br from-indigo-300/20 via-violet-500/10 to-cyan-400/10 blur-3xl" />
        </div>

        <div className="relative z-10 flex min-h-[360px] flex-col justify-between p-6 sm:min-h-[420px] sm:p-10">
          <div className="flex items-center gap-2">
            <Aperture size={15} className="text-cyan-200" />
            <span className="text-[9px] font-medium tracking-[0.24em] text-cyan-100/80">
              ASTRONOMICAL INTELLIGENCE NETWORK
            </span>
          </div>

          <div className="max-w-[590px] py-12">
            <p className="text-[10px] tracking-[0.24em] text-violet-200/80">
              OBSERVE / ANALYSE / UNDERSTAND
            </p>
            <h1 className="mt-4 text-4xl font-light leading-[1.08] tracking-[-0.045em] text-white sm:text-6xl">
              The universe,
              <br />
              <span className="bg-gradient-to-r from-cyan-200 via-blue-200 to-violet-200 bg-clip-text text-transparent">
                interpreted.
              </span>
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-slate-300/70">
              A unified environment for astronomical discovery, image
              intelligence, observation data and scientific research.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/image-analysis"
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-200/20 bg-cyan-200/[0.12] px-4 py-3 text-xs font-medium text-cyan-100 transition hover:bg-cyan-200/[0.2]"
              >
                <ScanSearch size={15} />
                Analyse an image
                <ArrowRight size={14} />
              </Link>
              <Link
                href="/explore"
                className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-slate-200 transition hover:bg-white/[0.09]"
              >
                <Compass size={15} />
                Explore the sky
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[9px] tracking-[0.14em] text-slate-500">
            <span>INTELLIGENCE SYSTEM / 01</span>
            <span>RESEARCH ENVIRONMENT</span>
            <span>DEVICE LINK / PENDING</span>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[9px] tracking-[0.16em] text-slate-500">CONNECTED OBSERVATORIES</span>
            <Telescope size={15} className="text-cyan-200/70" />
          </div>
          <div className="mt-4 flex items-end justify-between">
            <span className="text-3xl font-light text-white">0</span>
            <span className="text-[9px] text-amber-200">Awaiting connection</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[9px] tracking-[0.16em] text-slate-500">YOUR OBSERVATIONS</span>
            <Activity size={15} className="text-violet-200/70" />
          </div>
          <div className="mt-4 flex items-end justify-between">
            <span className="text-3xl font-light text-white">—</span>
            <span className="text-[9px] text-slate-500">No records yet</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[9px] tracking-[0.16em] text-slate-500">IMAGE WORKFLOWS</span>
            <ScanSearch size={15} className="text-emerald-200/70" />
          </div>
          <div className="mt-4 flex items-end justify-between">
            <span className="text-3xl font-light text-white">READY</span>
            <span className="text-[9px] text-emerald-200">Upload enabled</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-4">
          <div className="flex items-center justify-between">
            <span className="text-[9px] tracking-[0.16em] text-slate-500">RESEARCH DATASETS</span>
            <Database size={15} className="text-amber-200/70" />
          </div>
          <div className="mt-4 flex items-end justify-between">
            <span className="text-3xl font-light text-white">—</span>
            <span className="text-[9px] text-slate-500">Awaiting records</span>
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.45fr_0.85fr]">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0a1120]/80 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <SectionHeading
              eyebrow="OBSERVATION ACTIVITY"
              title="Signal overview"
              detail="Illustrative sample visualization — not live telescope telemetry."
            />
            <span className="rounded-md border border-amber-200/15 bg-amber-200/[0.06] px-2.5 py-1.5 text-[8px] tracking-[0.12em] text-amber-100">
              SAMPLE DATA
            </span>
          </div>

          <div className="mt-6 h-[245px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                <defs>
                  <linearGradient id="observationFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#67d9ed" stopOpacity={0.24} />
                    <stop offset="100%" stopColor="#67d9ed" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="eventFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.17} />
                    <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(148,163,184,0.09)" vertical={false} />
                <XAxis dataKey="time" tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#718096", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    background: "#101a2b",
                    border: "1px solid rgba(148,163,184,0.18)",
                    borderRadius: 10,
                    color: "#e2e8f0",
                    fontSize: 11,
                  }}
                />
                <Area type="monotone" dataKey="observations" name="Observations" stroke="#67d9ed" strokeWidth={2} fill="url(#observationFill)" />
                <Area type="monotone" dataKey="events" name="Events" stroke="#a78bfa" strokeWidth={1.5} fill="url(#eventFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex flex-wrap gap-5 border-t border-white/[0.07] pt-4 text-[9px] text-slate-500">
            <span className="flex items-center gap-2"><span className="h-1.5 w-4 rounded-full bg-cyan-300" /> Observation activity</span>
            <span className="flex items-center gap-2"><span className="h-1.5 w-4 rounded-full bg-violet-300" /> Event markers</span>
            <span>Illustrative 24-hour profile</span>
          </div>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0a1120]/80 p-5 sm:p-6">
          <SectionHeading
            eyebrow="SYSTEM INTELLIGENCE"
            title="Operational signals"
            detail="Current platform readiness."
          />
          <div className="mt-5 space-y-3">
            {intelligenceSignals.map((signal) => {
              const Icon = signal.icon;
              return (
                <div key={signal.code} className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Icon size={14} className="text-slate-400" />
                      <span className="text-[9px] tracking-[0.12em] text-slate-500">{signal.code}</span>
                    </div>
                    <span className={`flex items-center gap-1.5 text-[8px] tracking-[0.1em] ${signal.color}`}>
                      <span className={`h-1.5 w-1.5 rounded-full ${signal.dot}`} />
                      {signal.status}
                    </span>
                  </div>
                  <p className="mt-3 text-xs font-medium text-slate-200">{signal.title}</p>
                  <p className="mt-1 text-[10px] leading-5 text-slate-500">{signal.detail}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <SectionHeading
            eyebrow="INTELLIGENCE MODULES"
            title="Choose your next investigation"
            detail="Move from discovery to analysis, then into structured research."
          />
          <span className="text-[9px] tracking-[0.13em] text-slate-600">PLATFORM MODULES / 03</span>
        </div>
        <div className="grid gap-3 lg:grid-cols-3">
          {quickAccess.map((item, index) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="group relative overflow-hidden rounded-xl border border-white/[0.08] bg-[#0a1120]/80 p-5 transition duration-300 hover:-translate-y-1 hover:border-cyan-200/20 hover:bg-[#101a2b]"
              >
                <div className={`pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full bg-gradient-to-br ${item.glow} to-transparent blur-3xl opacity-70 transition group-hover:opacity-100`} />
                <div className="relative">
                  <div className="flex items-center justify-between">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.035] ${item.accent}`}>
                      <Icon size={19} />
                    </div>
                    <span className="text-[8px] tracking-[0.18em] text-slate-600">0{index + 1} / {item.tag}</span>
                  </div>
                  <h3 className="mt-6 text-base font-medium text-white">{item.title}</h3>
                  <p className="mt-2 min-h-10 text-xs leading-6 text-slate-500">{item.description}</p>
                  <div className="mt-5 flex items-center justify-between border-t border-white/[0.07] pt-4 text-[10px] text-slate-400">
                    <span>Open module</span>
                    <ArrowRight size={14} className="transition group-hover:translate-x-1 group-hover:text-cyan-200" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="grid gap-3 md:grid-cols-2">
        <Link href="/research/observatory" className="group flex items-center justify-between rounded-xl border border-white/[0.08] bg-gradient-to-r from-cyan-300/[0.06] to-transparent p-5 transition hover:border-cyan-200/20">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-cyan-200/10 bg-cyan-200/[0.06] text-cyan-200">
              <Telescope size={20} />
            </div>
            <div>
              <p className="text-[9px] tracking-[0.18em] text-cyan-200/70">OBSERVATORY CONTROL</p>
              <p className="mt-1 text-sm text-white">Connect research hardware</p>
              <p className="mt-1 text-[10px] text-slate-500">Device integration and telemetry workspace</p>
            </div>
          </div>
          <ArrowRight size={17} className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-cyan-200" />
        </Link>
        <Link href="/research/ml-lab" className="group flex items-center justify-between rounded-xl border border-white/[0.08] bg-gradient-to-r from-violet-300/[0.06] to-transparent p-5 transition hover:border-violet-200/20">
          <div className="flex items-center gap-4">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-200/10 bg-violet-200/[0.06] text-violet-200">
              <Zap size={20} />
            </div>
            <div>
              <p className="text-[9px] tracking-[0.18em] text-violet-200/70">COMPUTATIONAL ASTRONOMY</p>
              <p className="mt-1 text-sm text-white">Enter the ML laboratory</p>
              <p className="mt-1 text-[10px] text-slate-500">Prepare experiments and model workflows</p>
            </div>
          </div>
          <ArrowRight size={17} className="text-slate-500 transition group-hover:translate-x-1 group-hover:text-violet-200" />
        </Link>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-[9px] text-slate-600">
        <span>SKYTRACE INTELLIGENCE / PLATFORM FOUNDATION</span>
        <span>Live scientific data will appear after source integrations are configured.</span>
      </div>
    </div>
  );
}
