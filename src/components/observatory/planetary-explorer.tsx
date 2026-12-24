"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  Compass,
  Crosshair,
  ExternalLink,
  Globe2,
  Info,
  LoaderCircle,
  MapPin,
  Maximize2,
  Orbit,
  RotateCcw,
  Search,
  Satellite,
  Telescope,
} from "lucide-react";

type Planet = {
  id: string;
  name: string;
  category: string;
  radiusKm: number;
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
  viewerMode: "cesium" | "eyes";
  imagery: {
    url: string;
    scheme: "geographic" | "webmercator";
    maxLevel: number;
    source: string;
    sourceUrl: string;
    detail: string;
    credit: string;
  } | null;
};

type Location = {
  id: string;
  name: string;
  kind: string;
  latitude: number;
  longitude: number;
  description: string;
  source: string;
};

type EarthSearchResult = {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  category: string;
};

type CesiumPicked = { id?: { id?: string; name?: string } };
type CesiumHandler = {
  setInputAction: (callback: (movement: { position: unknown }) => void, type: unknown) => void;
  destroy: () => void;
};
type CesiumImageryLayer = { show: boolean; alpha: number };
type CesiumViewer = {
  destroy: () => void;
  isDestroyed: () => boolean;
  imageryLayers: { addImageryProvider: (provider: unknown) => CesiumImageryLayer };
  entities: { add: (entity: Record<string, unknown>) => unknown };
  camera: {
    flyTo: (options: { destination: unknown; duration?: number; orientation?: Record<string, number> }) => void;
  };
  scene: {
    canvas: HTMLCanvasElement;
    globe: { enableLighting: boolean; showGroundAtmosphere: boolean };
    screenSpaceCameraController: { enableTilt: boolean; enableRotate: boolean; enableZoom: boolean };
    pick: (position: unknown) => CesiumPicked | undefined;
  };
};
type CesiumApi = {
  Viewer: new (container: HTMLElement, options: Record<string, unknown>) => CesiumViewer;
  Ellipsoid: new (x: number, y: number, z: number) => unknown;
  Globe: new (ellipsoid: unknown) => unknown;
  EllipsoidTerrainProvider: new () => unknown;
  UrlTemplateImageryProvider: new (options: Record<string, unknown>) => unknown;
  WebMercatorTilingScheme: new () => unknown;
  GeographicTilingScheme: new (options?: Record<string, unknown>) => unknown;
  Cartesian3: { fromDegrees: (longitude: number, latitude: number, height?: number) => unknown };
  Color: { fromCssColorString: (value: string) => unknown; BLACK: unknown; WHITE: unknown };
  LabelStyle: { FILL_AND_OUTLINE: unknown };
  VerticalOrigin: { BOTTOM: unknown };
  ScreenSpaceEventHandler: new (canvas: HTMLCanvasElement) => CesiumHandler;
  ScreenSpaceEventType: { LEFT_CLICK: unknown };
};

declare global {
  interface Window {
    Cesium?: CesiumApi;
    CESIUM_BASE_URL?: string;
    __skytraceCesiumPromise?: Promise<void>;
  }
}

