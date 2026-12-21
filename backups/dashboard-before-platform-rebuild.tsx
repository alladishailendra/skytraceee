"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Aperture,
  Archive,
  ArrowUpRight,
  BarChart3,
  Bell,
  Camera,
  ChevronRight,
  Cloud,
  CloudMoon,
  Compass,
  Cpu,
  Database,
  Gauge,
  HardDrive,
  LayoutDashboard,
  Menu,
  Moon,
  Radio,
  Settings,
  ShieldCheck,
  Signal,
  Sun,
  Thermometer,
  Waves,
  X,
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

import type { LucideIcon } from "lucide-react";

const navigation = [
  { name: "Overview", href: "/", icon: LayoutDashboard },
  { name: "Observation", href: "/observation", icon: Camera },
  { name: "Sky Intelligence", href: "/intelligence", icon: Aperture },
  { name: "Environment", href: "/environment", icon: Cloud },
  { name: "Archive", href: "/archive", icon: Archive },
  { name: "Transient Events", href: "/events", icon: Zap },
  { name: "Device Control", href: "/device", icon: Cpu },
  { name: "Analytics", href: "/analytics", icon: BarChart3 },
  { name: "Settings", href: "/settings", icon: Settings },
];

const chartData = [
  { time: "20:00", brightness: 18 },
  { time: "20:30", brightness: 25 },
  { time: "21:00", brightness: 22 },
  { time: "21:30", brightness: 37 },
  { time: "22:00", brightness: 31 },
  { time: "22:30", brightness: 46 },
  { time: "23:00", brightness: 42 },
  { time: "23:30", brightness: 55 },
  { time: "00:00", brightness: 49 },
];

interface MetricCardProps {
  title: string;
  value: string;
  unit: string;
  detail: string;
  icon: LucideIcon;
  color: string;
  tag?: string;
}

function MetricCard({
  title,
  value,
  unit,
  detail,
  icon: Icon,
  color,
  tag,
}: MetricCardProps) {
  return (
    <article className="metric-card group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101a2b]/90 p-5">
      <div className="absolute -right-8 -top-10 h-28 w-28 rounded-full opacity-[0.07] blur-2xl transition-opacity group-hover:opacity-20" style={{ background: color }} />

      <div className="relative flex items-center justify-between gap-3">
        <span className="text-[13px] font-medium text-slate-400">
          {title}
        </span>

        <div
          className="rounded-xl border border-white/[0.05] bg-white/[0.045] p-2.5"
          style={{ color }}
        >
          <Icon size={19} strokeWidth={1.8} />
        </div>
      </div>

      <div className="relative mt-6 flex items-baseline gap-2">
        <span className="text-[30px] font-semibold tracking-tight text-white">
          {value}
        </span>
        <span className="text-sm text-slate-500">{unit}</span>
      </div>

      <div className="relative mt-3 flex items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">{detail}</p>
        {tag && (
          <span className="shrink-0 rounded-md border border-white/[0.07] px-2 py-1 text-[9px] text-slate-500">
            {tag}
          </span>
        )}
      </div>
    </article>
  );
}

function SectionHeading({
  title,
  description,
  right,
}: {
  title: string;
  description?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h3 className="text-[15px] font-semibold text-slate-100">{title}</h3>
        {description && (
          <p className="mt-1 text-xs text-slate-500">{description}</p>
        )}
      </div>
      {right}
    </div>
  );
}

