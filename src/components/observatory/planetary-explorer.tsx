"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Atom,
  Compass,
  ExternalLink,
  Globe2,
  Info,
  Map,
  Maximize2,
  Orbit,
  Search,
  Satellite,
  Telescope,
} from "lucide-react";

type Planet = {
  id: string;
  name: string;
  category: string;
  diameterKm: string;
  mass: string;
  gravity: string;
  rotation: string;
  orbitalPeriod: string;
  meanTemperature: string;
  moons: string;
  distanceFromSun: string;
  atmosphere: string;
  terrain: string;
  description: string;
  eyesId: string;
  surfaceUrl: string | null;
  surfaceLabel: string | null;
  surfaceNote: string;
  dataNote: string;
};

const PLANETS: Planet[] = [
  {
    id: "earth",
    name: "Earth",
    category: "TERRESTRIAL PLANET",
    diameterKm: "12,756 km",
    mass: "5.97 × 10²⁴ kg",
    gravity: "9.8 m/s²",
    rotation: "23.9 hours",
    orbitalPeriod: "365.2 days",
    meanTemperature: "15 °C",
    moons: "1",
    distanceFromSun: "149.6 million km",
    atmosphere: "Nitrogen 78%; oxygen 21%; trace gases. Mean surface pressure about 1 bar.",
    terrain: "Rocky surface with oceans, continents, ice sheets and active weather.",
    description: "The only world currently known to host life. Earth is an ocean-rich rocky planet with an active atmosphere, magnetic field and continuously changing surface.",
    eyesId: "earth",
    surfaceUrl: "https://worldview.earthdata.nasa.gov/",
    surfaceLabel: "NASA WORLDVIEW · EARTH SATELLITE ATLAS",
    surfaceNote: "NASA satellite imagery layers with time controls and global coverage. Many layers update daily or near-real-time; this is not street-level mapping or continuous live video.",
    dataNote: "Planetary facts: NASA/NSSDC Planetary Fact Sheet. Surface layers: NASA Earth Observing System Data and Information System (EOSDIS) Worldview / GIBS.",
  },
  {
    id: "moon",
    name: "Moon",
    category: "NATURAL SATELLITE",
    diameterKm: "3,475 km",
    mass: "0.073 × 10²⁴ kg",
    gravity: "1.6 m/s²",
    rotation: "655.7 hours",
    orbitalPeriod: "27.3 days",
    meanTemperature: "−20 °C*",
    moons: "0",
    distanceFromSun: "≈149.6 million km",
    atmosphere: "Extremely tenuous exosphere; no breathable atmosphere.",
    terrain: "Heavily cratered highlands, basaltic maria, rilles, mountains and permanently shadowed polar regions.",
    description: "Earth's tidally locked natural satellite. Modern lunar missions have mapped its surface in detail, including elevation, illumination and mineral layers.",
    eyesId: "moon",
    surfaceUrl: "https://trek.nasa.gov/moon/",
    surfaceLabel: "NASA MOON TREK · LUNAR SURFACE ATLAS",
    surfaceNote: "NASA Moon Trek offers 2D and 3D globe views, lunar imagery layers, feature names, elevation profiles and measurement tools.",
    dataNote: "Physical parameters: NASA/NSSDC. Surface data: NASA Moon Trek and lunar mission products. *Mean temperature is a global reference value; local surface temperatures vary enormously.",
  },
  {
    id: "mercury",
    name: "Mercury",
    category: "TERRESTRIAL PLANET",
    diameterKm: "4,879 km",
    mass: "0.330 × 10²⁴ kg",
    gravity: "3.7 m/s²",
    rotation: "1,407.6 hours",
    orbitalPeriod: "88.0 days",
    meanTemperature: "167 °C",
    moons: "0",
    distanceFromSun: "57.9 million km",
    atmosphere: "A very thin surface-bounded exosphere, not a substantial atmosphere.",
    terrain: "Ancient impact craters, enormous scarps, volcanic plains and polar deposits.",
    description: "The smallest planet and the closest to the Sun. Its ancient cratered crust preserves a long record of impacts and planetary cooling.",
    eyesId: "mercury",
    surfaceUrl: "https://trek.nasa.gov/mercury/",
    surfaceLabel: "NASA MERCURY TREK · SURFACE ATLAS",
    surfaceNote: "NASA Mercury Trek provides a 3D globe and spacecraft-derived surface products. Coverage and resolution vary by region and instrument.",
    dataNote: "Physical parameters: NASA/NSSDC Planetary Fact Sheet. Surface data: NASA Mercury Trek, MESSENGER mission products.",
  },
  {
    id: "venus",
    name: "Venus",
    category: "TERRESTRIAL PLANET",
    diameterKm: "12,104 km",
    mass: "4.87 × 10²⁴ kg",
    gravity: "8.9 m/s²",
    rotation: "−5,832.5 hours · retrograde",
    orbitalPeriod: "224.7 days",
    meanTemperature: "464 °C",
    moons: "0",
    distanceFromSun: "108.2 million km",
    atmosphere: "Dense carbon-dioxide atmosphere; surface pressure roughly 92 bar, with sulfuric-acid clouds.",
    terrain: "Volcanic plains, tesserae, highland plateaus and impact craters. Surface mapping is largely radar-derived because clouds block visible views.",
    description: "A rocky planet with a crushing, hot atmosphere and a slow retrograde rotation. Radar missions reveal a surface hidden beneath dense clouds.",
    eyesId: "venus",
    surfaceUrl: "https://trek.nasa.gov/venus/",
    surfaceLabel: "NASA VENUS TREK · RADAR SURFACE ATLAS",
    surfaceNote: "NASA Venus Trek visualizes radar-derived surface products, including Magellan data. The map is not a normal optical photograph.",
    dataNote: "Physical parameters: NASA/NSSDC Planetary Fact Sheet. Surface data: NASA Venus Trek and Magellan radar observations.",
  },
  {
    id: "mars",
    name: "Mars",
    category: "TERRESTRIAL PLANET",
    diameterKm: "6,792 km",
    mass: "0.642 × 10²⁴ kg",
    gravity: "3.7 m/s²",
    rotation: "24.6 hours",
    orbitalPeriod: "687.0 days",
    meanTemperature: "−65 °C",
    moons: "2",
    distanceFromSun: "228.0 million km",
    atmosphere: "Thin carbon-dioxide atmosphere; average surface pressure about 0.006 bar.",
    terrain: "Volcanoes, impact basins, ancient river channels, dunes, polar caps and layered sedimentary deposits.",
    description: "A cold desert world with a varied geological record. Orbital cameras and laser altimeters have mapped volcanoes, canyons, dunes and rover landing regions.",
    eyesId: "mars",
    surfaceUrl: "https://trek.nasa.gov/mars/",
    surfaceLabel: "NASA MARS TREK · GLOBAL & HI-RES ATLAS",
    surfaceNote: "NASA Mars Trek includes a 3D globe, global mosaics, CTX and HiRISE layers where coverage is available, named features and elevation analysis.",
    dataNote: "Physical parameters: NASA/NSSDC Planetary Fact Sheet. Surface data: NASA Mars Trek, MOLA, CTX, HiRISE and other mission products.",
  },
  {
    id: "jupiter",
    name: "Jupiter",
    category: "GAS GIANT",
    diameterKm: "142,984 km",
    mass: "1,898 × 10²⁴ kg",
    gravity: "23.1 m/s²",
    rotation: "9.9 hours",
    orbitalPeriod: "4,331 days",
    meanTemperature: "−110 °C",
    moons: "95",
    distanceFromSun: "778.5 million km",
    atmosphere: "Mostly hydrogen and helium, with ammonia, water and other trace compounds; no solid surface.",
    terrain: "Cloud belts, zones, storms and the Great Red Spot. A 'surface' map means atmospheric cloud-top features, not solid ground.",
    description: "The largest planet, a rapidly rotating gas giant with powerful storms, a faint ring system and a large family of moons.",
    eyesId: "jupiter",
    surfaceUrl: null,
    surfaceLabel: null,
    surfaceNote: "Jupiter has no solid surface to map like Earth. Use the 3D NASA Eyes view for its cloud tops, moons and spacecraft geometry.",
    dataNote: "Physical parameters and known moon count: NASA/NSSDC Planetary Fact Sheet. Cloud appearance is based on spacecraft and telescope observations.",
  },
  {
    id: "saturn",
    name: "Saturn",
    category: "GAS GIANT",
    diameterKm: "120,536 km",
    mass: "568 × 10²⁴ kg",
    gravity: "9.0 m/s²",
    rotation: "10.7 hours",
    orbitalPeriod: "10,747 days",
    meanTemperature: "−140 °C",
    moons: "274",
    distanceFromSun: "1,432 million km",
    atmosphere: "Mostly hydrogen and helium, with methane, ammonia and trace gases; no solid surface.",
    terrain: "Layered cloud bands, polar hexagon, storms and an extensive ring system made mostly of ice and rock fragments.",
    description: "A gas giant known for its extensive rings. Cassini transformed our knowledge of its atmosphere, rings and moons.",
    eyesId: "saturn",
    surfaceUrl: null,
    surfaceLabel: null,
    surfaceNote: "Saturn has no solid surface. Its observable 'surface' is a changing atmosphere and cloud deck; use NASA Eyes for the 3D planet, rings and moons.",
    dataNote: "Physical parameters and known moon count: NASA/NSSDC Planetary Fact Sheet. Atmospheric maps are remote-sensing products, not ground imagery.",
  },
  {
    id: "uranus",
    name: "Uranus",
    category: "ICE GIANT",
    diameterKm: "51,118 km",
    mass: "86.8 × 10²⁴ kg",
    gravity: "8.7 m/s²",
    rotation: "−17.2 hours · retrograde",
    orbitalPeriod: "30,589 days",
    meanTemperature: "−195 °C",
    moons: "28",
    distanceFromSun: "2,867 million km",
    atmosphere: "Hydrogen and helium with methane; no solid surface. The interior contains hot, dense icy materials.",
    terrain: "Pale cyan cloud layers, atmospheric haze, storms and narrow rings.",
    description: "An ice giant that rotates on its side. Voyager 2 remains the only spacecraft to have visited the Uranian system up close.",
    eyesId: "uranus",
    surfaceUrl: null,
    surfaceLabel: null,
    surfaceNote: "Uranus has no solid surface. Available visuals show the atmosphere and rings; the 3D NASA Eyes view provides the best interactive context.",
    dataNote: "Physical parameters and known moon count: NASA/NSSDC Planetary Fact Sheet.",
  },
  {
    id: "neptune",
    name: "Neptune",
    category: "ICE GIANT",
    diameterKm: "49,528 km",
    mass: "102 × 10²⁴ kg",
    gravity: "11.0 m/s²",
    rotation: "16.1 hours",
    orbitalPeriod: "59,800 days",
    meanTemperature: "−200 °C",
    moons: "16",
    distanceFromSun: "4,515 million km",
    atmosphere: "Hydrogen, helium and methane; no solid surface. Very strong winds and dynamic storms.",
    terrain: "Dark atmospheric bands, clouds and storms; its faint ring system is not a ground-surface feature.",
    description: "The most distant major planet from the Sun. Neptune is an ice giant with a dynamic atmosphere, strong winds and a large moon, Triton.",
    eyesId: "neptune",
    surfaceUrl: null,
    surfaceLabel: null,
    surfaceNote: "Neptune has no solid surface to map. NASA Eyes provides an interactive 3D body view; available close-up imagery is limited to spacecraft encounters and telescope observations.",
    dataNote: "Physical parameters and known moon count: NASA/NSSDC Planetary Fact Sheet.",
  },
  {
    id: "pluto",
    name: "Pluto",
    category: "DWARF PLANET",
    diameterKm: "2,376 km",
    mass: "0.0130 × 10²⁴ kg",
    gravity: "0.6 m/s²",
    rotation: "−153.3 hours · retrograde",
    orbitalPeriod: "90,560 days",
    meanTemperature: "−225 °C",
    moons: "5",
    distanceFromSun: "5,906.4 million km",
    atmosphere: "Thin, seasonal nitrogen atmosphere with methane and carbon monoxide.",
    terrain: "Water-ice mountains, nitrogen-ice plains, craters and complex seasonal frost deposits.",
    description: "A dwarf planet in the Kuiper Belt. New Horizons revealed a surprisingly diverse world with mountains, glaciers and a thin atmosphere.",
    eyesId: "pluto",
    surfaceUrl: null,
    surfaceLabel: null,
    surfaceNote: "Pluto has spacecraft-derived global imagery from New Horizons but no integrated NASA Trek surface portal here. Use NASA Eyes for 3D context and the New Horizons archive for close-up imagery.",
    dataNote: "Physical parameters: NASA/NSSDC Planetary Fact Sheet. Surface imagery: NASA New Horizons mission.",
  },
];

