import Link from "next/link";
import { ArrowRight, Database, Orbit, Telescope } from "lucide-react";
import GaiaStarSearch from "@/components/explore/gaia-star-search";

export default function CataloguePage() {
  return (
    <main className="mx-auto max-w-[1500px] space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="text-[9px] tracking-[0.2em] text-slate-500">
          SKYTRACE / SCIENTIFIC DATABASE / CATALOGUE
        </div>
        <span className="flex items-center gap-2 rounded-full border border-emerald-300/15 bg-emerald-300/[0.05] px-3 py-2 text-[9px] text-emerald-200">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />
          LIVE ARCHIVE QUERY AVAILABLE
        </span>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#080e1c] p-6 sm:p-10">
        <div className="pointer-events-none absolute -right-20 -top-32 h-80 w-80 rounded-full bg-cyan-400/[0.08] blur-3xl" />
        <div className="relative max-w-3xl">
          <div className="flex items-center gap-2 text-[9px] tracking-[0.22em] text-cyan-200/80">
            <Database size={14} />
            ASTRONOMICAL DATA DISCOVERY
          </div>

          <h1 className="mt-5 text-4xl font-light tracking-tight text-white sm:text-6xl">
            Object Catalogue
          </h1>

          <p className="mt-5 max-w-2xl text-sm leading-7 text-slate-400">
            Search astronomical records, explore stellar measurements and
            inspect the scientific data behind individual objects. SKYTRACE
            connects catalogue records with understandable explanations and
            research-level measurements.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#gaia-search"
              className="inline-flex items-center gap-2 rounded-lg border border-cyan-200/20 bg-cyan-200/[0.12] px-4 py-3 text-xs text-cyan-100 transition hover:bg-cyan-200/[0.2]"
            >
              Search Gaia DR3 <ArrowRight size={14} />
            </a>
            <Link
              href="/explore"
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-4 py-3 text-xs text-slate-300 transition hover:bg-white/[0.08]"
            >
              Explore the sky <Orbit size={14} />
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-white/[0.08] bg-[#0a1120] p-5">
          <Database size={18} className="text-cyan-200" />
          <h2 className="mt-4 text-sm text-white">Gaia DR3</h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Stellar astrometry and photometry from the European Space Agency.
          </p>
          <p className="mt-4 text-[9px] tracking-wider text-emerald-200">
            AVAILABLE
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0a1120] p-5">
          <Telescope size={18} className="text-violet-200" />
          <h2 className="mt-4 text-sm text-white">More catalogues</h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Additional astronomical data sources will be integrated after
            their access, licensing and data quality are verified.
          </p>
          <p className="mt-4 text-[9px] tracking-wider text-slate-500">
            NOT YET CONNECTED
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0a1120] p-5">
          <Orbit size={18} className="text-amber-200" />
          <h2 className="mt-4 text-sm text-white">Object profiles</h2>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Open individual records to understand their measurements,
            coordinates and scientific context.
          </p>
          <p className="mt-4 text-[9px] tracking-wider text-cyan-200">
            GAIA STAR RECORDS
          </p>
        </div>
      </section>

      <section id="gaia-search" className="scroll-mt-24">
        <GaiaStarSearch />
      </section>

      <footer className="border-t border-white/[0.07] pt-5 text-[9px] leading-5 text-slate-600">
        SKYTRACE catalogue · External scientific archive records are retrieved
        when queried. Catalogue measurements are not live telescope telemetry.
        Source attribution and retrieval timestamps are retained.
      </footer>
    </main>
  );
}
