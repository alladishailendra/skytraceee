import Link from "next/link";
import {
  Aperture,
  ArrowRight,
  ArrowUpRight,
  Telescope,
  Orbit,
  Image as ImageIcon,
  Database,
  FlaskConical,
  Radio,
  Sparkles,
  Satellite,
  ChevronRight,
} from "lucide-react";

const features = [
  {
    icon: Orbit,
    number: "01",
    title: "Explore the Universe",
    description:
      "Discover stars, galaxies, nebulae and other celestial objects through astronomical catalogues and scientific observations.",
    href: "/explore",
    label: "Start exploring",
  },
  {
    icon: ImageIcon,
    number: "02",
    title: "Image Intelligence",
    description:
      "Bring your astronomical images into a dedicated workspace for metadata inspection, image analysis and scientific investigation.",
    href: "/image-analysis",
    label: "Explore image tools",
  },
  {
    icon: Telescope,
    number: "03",
    title: "Connected Observatories",
    description:
      "Build an observation workflow around telescope devices, environmental sensors and astronomical imaging equipment.",
    href: "/research/observatory",
    label: "Discover observatories",
  },
  {
    icon: Database,
    number: "04",
    title: "Scientific Data",
    description:
      "Work with astronomical catalogues, scientific datasets and traceable observation records.",
    href: "/research/datasets",
    label: "View research tools",
  },
];

const capabilities = [
  { icon: Sparkles, title: "Explore Mode", description: "Understand the universe through guided discovery and accessible scientific explanations." },
  { icon: FlaskConical, title: "Research Mode", description: "Access advanced measurements, scientific workflows and analytical tools." },
  { icon: Radio, title: "Observation Network", description: "Connect observation equipment and build a record of astronomical activity." },
];

