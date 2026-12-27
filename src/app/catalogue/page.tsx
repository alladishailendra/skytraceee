import Link from "next/link";
import { ArrowUpRight, Database, Orbit } from "lucide-react";
import GaiaStarSearch from "@/components/explore/gaia-star-search";

export default function CataloguePage() {
  return (
    <main className="st-catalogue-page">
      <header className="st-catalogue-hero">
        <span className="st-catalogue-eyebrow">SKYTRACE / SCIENTIFIC DATA / SOURCE CATALOGUES</span>
        <p className="st-catalogue-hero__overline">MEASURED POSITIONS. TRACEABLE SOURCES.</p>
        <h1>Read the sky<br /><em>as data.</em></h1>
        <p className="st-catalogue-hero__description">
          Astronomical catalogues turn the night sky into structured evidence.
          Search stellar measurements, inspect individual source records and
          keep the provider and query context attached to the result.
        </p>
        <div className="st-catalogue-hero__actions">
          <a href="#gaia-catalogue">Search Gaia DR3 <ArrowUpRight size={15} /></a>
          <Link href="/explore">Explore NASA imagery <Orbit size={15} /></Link>
        </div>
        <div className="st-catalogue-hero__footer">
          <span>ACTIVE PROVIDER / ESA GAIA DATA RELEASE 3</span>
          <span>ADDITIONAL CATALOGUES / NOT YET CONNECTED</span>
        </div>
      </header>

      <section className="st-catalogue-source-note">
        <div>
          <Database size={18} />
          <span>01 / VERIFIED DATA SOURCE</span>
          <strong>Gaia Data Release 3</strong>
        </div>
        <p>
          Gaia DR3 supplies astrometric and photometric source measurements.
          SKYTRACE queries the ESA archive when you submit a search; the page
          does not represent a live telescope feed.
        </p>
      </section>

      <GaiaStarSearch />

      <footer className="st-catalogue-footer">
        <span>GAIA DR3 · ESA / ASTRONOMY DATA CENTRE</span>
        <a href="https://gea.esac.esa.int/archive/" target="_blank" rel="noreferrer">
          Open ESA Gaia Archive <ArrowUpRight size={12} />
        </a>
      </footer>
    </main>
  );
}