const PLANETS: Planet[] = [
  {
    id: "earth", name: "Earth", category: "TERRESTRIAL PLANET", radiusKm: 6371,
    diameterKm: "12,756 km", mass: "5.97 × 10²⁴ kg", gravity: "9.8 m/s²",
    rotation: "23.9 hours", orbitalPeriod: "365.2 days", meanTemperature: "15 °C",
    moons: "1", distanceFromSun: "149.6 million km",
    atmosphere: "Nitrogen 78%; oxygen 21%; trace gases. Mean surface pressure about 1 bar.",
    terrain: "Rocky surface with oceans, continents, ice sheets, mountains, deserts and active weather.",
    description: "The only world currently known to host life. Explore global satellite imagery and zoom into places where high-resolution coverage is available.",
    viewerMode: "cesium",
    imagery: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      scheme: "webmercator", maxLevel: 23,
      source: "Esri World Imagery",
      sourceUrl: "https://goto.arcgisonline.com/maps/World_Imagery",
      detail: "Global imagery at lower resolutions, with higher-resolution satellite and aerial coverage in many regions. The source imagery has different acquisition dates and is not a live camera feed.",
      credit: "Source: Esri, Vantor, Earthstar Geographics, and the GIS User Community.",
    },
  },
  {
    id: "moon", name: "Moon", category: "NATURAL SATELLITE", radiusKm: 1737.4,
    diameterKm: "3,475 km", mass: "0.073 × 10²⁴ kg", gravity: "1.6 m/s²",
    rotation: "655.7 hours", orbitalPeriod: "27.3 days", meanTemperature: "−20 °C*",
    moons: "0", distanceFromSun: "≈149.6 million km",
    atmosphere: "Extremely tenuous exosphere; no breathable atmosphere.",
    terrain: "Heavily cratered highlands, basaltic maria, rilles, mountains and permanently shadowed polar regions.",
    description: "Earth's tidally locked natural satellite. Lunar Reconnaissance Orbiter imagery provides global coverage and detailed mapped regions.",
    viewerMode: "cesium",
    imagery: {
      url: "https://trek.nasa.gov/tiles/Moon/EQ/LRO_WAC_Mosaic_Global_303ppd_v02/1.0.0/default/default028mm/{z}/{y}/{x}.jpg",
      scheme: "geographic", maxLevel: 8,
      source: "NASA LRO Wide Angle Camera Global Mosaic",
      sourceUrl: "https://trek.nasa.gov/moon/",
      detail: "Global lunar mosaic from Lunar Reconnaissance Orbiter WAC. Higher zoom coverage varies by region and tile availability.",
      credit: "NASA / LRO / Arizona State University · NASA Solar System Treks.",
    },
  },
  {
    id: "mercury", name: "Mercury", category: "TERRESTRIAL PLANET", radiusKm: 2439.7,
    diameterKm: "4,879 km", mass: "0.330 × 10²⁴ kg", gravity: "3.7 m/s²",
    rotation: "1,407.6 hours", orbitalPeriod: "88.0 days", meanTemperature: "167 °C",
    moons: "0", distanceFromSun: "57.9 million km",
    atmosphere: "A very thin surface-bounded exosphere, not a substantial atmosphere.",
    terrain: "Ancient impact craters, enormous scarps, volcanic plains and polar deposits.",
    description: "The smallest planet and the closest to the Sun. MESSENGER mapped most of its surface in enhanced colour and other scientific products.",
    viewerMode: "cesium",
    imagery: {
      url: "https://trek.nasa.gov/tiles/Mercury/EQ/Mercury_MESSENGER_MDIS_Basemap_EnhancedColor_Mosaic_Global_665m/1.0.0/default/default028mm/{z}/{y}/{x}.jpg",
      scheme: "geographic", maxLevel: 8,
      source: "NASA MESSENGER MDIS Enhanced Colour Global Mosaic",
      sourceUrl: "https://trek.nasa.gov/tiles/apidoc/trekAPI.html?body=mercury",
      detail: "Global MESSENGER image mosaic. It is spacecraft-derived surface imagery, not a current live view.",
      credit: "NASA / Johns Hopkins APL / Carnegie Institution of Washington · Mercury Trek.",
    },
  },
  {
    id: "venus", name: "Venus", category: "TERRESTRIAL PLANET", radiusKm: 6051.8,
    diameterKm: "12,104 km", mass: "4.87 × 10²⁴ kg", gravity: "8.9 m/s²",
    rotation: "−5,832.5 hours · retrograde", orbitalPeriod: "224.7 days", meanTemperature: "464 °C",
    moons: "0", distanceFromSun: "108.2 million km",
    atmosphere: "Dense carbon-dioxide atmosphere; surface pressure roughly 92 bar, with sulfuric-acid clouds.",
    terrain: "Volcanic plains, tesserae, highland plateaus and impact craters. Surface maps are radar-derived because clouds block visible views.",
    description: "A rocky planet with a crushing, hot atmosphere. Radar observations from Magellan reveal a surface hidden beneath dense clouds.",
    viewerMode: "eyes", imagery: null,
  },
  {
    id: "mars", name: "Mars", category: "TERRESTRIAL PLANET", radiusKm: 3389.5,
    diameterKm: "6,792 km", mass: "0.642 × 10²⁴ kg", gravity: "3.7 m/s²",
    rotation: "24.6 hours", orbitalPeriod: "687.0 days", meanTemperature: "−65 °C",
    moons: "2", distanceFromSun: "228.0 million km",
    atmosphere: "Thin carbon-dioxide atmosphere; average surface pressure about 0.006 bar.",
    terrain: "Volcanoes, impact basins, ancient river channels, dunes, polar caps and layered sedimentary deposits.",
    description: "A cold desert world with volcanoes, canyons, dunes and rover landing regions mapped by several Mars missions.",
    viewerMode: "cesium",
    imagery: {
      url: "https://trek.nasa.gov/tiles/Mars/EQ/Mars_Viking_MDIM21_ClrMosaic_global_232m/1.0.0/default/default028mm/{z}/{y}/{x}.jpg",
      scheme: "geographic", maxLevel: 8,
      source: "NASA Viking MDIM 2.1 Global Colour Mosaic",
      sourceUrl: "https://trek.nasa.gov/mars/",
      detail: "Global Viking colour mosaic. Local CTX and HiRISE products provide much finer detail in selected locations, not everywhere.",
      credit: "NASA / JPL / USGS · NASA Solar System Treks.",
    },
  },
  {
    id: "jupiter", name: "Jupiter", category: "GAS GIANT", radiusKm: 69911,
    diameterKm: "142,984 km", mass: "1,898 × 10²⁴ kg", gravity: "23.1 m/s²",
    rotation: "9.9 hours", orbitalPeriod: "4,331 days", meanTemperature: "−110 °C",
    moons: "95", distanceFromSun: "778.5 million km",
    atmosphere: "Mostly hydrogen and helium, with ammonia, water and trace compounds; no solid surface.",
    terrain: "Cloud belts, zones, storms and the Great Red Spot. There is no solid ground surface to map.",
    description: "The largest planet, a rapidly rotating gas giant with powerful storms, a faint ring system and a large family of moons.",
    viewerMode: "eyes", imagery: null,
  },
  {
    id: "saturn", name: "Saturn", category: "GAS GIANT", radiusKm: 58232,
    diameterKm: "120,536 km", mass: "568 × 10²⁴ kg", gravity: "9.0 m/s²",
    rotation: "10.7 hours", orbitalPeriod: "10,747 days", meanTemperature: "−140 °C",
    moons: "274", distanceFromSun: "1,432 million km",
    atmosphere: "Mostly hydrogen and helium, with methane, ammonia and trace gases; no solid surface.",
    terrain: "Layered cloud bands, polar hexagon, storms and an extensive ring system made mostly of ice and rock fragments.",
    description: "A gas giant known for its rings. Cassini transformed our knowledge of its atmosphere, rings and moons.",
    viewerMode: "eyes", imagery: null,
  },
  {
    id: "uranus", name: "Uranus", category: "ICE GIANT", radiusKm: 25362,
    diameterKm: "51,118 km", mass: "86.8 × 10²⁴ kg", gravity: "8.7 m/s²",
    rotation: "−17.2 hours · retrograde", orbitalPeriod: "30,589 days", meanTemperature: "−195 °C",
    moons: "28", distanceFromSun: "2,867 million km",
    atmosphere: "Hydrogen and helium with methane; no solid surface.",
    terrain: "Pale cyan cloud layers, atmospheric haze, storms and narrow rings.",
    description: "An ice giant that rotates on its side. Voyager 2 remains the only spacecraft to have visited the Uranian system up close.",
    viewerMode: "eyes", imagery: null,
  },
  {
    id: "neptune", name: "Neptune", category: "ICE GIANT", radiusKm: 24622,
    diameterKm: "49,528 km", mass: "102 × 10²⁴ kg", gravity: "11.0 m/s²",
    rotation: "16.1 hours", orbitalPeriod: "59,800 days", meanTemperature: "−200 °C",
    moons: "16", distanceFromSun: "4,515 million km",
    atmosphere: "Hydrogen, helium and methane; no solid surface. Very strong winds and dynamic storms.",
    terrain: "Dark atmospheric bands, clouds and storms; its faint ring system is not a ground-surface feature.",
    description: "The most distant major planet from the Sun. Neptune is an ice giant with a dynamic atmosphere and strong winds.",
    viewerMode: "eyes", imagery: null,
  },
  {
    id: "pluto", name: "Pluto", category: "DWARF PLANET", radiusKm: 1188.3,
    diameterKm: "2,376 km", mass: "0.0130 × 10²⁴ kg", gravity: "0.6 m/s²",
    rotation: "−153.3 hours · retrograde", orbitalPeriod: "90,560 days", meanTemperature: "−225 °C",
    moons: "5", distanceFromSun: "5,906.4 million km",
    atmosphere: "Thin, seasonal nitrogen atmosphere with methane and carbon monoxide.",
    terrain: "Water-ice mountains, nitrogen-ice plains, craters and complex seasonal frost deposits.",
    description: "A dwarf planet in the Kuiper Belt. New Horizons revealed a diverse world with mountains, glaciers and a thin atmosphere.",
    viewerMode: "eyes", imagery: null,
  },
];