export default function HomePage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#080b10] text-white">
      {/* Navigation */}
      <header className="relative z-20 border-b border-white/[0.08] bg-[#080b10]/85 backdrop-blur-xl">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-[var(--border)] bg-[#111923] text-[var(--amber)]">
              <Aperture size={23} />
            </div>
            <div>
              <div className="text-lg font-bold tracking-[0.2em]">SKYTRACE</div>
              <div className="text-[9px] tracking-[0.2em] text-slate-500">ASTRONOMICAL INTELLIGENCE</div>
            </div>
          </Link>

          <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
            <a href="#platform" className="transition hover:text-[var(--amber)]">Platform</a>
            <a href="#capabilities" className="transition hover:text-[var(--amber)]">Capabilities</a>
            <a href="#about" className="transition hover:text-[var(--amber)]">About</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link href="/auth?next=%2Fdashboard" className="hidden rounded-sm px-4 py-2.5 text-sm text-slate-300 transition hover:text-white sm:block">
              Sign in
            </Link>
            <Link href="/auth?mode=signup&next=%2Fdashboard" className="flex items-center gap-2 rounded-sm border border-[var(--border-strong)] bg-white/[0.04] px-4 py-2.5 text-sm font-semibold text-[var(--amber)] transition hover:bg-[#c9a477]/20">
              Get started <ArrowUpRight size={15} />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate flex min-h-[690px] items-center overflow-hidden border-b border-white/[0.06]">
        <div className="absolute inset-0 -z-20 bg-[radial-gradient(ellipse_at_72%_42%,rgba(39,102,171,0.22),transparent_42%),radial-gradient(ellipse_at_20%_80%,rgba(91,58,156,0.15),transparent_38%),linear-gradient(135deg,#070b19,#080e20_55%,#090a18)]" />
        <div className="absolute inset-0 -z-10 opacity-30 [background-image:radial-gradient(1px_1px_at_15%_25%,white_99%,transparent),radial-gradient(1px_1px_at_45%_15%,white_99%,transparent),radial-gradient(2px_2px_at_78%_30%,#9bdfff_99%,transparent),radial-gradient(1px_1px_at_88%_75%,white_99%,transparent),radial-gradient(1px_1px_at_30%_70%,white_99%,transparent),radial-gradient(1px_1px_at_65%_85%,white_99%,transparent)] [background-size:280px_240px]" />

        <div className="pointer-events-none absolute right-[-170px] top-[80px] -z-10 h-[580px] w-[580px] rounded-full border border-cyan-200/[0.08] sm:right-[-70px]">
          <div className="absolute inset-[12%] rounded-full border border-blue-300/[0.10]" />
          <div className="absolute inset-[25%] rounded-full border border-purple-300/[0.10]" />
          <div className="absolute left-[18%] top-[19%] h-2 w-2 rounded-full bg-cyan-200 shadow-[0_0_22px_5px_rgba(103,220,255,0.6)]" />
          <div className="absolute bottom-[20%] right-[15%] h-1.5 w-1.5 rounded-full bg-purple-200 shadow-[0_0_18px_5px_rgba(180,130,255,0.6)]" />
        </div>

        <div className="mx-auto grid w-full max-w-7xl items-center gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[1.1fr_0.9fr] lg:py-32">
          <div>
            <div className="mb-8 inline-flex items-center gap-2 rounded-full border border-cyan-300/20 bg-[#c9a477]/[0.06] px-4 py-2 text-[10px] font-semibold tracking-[0.19em] text-[var(--amber)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#c9a477] shadow-[0_0_10px_#67e8f9]" />
              A NEW PERSPECTIVE ON THE UNIVERSE
            </div>

            <h1 className="max-w-3xl editorial-heading font-semibold">
              Explore beyond
              <span className="block bg-gradient-to-r from-[#e8edf2] via-[#a8c5d3] to-[#c9a477] bg-clip-text text-transparent">
                what you can see.
              </span>
            </h1>

            <p className="mt-8 max-w-xl text-base leading-8 text-slate-400 sm:text-lg">
              Discover astronomical objects, investigate sky images and connect
              scientific observations through one unified astronomy platform.
            </p>

            <div className="mt-10 flex flex-wrap gap-4">
              <Link href="/auth?mode=signup&next=%2Fdashboard" className="group flex items-center gap-3 rounded-sm bg-gradient-to-r from-[#c9a477] to-[#9c805f] px-6 py-4 text-sm font-semibold text-white shadow-[0_10px_40px_rgba(37,126,207,0.22)] transition hover:-translate-y-1 hover:shadow-[0_14px_45px_rgba(37,126,207,0.35)]">
                Start your journey
                <ArrowRight size={17} className="transition group-hover:translate-x-1" />
              </Link>
              <a href="#platform" className="flex items-center gap-2 rounded-sm border border-white/15 px-6 py-4 text-sm text-slate-300 transition hover:border-cyan-200/40 hover:bg-white/[0.04]">
                Discover SKYTRACE <ChevronRight size={16} />
              </a>
            </div>

            <div className="mt-14 flex flex-wrap gap-x-8 gap-y-4 border-t border-white/[0.09] pt-7 text-xs text-slate-500">
              <span className="flex items-center gap-2"><Orbit size={15} className="text-[var(--amber)]" /> Astronomical discovery</span>
              <span className="flex items-center gap-2"><Telescope size={15} className="text-blue-300" /> Observation workflows</span>
              <span className="flex items-center gap-2"><FlaskConical size={15} className="text-purple-300" /> Scientific research</span>
            </div>
          </div>

          {/* Orbital visual */}
          <div className="relative mx-auto flex aspect-square w-full max-w-[490px] items-center justify-center">
            <div className="absolute inset-[4%] rounded-full border border-cyan-200/[0.10] [transform:rotate(-24deg)_scaleY(0.43)]" />
            <div className="absolute inset-[13%] rounded-full border border-blue-200/[0.13] [transform:rotate(35deg)_scaleY(0.58)]" />
            <div className="absolute inset-[20%] rounded-full border border-purple-200/[0.13] [transform:rotate(-55deg)_scaleY(0.75)]" />
            <div className="absolute h-[65%] w-[65%] rounded-full bg-blue-500/10 blur-[65px]" />
            <div className="relative flex h-[47%] w-[47%] items-center justify-center rounded-full border border-cyan-100/20 bg-gradient-to-br from-[#183d64] via-[#111d3b] to-[#100f27] shadow-[0_0_100px_rgba(61,151,226,0.22)]">
              <div className="absolute inset-[10%] rounded-full border border-white/[0.08]" />
              <Aperture size={92} strokeWidth={0.8} className="text-cyan-100/80 drop-shadow-[0_0_20px_rgba(103,232,249,0.45)]" />
            </div>
            <div className="absolute right-[14%] top-[21%] rounded-sm border border-white/10 bg-[#101b30]/90 p-3 shadow-xl backdrop-blur-lg">
              <Satellite size={20} className="text-[var(--amber)]" />
            </div>
            <div className="absolute bottom-[19%] left-[12%] rounded-sm border border-white/10 bg-[#101b30]/90 p-3 shadow-xl backdrop-blur-lg">
              <Telescope size={20} className="text-purple-200" />
            </div>
            <div className="absolute bottom-[9%] right-[20%] text-[9px] tracking-[0.24em] text-slate-500">OBSERVE · ANALYSE · DISCOVER</div>
          </div>
        </div>
      </section>

      {/* Platform introduction */}
      <section id="platform" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.25em] text-[var(--amber)]">THE SKYTRACE PLATFORM</p>
          <h2 className="mt-5 text-3xl font-semibold leading-tight sm:text-5xl">
            One universe.
            <span className="block text-slate-500">Multiple ways to discover it.</span>
          </h2>
          <p className="mt-6 leading-8 text-slate-400">
            From your first look at the night sky to advanced astronomical
            investigation, SKYTRACE brings discovery and scientific work into
            one connected environment.
          </p>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-2">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.number} className="group relative overflow-hidden border border-[var(--border)] bg-[var(--surface-glass)] p-7 transition duration-300 hover:-translate-y-1 hover:border-cyan-200/25 sm:p-9">
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-sm border border-cyan-200/15 bg-cyan-200/[0.07] text-[var(--amber)]">
                    <Icon size={23} />
                  </div>
                  <span className="text-xs tracking-[0.2em] text-slate-600">{feature.number}</span>
                </div>
                <h3 className="mt-8 text-xl font-semibold">{feature.title}</h3>
                <p className="mt-4 max-w-md text-sm leading-7 text-slate-400">{feature.description}</p>
                <Link href={feature.href} className="mt-7 inline-flex items-center gap-2 text-sm font-medium text-[var(--amber)] transition group-hover:gap-3">
                  {feature.label} <ArrowRight size={15} />
                </Link>
              </article>
            );
          })}
        </div>
      </section>

      {/* Two modes */}
      <section id="capabilities" className="border-y border-white/[0.07] bg-[#0a1020]">
        <div className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-28">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-[0.25em] text-purple-300">DESIGNED FOR EVERY EXPLORER</p>
            <h2 className="mt-5 text-3xl font-semibold sm:text-5xl">Learn simply. Investigate deeply.</h2>
            <p className="mt-6 leading-8 text-slate-400">
              SKYTRACE brings accessible astronomy and advanced scientific
              workflows together, without separating the underlying discovery.
            </p>
          </div>

          <div className="mt-14 grid gap-5 md:grid-cols-3">
            {capabilities.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="border border-[var(--border)] bg-[var(--surface-glass)] p-7">
                  <Icon size={25} className="text-[var(--amber)]" />
                  <h3 className="mt-6 text-lg font-semibold">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-slate-400">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About / CTA */}
      <section id="about" className="mx-auto max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
        <div className="relative overflow-hidden border border-[var(--border)] bg-[linear-gradient(120deg,#151e29,#0c121a_58%,#171b22)] px-7 py-16 text-center sm:px-14">
          <div className="absolute left-1/2 top-0 h-48 w-96 -translate-x-1/2 rounded-full bg-[#c9a477]/10 blur-[80px]" />
          <div className="relative">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-200/20 bg-cyan-200/10 text-[var(--amber)]">
              <Aperture size={28} />
            </div>
            <p className="mt-8 text-xs font-semibold tracking-[0.24em] text-[var(--amber)]">YOUR JOURNEY STARTS HERE</p>
            <h2 className="mx-auto mt-5 max-w-2xl text-3xl font-semibold leading-tight sm:text-5xl">
              The universe is waiting to be explored.
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-sm leading-7 text-slate-300/70">
              Create your SKYTRACE account and enter a connected environment
              for astronomical exploration and research.
            </p>
            <Link href="/auth?mode=signup&next=%2Fdashboard" className="mt-9 inline-flex items-center gap-3 rounded-sm bg-[#c9a477] px-7 py-4 text-sm font-bold text-[#071322] transition hover:bg-[#d8b98f]">
              Create your account <ArrowUpRight size={17} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-white/[0.08]">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 px-5 py-8 text-xs text-slate-500 sm:px-8 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <Aperture size={20} className="text-[var(--amber)]" />
            <span className="font-semibold tracking-[0.2em] text-slate-300">SKYTRACE</span>
            <span>· Astronomical Observation & Intelligence</span>
          </div>
          <div className="flex gap-6">
            <Link href="/auth" className="transition hover:text-[var(--amber)]">Sign in</Link>
            <Link href="/auth?mode=signup" className="transition hover:text-[var(--amber)]">Create account</Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