type ViewMode = "three-d" | "atlas";

function buildEyesUrl(planet: Planet) {
  return "https://eyes.nasa.gov/apps/solar-system/#/" + planet.eyesId + "?embed=true&rate=1";
}

export function PlanetaryExplorer() {
  const [selectedId, setSelectedId] = useState("earth");
  const [search, setSearch] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("three-d");
  const frameRef = useRef<HTMLIFrameElement>(null);
  const selectedPlanet = PLANETS.find((planet) => planet.id === selectedId) || PLANETS[2];

  const filteredPlanets = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return PLANETS;
    return PLANETS.filter((planet) =>
      (planet.name + " " + planet.category + " " + planet.description).toLowerCase().includes(query)
    );
  }, [search]);

  const frameUrl = viewMode === "three-d"
    ? buildEyesUrl(selectedPlanet)
    : selectedPlanet.surfaceUrl || buildEyesUrl(selectedPlanet);

  function choosePlanet(id: string) {
    setSelectedId(id);
    setViewMode("three-d");
  }

  async function openFullscreen() {
    try {
      await frameRef.current?.requestFullscreen();
    } catch {
      window.open(frameUrl, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <section className="st-planetary-explorer" aria-labelledby="st-planetary-explorer-title">
      <div className="st-planetary-explorer__heading">
        <div>
          <span className="st-observatory-eyebrow">01 / PLANETARY OBSERVATORY</span>
          <h2 id="st-planetary-explorer-title">Explore worlds, <em>not just the stars.</em></h2>
          <p>
            Search a planet, open its interactive 3D view, zoom into mission-mapped surfaces,
            and inspect measured physical properties. Imagery and models are sourced from NASA
            missions and scientific datasets—not generated artwork.
          </p>
        </div>
        <span className="st-planetary-explorer__source-badge"><Orbit size={15} /> NASA 3D & SURFACE DATA</span>
      </div>

      <div className="st-planetary-explorer__shell">
        <aside className="st-planetary-explorer__sidebar">
          <form className="st-planetary-explorer__search" onSubmit={(event) => event.preventDefault()}>
            <Search size={15} />
            <input
              value={search}
              onChange={(event) => {
                const value = event.target.value;
                setSearch(value);
                const exact = PLANETS.find((planet) =>
                  planet.name.toLowerCase() === value.trim().toLowerCase() ||
                  planet.id === value.trim().toLowerCase()
                );
                if (exact) choosePlanet(exact.id);
              }}
              placeholder="Search Earth, Mars, Moon…"
              aria-label="Search planets and dwarf planets"
            />
          </form>
          <div className="st-planetary-explorer__body-list" aria-label="Select a planetary body">
            {filteredPlanets.map((planet) => (
              <button
                type="button"
                key={planet.id}
                className={planet.id === selectedId ? "is-active" : ""}
                onClick={() => choosePlanet(planet.id)}
                aria-pressed={planet.id === selectedId}
              >
                <span className={"st-planetary-explorer__body-mark is-" + planet.id} />
                <span><strong>{planet.name}</strong><small>{planet.category}</small></span>
                <ArrowUpRight size={13} />
              </button>
            ))}
            {filteredPlanets.length === 0 && <p className="st-planetary-explorer__no-match">No matching planetary body.</p>}
          </div>
          <div className="st-planetary-explorer__sidebar-note">
            <Info size={14} />
            <p>Search a body name to switch the viewer. For named craters, valleys and landing sites, use the selected NASA surface atlas search.</p>
          </div>
        </aside>

        <div className="st-planetary-explorer__workspace">
          <div className="st-planetary-explorer__topline">
            <div>
              <span>SELECTED WORLD</span>
              <strong>{selectedPlanet.name}</strong>
              <small>{selectedPlanet.category}</small>
            </div>
            <div className="st-planetary-explorer__viewer-actions">
              <button type="button" className={viewMode === "three-d" ? "is-active" : ""} onClick={() => setViewMode("three-d")}>
                <Orbit size={13} /> 3D GLOBE
              </button>
              <button type="button" className={viewMode === "atlas" ? "is-active" : ""} onClick={() => setViewMode("atlas")} disabled={!selectedPlanet.surfaceUrl}>
                <Map size={13} /> SURFACE ATLAS
              </button>
              <button type="button" onClick={() => void openFullscreen()} aria-label="Open planetary viewer fullscreen">
                <Maximize2 size={14} />
              </button>
            </div>
          </div>

          <div className="st-planetary-explorer__viewport">
            <iframe
              key={selectedPlanet.id + ":" + viewMode}
              ref={frameRef}
              src={frameUrl}
              title={viewMode === "three-d" ? "NASA Eyes interactive 3D view of " + selectedPlanet.name : selectedPlanet.name + " surface atlas"}
              allow="accelerometer; autoplay; fullscreen; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          </div>

          <div className="st-planetary-explorer__viewer-foot">
            <span>
              {viewMode === "three-d"
                ? "NASA EYES · INTERACTIVE 3D SOLAR SYSTEM VIEW · CURRENT SIMULATION"
                : selectedPlanet.surfaceLabel || "NASA PLANETARY SURFACE DATA"}
            </span>
            <a href={frameUrl} target="_blank" rel="noreferrer">OPEN FULL VIEW <ExternalLink size={12} /></a>
          </div>

          <div className="st-planetary-explorer__body-intro">
            <div>
              <span className="st-observatory-eyebrow">WORLD PROFILE</span>
              <h3>{selectedPlanet.name}</h3>
              <p>{selectedPlanet.description}</p>
            </div>
            <span className="st-planetary-explorer__profile-type"><Globe2 size={13} /> {selectedPlanet.category}</span>
          </div>

          <div className="st-planetary-explorer__facts">
            <div><span>MEAN DIAMETER</span><strong>{selectedPlanet.diameterKm}</strong></div>
            <div><span>MASS</span><strong>{selectedPlanet.mass}</strong></div>
            <div><span>GRAVITY</span><strong>{selectedPlanet.gravity}</strong></div>
            <div><span>ROTATION PERIOD</span><strong>{selectedPlanet.rotation}</strong></div>
            <div><span>ORBITAL PERIOD</span><strong>{selectedPlanet.orbitalPeriod}</strong></div>
            <div><span>MEAN TEMPERATURE</span><strong>{selectedPlanet.meanTemperature}</strong></div>
            <div><span>KNOWN MOONS</span><strong>{selectedPlanet.moons}</strong></div>
            <div><span>MEAN DISTANCE FROM SUN</span><strong>{selectedPlanet.distanceFromSun}</strong></div>
          </div>

          <div className="st-planetary-explorer__environment">
            <article>
              <span><Atom size={13} /> ATMOSPHERE</span>
              <p>{selectedPlanet.atmosphere}</p>
            </article>
            <article>
              <span><Compass size={13} /> SURFACE / CLOUD FEATURES</span>
              <p>{selectedPlanet.terrain}</p>
            </article>
          </div>

          <div className="st-planetary-explorer__atlas-note">
            <Satellite size={16} />
            <div>
              <strong>{viewMode === "atlas" ? "SURFACE DATA & COVERAGE" : "WHAT CAN BE MAPPED?"}</strong>
              <p>{viewMode === "atlas" ? selectedPlanet.surfaceNote : selectedPlanet.surfaceUrl ? "A detailed surface atlas is available for this body. Switch to Surface Atlas for mission-derived mapping and place names." : selectedPlanet.surfaceNote}</p>
              {selectedPlanet.surfaceUrl && (
                <a href={selectedPlanet.surfaceUrl} target="_blank" rel="noreferrer">
                  OPEN OFFICIAL SURFACE PORTAL <ArrowUpRight size={12} />
                </a>
              )}
            </div>
          </div>
          <div className="st-planetary-explorer__provenance">
            <span>{selectedPlanet.dataNote}</span>
            <a href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/" target="_blank" rel="noreferrer">
              NASA PLANETARY FACT SHEET <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