const FEATURES: Record<string, Location[]> = {
  earth: [
    { id: "hyderabad", name: "Hyderabad", kind: "CITY", latitude: 17.385, longitude: 78.4867, description: "Major city in Telangana, India.", source: "OpenStreetMap place search" },
    { id: "everest", name: "Mount Everest", kind: "MOUNTAIN", latitude: 27.9881, longitude: 86.925, description: "Earth's highest mountain above sea level.", source: "OpenStreetMap place search" },
    { id: "taj-mahal", name: "Taj Mahal", kind: "LANDMARK", latitude: 27.1751, longitude: 78.0421, description: "Mausoleum in Agra, India.", source: "OpenStreetMap place search" },
    { id: "grand-canyon", name: "Grand Canyon", kind: "NATIONAL PARK", latitude: 36.1069, longitude: -112.1129, description: "Large canyon system in Arizona, United States.", source: "OpenStreetMap place search" },
  ],
  moon: [
    { id: "apollo-11", name: "Apollo 11 landing site", kind: "HISTORIC LANDING SITE", latitude: 0.6741, longitude: 23.4729, description: "Apollo 11 landed in Mare Tranquillitatis in July 1969.", source: "NASA lunar mission mapping" },
    { id: "tycho", name: "Tycho crater", kind: "IMPACT CRATER", latitude: -43.31, longitude: -11.36, description: "Prominent young lunar impact crater with an extensive ray system.", source: "NASA lunar mapping / IAU nomenclature" },
    { id: "copernicus", name: "Copernicus crater", kind: "IMPACT CRATER", latitude: 9.62, longitude: -20.08, description: "Large, prominent impact crater in the lunar nearside.", source: "NASA lunar mapping / IAU nomenclature" },
    { id: "shackleton", name: "Shackleton crater", kind: "SOUTH POLAR CRATER", latitude: -89.9, longitude: 0, description: "Crater near the lunar south pole; permanently shadowed regions are of interest for volatile studies.", source: "NASA lunar mapping" },
    { id: "mare-tranquillitatis", name: "Mare Tranquillitatis", kind: "LUNAR MARE", latitude: 8.5, longitude: 31.4, description: "The Sea of Tranquility, site of the Apollo 11 landing.", source: "NASA lunar mapping / IAU nomenclature" },
  ],
  mars: [
    { id: "olympus-mons", name: "Olympus Mons", kind: "SHIELD VOLCANO", latitude: 18.65, longitude: -133.8, description: "The largest known volcano in the Solar System.", source: "NASA Mars mapping / IAU nomenclature" },
    { id: "gale-crater", name: "Gale Crater · Curiosity", kind: "ROVER EXPLORATION SITE", latitude: -5.4, longitude: 137.8, description: "Impact crater explored by NASA's Curiosity rover; includes Mount Sharp.", source: "NASA Mars mission mapping" },
    { id: "jezero-crater", name: "Jezero Crater · Perseverance", kind: "ROVER EXPLORATION SITE", latitude: 18.38, longitude: 77.58, description: "Ancient crater lake and delta explored by NASA's Perseverance rover.", source: "NASA Mars mission mapping" },
    { id: "valles-marineris", name: "Valles Marineris", kind: "CANYON SYSTEM", latitude: -13.9, longitude: -59.2, description: "Vast canyon system extending thousands of kilometres along the Martian equator.", source: "NASA Mars mapping / IAU nomenclature" },
    { id: "gusev-crater", name: "Gusev Crater · Spirit", kind: "ROVER EXPLORATION SITE", latitude: -14.57, longitude: 175.47, description: "Crater explored by NASA's Spirit rover.", source: "NASA Mars mission mapping" },
    { id: "elysium-mons", name: "Elysium Mons", kind: "VOLCANO", latitude: 25, longitude: 147.2, description: "Large shield volcano in the Elysium volcanic province.", source: "NASA Mars mapping / IAU nomenclature" },
  ],
  mercury: [
    { id: "caloris", name: "Caloris Basin", kind: "IMPACT BASIN", latitude: 30.5, longitude: 163.5, description: "One of Mercury's largest impact basins.", source: "NASA MESSENGER / IAU nomenclature" },
    { id: "rembrandt", name: "Rembrandt Basin", kind: "IMPACT BASIN", latitude: -33.9, longitude: 87.8, description: "Large impact basin imaged by MESSENGER.", source: "NASA MESSENGER / IAU nomenclature" },
    { id: "beethoven", name: "Beethoven Basin", kind: "IMPACT BASIN", latitude: -20, longitude: 124, description: "Large multi-ring impact basin on Mercury.", source: "NASA MESSENGER / IAU nomenclature" },
    { id: "kuiper", name: "Kuiper crater", kind: "IMPACT CRATER", latitude: -11.3, longitude: 31.8, description: "Bright-rayed crater named for astronomer Gerard Kuiper.", source: "NASA MESSENGER / IAU nomenclature" },
  ],
};