export default function Home() {
  const [time, setTime] = useState<Date | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const updateTime = () => setTime(new Date());

    updateTime();

    const timer = window.setInterval(updateTime, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const formattedTime = time
    ? time.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      })
    : "--:--:--";

  const formattedDate = time
    ? time.toLocaleDateString("en-IN", {
        weekday: "long",
        day: "2-digit",
        month: "long",
        year: "numeric",
      })
    : "Synchronizing clock...";

  return (
    <main className="space-background relative min-h-screen overflow-hidden text-white">
      <div className="star-field" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-one" aria-hidden="true" />
      <div className="ambient-glow ambient-glow-two" aria-hidden="true" />
      <div className="grid-overlay" aria-hidden="true" />

      <div className="relative z-10 flex min-h-screen">
        {menuOpen && (
          <button
            className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation overlay"
          />
        )}

        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-[255px] flex-col border-r border-white/[0.07] bg-[#091221]/95 backdrop-blur-2xl transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
            menuOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex h-[82px] items-center justify-between border-b border-white/[0.07] px-6">
            <Link href="/" className="flex items-center gap-3">
              <div className="brand-mark flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-300/20 bg-cyan-400/10">
                <Aperture className="text-cyan-300" size={23} />
              </div>

              <div>
                <h1 className="text-xl font-bold tracking-[0.17em]">
                  SKYTRACE
                </h1>
                <p className="mt-0.5 text-[9px] tracking-[0.25em] text-slate-500">
                  DIGITAL OBSERVATORY
                </p>
              </div>
            </Link>

            <button
              onClick={() => setMenuOpen(false)}
              className="text-slate-400 lg:hidden"
              aria-label="Close navigation"
            >
              <X size={20} />
            </button>
          </div>

          <div className="px-5 pt-7">
            <p className="mb-4 px-2 text-[10px] font-semibold tracking-[0.22em] text-slate-600">
              OBSERVATORY
            </p>

            <nav className="space-y-1">
              {navigation.map((item, index) => {
                const Icon = item.icon;

                return (
                  <Link
                    key={item.name}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    className={`nav-item group flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] transition-all ${
                      index === 0
                        ? "nav-active border border-cyan-300/10 bg-cyan-400/[0.10] text-cyan-300"
                        : "text-slate-400 hover:bg-white/[0.045] hover:text-white"
                    }`}
                  >
                    <Icon size={17} strokeWidth={1.8} />
                    <span>{item.name}</span>
                    {index === 0 && (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-cyan-300 shadow-[0_0_10px_#55d9f5]" />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto p-5">
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <div className="mb-3 flex items-center gap-2">
                <Radio size={15} className="text-cyan-300" />
                <span className="text-xs font-medium">Station connection</span>
              </div>

              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-slate-500" />
                <span className="text-xs text-slate-400">Device offline</span>
              </div>

              <p className="mt-3 text-[10px] leading-relaxed text-slate-600">
                Your ESP32-S3 station will appear here after its first
                authenticated heartbeat.
              </p>
            </div>

            <div className="mt-5 flex items-center justify-center gap-2 text-[10px] text-slate-600">
              <span>SKYTRACE</span>
              <span className="h-1 w-1 rounded-full bg-slate-700" />
              <span>v1.0 Experimental Observatory</span>
            </div>
          </div>
        </aside>

        <section className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex h-[82px] items-center justify-between border-b border-white/[0.07] bg-[#080d19]/85 px-5 backdrop-blur-2xl md:px-9">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setMenuOpen(true)}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-white/5 lg:hidden"
                aria-label="Open navigation"
              >
                <Menu size={21} />
              </button>

              <div>
                <p className="text-[11px] text-slate-500">
                  Observatory <span className="mx-1 text-slate-700">/</span>{" "}
                  Overview
                </p>
                <h2 className="mt-1 text-lg font-semibold tracking-tight">
                  Mission Control
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-5 md:gap-7">
              <div className="hidden text-right sm:block">
                <p className="font-mono text-sm tracking-wider text-cyan-300">
                  {formattedTime}
                </p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {formattedDate}
                </p>
              </div>

              <button
                className="relative rounded-xl border border-white/[0.07] bg-white/[0.02] p-2.5 text-slate-400 transition hover:border-cyan-300/20 hover:text-cyan-300"
                aria-label="Notifications"
              >
                <Bell size={18} />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-slate-500" />
              </button>

              <div className="flex h-9 w-9 items-center justify-center rounded-full border border-cyan-300/20 bg-cyan-400/10 text-xs font-semibold text-cyan-300">
                ST
              </div>
            </div>
          </header>

          <div className="mx-auto max-w-[1700px] space-y-8 p-5 md:p-8 xl:p-9">
            <section className="relative">
              <div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-end">
                <div>
                  <div className="mb-4 flex items-center gap-2">
                    <Moon size={15} className="text-cyan-300" />
                    <span className="text-[10px] font-semibold tracking-[0.24em] text-cyan-300">
                      ASTRONOMICAL MONITORING SYSTEM
                    </span>
                  </div>

                  <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-[42px]">
                    Explore the{" "}
                    <span className="text-gradient">Night Sky.</span>
                  </h1>

                  <p className="mt-3 max-w-xl text-sm leading-7 text-slate-400">
                    Your centralized observation station for sky imaging,
                    environmental monitoring and astronomical analysis.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-4 py-3">
                    <span className="h-2 w-2 rounded-full bg-slate-500" />
                    <span className="text-xs text-slate-400">
                      Hardware disconnected
                    </span>
                  </div>

                  <Link
                    href="/observation"
                    className="flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-xs font-semibold text-[#07111e] shadow-[0_0_24px_rgba(34,211,238,0.12)] transition hover:-translate-y-0.5 hover:bg-cyan-300"
                  >
                    <Camera size={16} />
                    Observation Console
                    <ChevronRight size={15} />
                  </Link>
                </div>
              </div>
            </section>

            <section className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
              <article className="station-card relative min-h-[240px] overflow-hidden rounded-2xl border border-cyan-300/[0.10] bg-gradient-to-br from-[#12233b] via-[#101a2d] to-[#11132b] p-6 md:p-7">
                <div className="absolute -right-20 -top-28 h-80 w-80 rounded-full border border-cyan-300/[0.07]" />
                <div className="absolute -right-8 -top-16 h-64 w-64 rounded-full border border-cyan-300/[0.08]" />
                <div className="absolute -right-1 -top-5 h-48 w-48 rounded-full border border-cyan-300/[0.08]" />

                <div className="relative flex h-full flex-col justify-between gap-7 md:flex-row md:items-center">
                  <div className="max-w-lg">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <Activity size={15} className="text-cyan-300" />
                      <span className="tracking-[0.12em]">STATION STATUS</span>
                    </div>

                    <h3 className="mt-4 text-2xl font-semibold tracking-tight">
                      Awaiting connection
                    </h3>

                    <p className="mt-2 max-w-md text-xs leading-6 text-slate-400">
                      The ESP32-S3 observation station has not yet established
                      a connection with the SKYTRACE backend.
                    </p>

                    <div className="mt-5 inline-flex items-center gap-2 rounded-lg border border-white/[0.08] bg-black/20 px-3 py-2">
                      <span className="h-2 w-2 rounded-full bg-slate-500" />
                      <span className="text-[11px] text-slate-400">
                        Offline · Waiting for device heartbeat
                      </span>
                    </div>
                  </div>

                  <div className="orbit-visual relative mx-auto flex h-36 w-36 shrink-0 items-center justify-center md:mr-8">
                    <div className="orbit-ring orbit-ring-one" />
                    <div className="orbit-ring orbit-ring-two" />
                    <div className="orbit-ring orbit-ring-three" />
                    <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-300/20 bg-cyan-300/[0.10] text-cyan-300 shadow-[0_0_35px_rgba(85,217,245,0.13)]">
                      <CloudMoon size={34} strokeWidth={1.5} />
                    </div>
                    <span className="absolute right-7 top-7 h-2 w-2 rounded-full bg-cyan-300 shadow-[0_0_12px_#55d9f5]" />
                  </div>
                </div>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#101a2b]/90 p-6">
                <div className="flex items-center gap-2 text-xs text-slate-400">
                  <Compass size={15} className="text-violet-300" />
                  <span className="tracking-[0.12em]">OBSERVATION MODE</span>
                </div>

                <div className="mt-5 flex items-center justify-between">
                  <h3 className="text-2xl font-semibold">Standby</h3>
                  <span className="rounded-lg border border-violet-300/10 bg-violet-300/[0.06] px-2.5 py-1 text-[10px] text-violet-300">
                    INACTIVE
                  </span>
                </div>

                <p className="mt-2 text-xs text-slate-500">
                  No active observation session
                </p>

                <div className="mt-6 space-y-4 border-t border-white/[0.07] pt-4">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Camera positioning</span>
                    <span className="text-slate-300">Unavailable</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Last heartbeat</span>
                    <span className="text-slate-300">Not received</span>
                  </div>
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-500">Session state</span>
                    <span className="text-slate-300">Not started</span>
                  </div>
                </div>
              </article>
            </section>

            <section>
              <SectionHeading
                title="Environmental Overview"
                description="Atmospheric conditions around your observation station"
                right={
                  <span className="flex items-center gap-2 text-[10px] tracking-wider text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full bg-slate-500" />
                    AWAITING DEVICE DATA
                  </span>
                }
              />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  title="Temperature"
                  value="--"
                  unit="°C"
                  detail="Awaiting BME280 data"
                  icon={Thermometer}
                  color="#f5a76b"
                />
                <MetricCard
                  title="Humidity"
                  value="--"
                  unit="%"
                  detail="Awaiting BME280 data"
                  icon={Waves}
                  color="#62c9fa"
                />
                <MetricCard
                  title="Light Intensity"
                  value="--"
                  unit="lux"
                  detail="Awaiting light sensor data"
                  icon={Sun}
                  color="#f4d47b"
                />
                <MetricCard
                  title="Cloud Obstruction"
                  value="--"
                  unit="%"
                  detail="Awaiting image analysis"
                  icon={Cloud}
                  color="#b69aff"
                />
              </div>
            </section>

            <section className="grid gap-5 xl:grid-cols-[1.55fr_1fr]">
              <article className="rounded-2xl border border-white/[0.08] bg-[#101a2b]/90 p-5 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Sky Brightness Profile
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Illustrative demo dataset · Not physical sensor readings
                    </p>
                  </div>

                  <div className="flex items-center gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2">
                    <span className="h-2 w-2 rounded-full bg-cyan-300" />
                    <span className="text-[10px] text-slate-400">
                      Demo dataset
                    </span>
                  </div>
                </div>

                <div className="mt-7 h-[245px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={chartData}
                      margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    >
                      <defs>
                        <linearGradient
                          id="brightnessGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#55d9f5"
                            stopOpacity={0.28}
                          />
                          <stop
                            offset="95%"
                            stopColor="#55d9f5"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#ffffff"
                        strokeOpacity={0.06}
                        vertical={false}
                      />

                      <XAxis
                        dataKey="time"
                        tick={{ fill: "#77869e", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickMargin={12}
                      />

                      <YAxis
                        tick={{ fill: "#77869e", fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        tickMargin={8}
                      />

                      <Tooltip
                        contentStyle={{
                          background: "#111d30",
                          border: "1px solid #293b54",
                          borderRadius: 10,
                          fontSize: 11,
                          color: "#e8efff",
                        }}
                        labelStyle={{ color: "#55d9f5" }}
                      />

                      <Area
                        type="monotone"
                        dataKey="brightness"
                        name="Example brightness"
                        stroke="#55d9f5"
                        strokeWidth={2.5}
                        fill="url(#brightnessGradient)"
                        activeDot={{
                          r: 5,
                          fill: "#55d9f5",
                          stroke: "#101a2b",
                          strokeWidth: 3,
                        }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-4 text-[10px] text-slate-600">
                  <span>Example interface preview</span>
                  <span>Actual measurements pending</span>
                </div>
              </article>

              <article className="rounded-2xl border border-white/[0.08] bg-[#101a2b]/90 p-5 md:p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">
                      Latest Observation
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Most recent captured sky image
                    </p>
                  </div>
                  <Camera size={19} className="text-cyan-300" />
                </div>

                <div className="observation-placeholder relative mt-5 flex h-[210px] flex-col items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/[0.12] bg-[#090f1c]">
                  <div className="absolute inset-0 opacity-30">
                    <div className="star-field" />
                  </div>

                  <div className="relative z-10 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.04]">
                    <Aperture size={28} className="text-slate-500" />
                  </div>

                  <p className="relative z-10 mt-4 text-sm font-medium text-slate-300">
                    No observations yet
                  </p>

                  <p className="relative z-10 mt-2 max-w-xs text-center text-xs leading-5 text-slate-600">
                    Captured astronomical images will appear here after the
                    station uploads its first observation.
                  </p>
                </div>

                <Link
                  href="/archive"
                  className="mt-4 flex items-center justify-between text-xs text-cyan-300 transition hover:text-cyan-200"
                >
                  View observation archive
                  <ChevronRight size={15} />
                </Link>
              </article>
            </section>

            <section>
              <SectionHeading
                title="Observation Statistics"
                description="Recorded activity and station resources"
                right={
                  <span className="text-[10px] tracking-wider text-slate-500">
                    NO DEVICE RECORDS YET
                  </span>
                }
              />

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  title="Images Captured"
                  value="0"
                  unit="images"
                  detail="No uploaded observations"
                  icon={Camera}
                  color="#61d9f4"
                  tag="ARCHIVE"
                />
                <MetricCard
                  title="Candidate Events"
                  value="0"
                  unit="events"
                  detail="No candidates recorded"
                  icon={Zap}
                  color="#c49aff"
                  tag="ANALYSIS"
                />
                <MetricCard
                  title="Storage Used"
                  value="--"
                  unit=""
                  detail="SD card status unavailable"
                  icon={HardDrive}
                  color="#76a9ff"
                  tag="STORAGE"
                />
                <MetricCard
                  title="Device Health"
                  value="Offline"
                  unit=""
                  detail="Awaiting ESP32-S3 connection"
                  icon={ShieldCheck}
                  color="#f4b878"
                  tag="SYSTEM"
                />
              </div>
            </section>

            <section className="grid gap-4 md:grid-cols-3">
              <div className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="rounded-xl bg-cyan-300/[0.08] p-3 text-cyan-300">
                  <Signal size={19} />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-300">
                    Device communication
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    No heartbeat received
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="rounded-xl bg-violet-300/[0.08] p-3 text-violet-300">
                  <Gauge size={19} />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-300">
                    Image processing
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Waiting for camera images
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                <div className="rounded-xl bg-blue-300/[0.08] p-3 text-blue-300">
                  <Database size={19} />
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-300">
                    Observation database
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    No observation records
                  </p>
                </div>
              </div>
            </section>

            <footer className="flex flex-col justify-between gap-3 border-t border-white/[0.07] pt-5 text-[10px] text-slate-600 sm:flex-row">
              <span>
                SKYTRACE · Automated Astronomical Observation Station
              </span>
              <span>
                Local browser clock · {formattedDate}
              </span>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