const EYES_URL = "https://eyes.nasa.gov/apps/solar-system/#/";

function loadCesium() {
  if (window.Cesium) return Promise.resolve();
  if (window.__skytraceCesiumPromise) return window.__skytraceCesiumPromise;

  window.__skytraceCesiumPromise = new Promise<void>((resolve, reject) => {
    const base = "https://cdn.jsdelivr.net/npm/cesium@1.127.0/Build/Cesium/";
    window.CESIUM_BASE_URL = base;

    if (!document.querySelector('link[data-skytrace-cesium="true"]')) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = base + "Widgets/widgets.css";
      stylesheet.dataset.skytraceCesium = "true";
      document.head.appendChild(stylesheet);
    }

    const existing = document.querySelector('script[data-skytrace-cesium="true"]') as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("The 3D globe engine could not be loaded.")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = base + "Cesium.js";
    script.async = true;
    script.dataset.skytraceCesium = "true";
    script.onload = () => window.Cesium ? resolve() : reject(new Error("The 3D globe engine did not initialise."));
    script.onerror = () => reject(new Error("The 3D globe engine could not be downloaded."));
    document.head.appendChild(script);
  });

  return window.__skytraceCesiumPromise;
}

function heightForBody(planet: Planet) {
  if (planet.id === "earth") return 19_000_000;
  return Math.max(planet.radiusKm * 1000 * 4.5, 750_000);
}

function imageryProviderOptions(planet: Planet, Cesium: CesiumApi) {
  const imagery = planet.imagery;
  if (!imagery) return null;
  const tilingScheme = imagery.scheme === "webmercator"
    ? new Cesium.WebMercatorTilingScheme()
    : new Cesium.GeographicTilingScheme({ numberOfLevelZeroTilesX: 2, numberOfLevelZeroTilesY: 1 });

  return new Cesium.UrlTemplateImageryProvider({
    url: imagery.url,
    tilingScheme,
    maximumLevel: imagery.maxLevel,
    credit: imagery.credit,
    tileWidth: 256,
    tileHeight: 256,
  });
}

function safeText(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] || character);
}

export function PlanetaryExplorer() {
  const [selectedId, setSelectedId] = useState("earth");
  const [search, setSearch] = useState("");
  const [searchResults, setSearchResults] = useState<EarthSearchResult[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [viewerStatus, setViewerStatus] = useState<"loading" | "ready" | "error">("loading");
  const [viewerMessage, setViewerMessage] = useState("Preparing the 3D planetary globe…");
  const [selectedLocation, setSelectedLocation] = useState<Location | null>(null);
  const [labelsVisible, setLabelsVisible] = useState(true);
  const shellRef = useRef<HTMLDivElement>(null);
  const viewerContainerRef = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<CesiumViewer | null>(null);
  const markerEntitiesRef = useRef<unknown[]>([]);
  const labelsLayerRef = useRef<CesiumImageryLayer | null>(null);
  const featureByIdRef = useRef<Map<string, Location>>(new Map());

  const planet = PLANETS.find((item) => item.id === selectedId) || PLANETS[0];
  const knownLocations = FEATURES[selectedId] || [];
  const filteredLocations = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return knownLocations;
    return knownLocations.filter((location) =>
      (location.name + " " + location.kind + " " + location.description).toLowerCase().includes(query)
    );
  }, [knownLocations, search]);

  const flyToLocation = useCallback((location: Location) => {
    setSelectedLocation(location);
    setSearchResults([]);
    const viewer = viewerRef.current;
    const Cesium = window.Cesium;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(location.longitude, location.latitude, planet.id === "earth" ? 180000 : planet.radiusKm * 1000 * 0.45),
      duration: 1.8,
    });
    const entity = markerEntitiesRef.current.find((candidate) => {
      const marker = candidate as { id?: string };
      return marker.id === "feature-" + location.id;
    });
    if (entity) {
      // Existing entity is already selectable on the globe.
    } else {
      const marker = viewer.entities.add({
        id: "feature-" + location.id,
        name: location.name,
        description: "<strong>" + safeText(location.kind) + "</strong><br/>" + safeText(location.description) + "<br/><em>" + safeText(location.source) + "</em>",
        position: Cesium.Cartesian3.fromDegrees(location.longitude, location.latitude, 100),
        point: {
          pixelSize: 11,
          color: Cesium.Color.fromCssColorString("#e8bd78"),
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: location.name,
          font: "13px sans-serif",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: { x: 0, y: -14 },
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
          distanceDisplayCondition: undefined,
        },
      });
      markerEntitiesRef.current.push(marker);
    }
  }, [planet]);

  useEffect(() => {
    let cancelled = false;
    let handler: CesiumHandler | null = null;

    async function initialiseViewer() {
      setViewerStatus("loading");
      setViewerMessage("Loading NASA and planetary surface imagery…");
      if (planet.viewerMode === "eyes") {
        setViewerStatus("ready");
        setViewerMessage("NASA Eyes 3D planetary model · official mission visualization");
        return;
      }

      try {
        await loadCesium();
        if (cancelled || !viewerContainerRef.current || !window.Cesium) return;
        const Cesium = window.Cesium;
        const radius = planet.radiusKm * 1000;
        const flattening = planet.id === "earth" ? 1 / 298.257223563 : 0;
        const polarRadius = radius * (1 - flattening);
        const ellipsoid = new Cesium.Ellipsoid(radius, radius, polarRadius);
        const viewer = new Cesium.Viewer(viewerContainerRef.current, {
          animation: false,
          baseLayerPicker: false,
          baseLayer: false,
          fullscreenButton: false,
          geocoder: false,
          homeButton: false,
          infoBox: false,
          sceneModePicker: false,
          selectionIndicator: false,
          timeline: false,
          navigationHelpButton: false,
          scene3DOnly: true,
          skyBox: planet.id === "earth" ? undefined : false,
          skyAtmosphere: planet.id === "earth" ? undefined : false,
          globe: new Cesium.Globe(ellipsoid),
          terrainProvider: new Cesium.EllipsoidTerrainProvider(),
        });
        viewerRef.current = viewer;
        markerEntitiesRef.current = [];
        viewer.scene.globe.enableLighting = true;
        viewer.scene.globe.showGroundAtmosphere = planet.id === "earth";
        viewer.scene.screenSpaceCameraController.enableTilt = true;
        viewer.scene.screenSpaceCameraController.enableRotate = true;
        viewer.scene.screenSpaceCameraController.enableZoom = true;

        const provider = imageryProviderOptions(planet, Cesium);
        if (provider) viewer.imageryLayers.addImageryProvider(provider);

        if (planet.id === "earth") {
          const labelsProvider = new Cesium.UrlTemplateImageryProvider({
            url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
            tilingScheme: new Cesium.WebMercatorTilingScheme(),
            maximumLevel: 19,
            credit: "Esri, Garmin, HERE, MapmyIndia, © OpenStreetMap contributors, and the GIS User Community.",
          });
          labelsLayerRef.current = viewer.imageryLayers.addImageryProvider(labelsProvider);
          labelsLayerRef.current.show = true;
          labelsLayerRef.current.alpha = 1;
        } else {
          labelsLayerRef.current = null;
        }

        const home = knownLocations[0];
        viewer.camera.flyTo({
          destination: Cesium.Cartesian3.fromDegrees(home?.longitude ?? 0, home?.latitude ?? 0, heightForBody(planet)),
          duration: 0,
        });

        for (const location of knownLocations) {
          const entity = viewer.entities.add({
            id: "feature-" + location.id,
            name: location.name,
            description: "<strong>" + safeText(location.kind) + "</strong><br/>" + safeText(location.description) + "<br/><em>" + safeText(location.source) + "</em>",
            position: Cesium.Cartesian3.fromDegrees(location.longitude, location.latitude, 100),
            point: {
              pixelSize: 8,
              color: Cesium.Color.fromCssColorString("#e8bd78"),
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 2,
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
            },
            label: {
              text: location.name,
              font: "12px sans-serif",
              fillColor: Cesium.Color.WHITE,
              outlineColor: Cesium.Color.BLACK,
              outlineWidth: 3,
              style: Cesium.LabelStyle.FILL_AND_OUTLINE,
              verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
              pixelOffset: { x: 0, y: -12 },
              disableDepthTestDistance: Number.POSITIVE_INFINITY,
              distanceDisplayCondition: undefined,
            },
          });
          markerEntitiesRef.current.push(entity);
        }

        featureByIdRef.current = new Map(knownLocations.map((location) => [location.id, location]));
        handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
        handler.setInputAction((movement) => {
          const picked = viewer.scene.pick(movement.position);
          const id = picked?.id?.id;
          if (typeof id === "string" && id.startsWith("feature-")) {
            const location = featureByIdRef.current.get(id.slice("feature-".length));
            if (location) setSelectedLocation(location);
          }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

        if (!cancelled) {
          setViewerStatus("ready");
          setViewerMessage(planet.imagery?.source || "Planetary surface map loaded");
        }
      } catch (error) {
        if (!cancelled) {
          setViewerStatus("error");
          setViewerMessage(error instanceof Error ? error.message : "The planetary viewer could not be started.");
        }
      }
    }

    const initialLoad = window.setTimeout(() => { void initialiseViewer(); }, 0);
    return () => {
      window.clearTimeout(initialLoad);
      cancelled = true;
      handler?.destroy();
      if (viewerRef.current && !viewerRef.current.isDestroyed()) {
        viewerRef.current.destroy();
      }
      viewerRef.current = null;
      markerEntitiesRef.current = [];
      labelsLayerRef.current = null;
      featureByIdRef.current.clear();
    };
  }, [planet, knownLocations]);

  async function searchEarthPlaces(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = search.trim();
    setSearchError("");
    setSelectedLocation(null);
    setSearchResults([]);
    if (!query) return;

    const matchedPlanet = PLANETS.find((item) => item.name.toLowerCase() === query.toLowerCase());
    if (matchedPlanet) {
      setSelectedId(matchedPlanet.id);
      setLabelsVisible(true);
      setSearch("");
      return;
    }

    const localMatches = knownLocations.filter((location) =>
      (location.name + " " + location.kind).toLowerCase().includes(query.toLowerCase())
    );
    if (localMatches.length > 0) {
      setSearchResults(localMatches.map((location) => ({
        id: location.id,
        name: location.name,
        latitude: location.latitude,
        longitude: location.longitude,
        category: location.kind,
      })));
      return;
    }

    if (selectedId !== "earth") {
      setSearchError("Try a named feature listed for " + planet.name + ". The Earth place-name search is available when Earth is selected.");
      return;
    }

    setSearchLoading(true);
    try {
      const response = await fetch("/api/sky/geocode?q=" + encodeURIComponent(query), { cache: "no-store" });
      const payload = await response.json() as { results?: EarthSearchResult[]; error?: string };
      if (!response.ok) throw new Error(payload.error || "Earth place search failed.");
      const results = Array.isArray(payload.results) ? payload.results : [];
      setSearchResults(results);
      if (results.length === 0) setSearchError("No Earth locations matched. Try a city, landmark, region or address.");
    } catch (error) {
      setSearchError(error instanceof Error ? error.message : "Could not search for this Earth location.");
    } finally {
      setSearchLoading(false);
    }
  }

  function chooseSearchResult(result: EarthSearchResult) {
    const location: Location = {
      id: result.id,
      name: result.name,
      kind: result.category,
      latitude: result.latitude,
      longitude: result.longitude,
      description: "Earth place selected from a geographic name search.",
      source: "OpenStreetMap Nominatim · © OpenStreetMap contributors",
    };
    const viewer = viewerRef.current;
    const Cesium = window.Cesium;
    if (viewer && Cesium && !viewer.isDestroyed()) {
      const marker = viewer.entities.add({
        id: "feature-" + location.id,
        name: location.name,
        description: "<strong>" + safeText(location.kind) + "</strong><br/>Coordinates: " + location.latitude.toFixed(5) + "°, " + location.longitude.toFixed(5) + "°<br/><em>© OpenStreetMap contributors</em>",
        position: Cesium.Cartesian3.fromDegrees(location.longitude, location.latitude, 100),
        point: {
          pixelSize: 11,
          color: Cesium.Color.fromCssColorString("#e8bd78"),
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: location.name.split(",")[0],
          font: "13px sans-serif",
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: { x: 0, y: -14 },
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      });
      markerEntitiesRef.current.push(marker);
      featureByIdRef.current.set(location.id, location);
      viewer.camera.flyTo({
        destination: Cesium.Cartesian3.fromDegrees(location.longitude, location.latitude, 180000),
        duration: 1.8,
      });
    }
    setSelectedLocation(location);
    setSearch(result.name.split(",")[0]);
    setSearchResults([]);
  }

  async function toggleFullscreen() {
    try {
      if (!shellRef.current) return;
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current.requestFullscreen();
    } catch {
      setSearchError("Fullscreen is unavailable in this browser window.");
    }
  }

  function resetView() {
    const viewer = viewerRef.current;
    const Cesium = window.Cesium;
    if (!viewer || !Cesium || viewer.isDestroyed()) return;
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(knownLocations[0]?.longitude ?? 0, knownLocations[0]?.latitude ?? 0, heightForBody(planet)),
      duration: 1.5,
    });
    setSelectedLocation(null);
  }

  const supportedFeatures = useMemo(() => knownLocations.slice(0, 5), [knownLocations]);

  return (
    <section className="st-planetary-explorer" aria-labelledby="st-planetary-explorer-title">
      <div className="st-planetary-explorer__heading">
        <div>
          <span className="st-observatory-eyebrow">01 / INTEGRATED PLANETARY EXPLORER</span>
          <h2 id="st-planetary-explorer-title">Explore worlds, <em>in one place.</em></h2>
          <p>
            Search planets and named locations, fly across real satellite and spacecraft map tiles,
            and inspect the scientific details of each world. Map coverage depends on the mission
            and region; nothing is presented as a live planetary camera.
          </p>
        </div>
        <span className="st-planetary-explorer__source-badge"><Globe2 size={15} /> 3D GLOBE · REAL MAP TILES</span>
      </div>

      <div className="st-planetary-explorer__shell" ref={shellRef}>
        <aside className="st-planetary-explorer__sidebar">
          <div className="st-planetary-explorer__sidebar-title">
            <span>SELECT A WORLD</span>
            <small>{PLANETS.length} BODIES</small>
          </div>
          <div className="st-planetary-explorer__body-list">
            {PLANETS.map((item) => (
              <button
                type="button"
                key={item.id}
                className={item.id === selectedId ? "is-active" : ""}
                onClick={() => {
                  setSelectedId(item.id);
                  setLabelsVisible(true);
                  setSearch("");
                  setSearchResults([]);
                  setSearchError("");
                  setSelectedLocation(null);
                }}
                aria-pressed={item.id === selectedId}
              >
                <span className={"st-planetary-explorer__body-mark is-" + item.id} />
                <span><strong>{item.name}</strong><small>{item.category}</small></span>
                <ArrowUpRight size={13} />
              </button>
            ))}
          </div>
          <div className="st-planetary-explorer__sidebar-note">
            <Info size={14} />
            <p>Moon, Mars and Mercury have mission-derived global surface tiles. Earth uses satellite imagery. Gas giants are explored with NASA Eyes because they have no solid surface.</p>
          </div>
        </aside>

        <div className="st-planetary-explorer__workspace">
          <div className="st-planetary-explorer__topline">
            <div>
              <span>PLANETARY BODY</span>
              <strong>{planet.name}</strong>
              <small>{planet.category} · MEAN RADIUS {planet.radiusKm.toLocaleString()} KM</small>
            </div>
            <div className="st-planetary-explorer__viewer-actions">
              {planet.id === "earth" && (
                <button
                  type="button"
                  aria-pressed={labelsVisible}
                  className={labelsVisible ? "is-selected" : ""}
                  onClick={() => {
                    const next = !labelsVisible;
                    setLabelsVisible(next);
                    if (labelsLayerRef.current) labelsLayerRef.current.show = next;
                  }}
                >
                  <MapPin size={13} /> LABELS {labelsVisible ? "ON" : "OFF"}
                </button>
              )}
              <button type="button" onClick={resetView} disabled={planet.viewerMode === "eyes"}><RotateCcw size={13} /> RESET VIEW</button>
              <button type="button" onClick={() => void toggleFullscreen()}><Maximize2 size={14} /> FULL SCREEN</button>
            </div>
          </div>

          {planet.viewerMode === "cesium" ? (
            <>
              <div className="st-planetary-explorer__viewer">
                <div className="st-planetary-explorer__viewer-status">
                  <span className={viewerStatus === "ready" ? "is-ready" : viewerStatus === "error" ? "is-error" : ""} />
                  {viewerStatus === "loading" && <LoaderCircle size={12} className="is-spinning" />}
                  {viewerMessage}
                </div>
                <div className="st-planetary-explorer__cesium-container" ref={viewerContainerRef} />
                <div className="st-planetary-explorer__viewer-hint">
                  <span><Orbit size={12} /> DRAG TO ROTATE</span>
                  <span>SCROLL TO ZOOM</span>
                  <span>RIGHT-DRAG TO TILT</span>
                </div>
              </div>

              <div className="st-planetary-explorer__search-area">
                <form className="st-planetary-explorer__search" onSubmit={searchEarthPlaces}>
                  <Search size={15} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder={selectedId === "earth" ? "Search a city, landmark or address…" : "Search a crater, landing site or named feature…"}
                    aria-label="Search planetary locations"
                  />
                  <button type="submit" disabled={searchLoading || viewerStatus !== "ready"}>
                    {searchLoading ? <LoaderCircle size={13} className="is-spinning" /> : <Search size={13} />}
                    SEARCH
                  </button>
                </form>
                {searchError && <p className="st-planetary-explorer__search-error" role="status">{searchError}</p>}
                {searchResults.length > 0 && (
                  <div className="st-planetary-explorer__search-results">
                    {searchResults.map((result) => (
                      <button type="button" key={result.id} onClick={() => chooseSearchResult(result)}>
                        <MapPin size={13} />
                        <span><strong>{result.name}</strong><small>{result.category} · {result.latitude.toFixed(4)}°, {result.longitude.toFixed(4)}°</small></span>
                        <ArrowUpRight size={13} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="st-planetary-explorer__feature-row">
                <div className="st-planetary-explorer__feature-heading">
                  <span><Crosshair size={13} /> {planet.name.toUpperCase()} FEATURE LOCATOR</span>
                  <small>{knownLocations.length} CURATED SITES</small>
                </div>
                <div className="st-planetary-explorer__feature-list">
                  {supportedFeatures.map((location) => (
                    <button type="button" key={location.id} onClick={() => flyToLocation(location)}>
                      <span><MapPin size={12} /></span>
                      <strong>{location.name}</strong>
                      <small>{location.kind}</small>
                    </button>
                  ))}
                </div>
              </div>
              <div className="st-planetary-explorer__map-credit">
                <span>{planet.imagery?.credit}</span>
                {planet.imagery && <a href={planet.imagery.sourceUrl} target="_blank" rel="noreferrer">IMAGERY DETAILS <ExternalLink size={11} /></a>}
              </div>
            </>
          ) : (
            <div className="st-planetary-explorer__eyes-view">
              <iframe
                src={EYES_URL + planet.id + "?embed=true&rate=1"}
                title={"NASA Eyes 3D view of " + planet.name}
                allow="fullscreen; gyroscope; accelerometer"
                allowFullScreen
                loading="lazy"
              />
              <div className="st-planetary-explorer__eyes-credit">
                <span>NASA EYES · 3D PLANETARY MODEL / MISSION VISUALIZATION</span>
                <a href={EYES_URL + planet.id} target="_blank" rel="noreferrer">OPEN NASA EYES <ExternalLink size={11} /></a>
              </div>
              <p className="st-planetary-explorer__eyes-note">
                {planet.name} does not have a supported high-resolution global surface tile layer in this integrated viewer. NASA Eyes provides the 3D planetary model. For worlds without a solid surface, the visual represents cloud tops and mission geometry—not terrain.
              </p>
            </div>
          )}

          <div className="st-planetary-explorer__body-intro">
            <div>
              <span className="st-observatory-eyebrow">PLANET PROFILE / SCIENTIFIC REFERENCE</span>
              <h3>{planet.name}</h3>
              <p>{planet.description}</p>
            </div>
            <span className="st-planetary-explorer__profile-type"><Globe2 size={13} /> {planet.category}</span>
          </div>

          <div className="st-planetary-explorer__facts">
            <div><span>MEAN DIAMETER</span><strong>{planet.diameterKm}</strong></div>
            <div><span>MASS</span><strong>{planet.mass}</strong></div>
            <div><span>GRAVITY</span><strong>{planet.gravity}</strong></div>
            <div><span>ROTATION PERIOD</span><strong>{planet.rotation}</strong></div>
            <div><span>ORBITAL PERIOD</span><strong>{planet.orbitalPeriod}</strong></div>
            <div><span>MEAN TEMPERATURE</span><strong>{planet.meanTemperature}</strong></div>
            <div><span>KNOWN MOONS</span><strong>{planet.moons}</strong></div>
            <div><span>MEAN DISTANCE FROM SUN</span><strong>{planet.distanceFromSun}</strong></div>
          </div>

          <div className="st-planetary-explorer__environment">
            <article>
              <span><Satellite size={13} /> ATMOSPHERE</span>
              <p>{planet.atmosphere}</p>
            </article>
            <article>
              <span><Compass size={13} /> SURFACE / CLOUD FEATURES</span>
              <p>{planet.terrain}</p>
            </article>
          </div>

          {selectedLocation && (
            <div className="st-planetary-explorer__selected-location">
              <MapPin size={16} />
              <div>
                <span>SELECTED SURFACE LOCATION</span>
                <strong>{selectedLocation.name}</strong>
                <small>{selectedLocation.kind} · {selectedLocation.latitude.toFixed(4)}°, {selectedLocation.longitude.toFixed(4)}°</small>
                <p>{selectedLocation.description}</p>
                <em>Location source: {selectedLocation.source}</em>
              </div>
            </div>
          )}

          <div className="st-planetary-explorer__provenance">
            <span>Planetary physical values are a NASA reference summary. Check the source note for map resolution and coverage. Satellite and spacecraft maps are archived observations, not live camera imagery.</span>
            <a href="https://nssdc.gsfc.nasa.gov/planetary/factsheet/" target="_blank" rel="noreferrer">
              NASA PLANETARY FACT SHEET <ExternalLink size={11} />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
