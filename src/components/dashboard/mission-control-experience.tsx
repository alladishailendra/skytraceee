"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowDownRight,
  ArrowUpRight,
  Activity,
  Aperture,
  BrainCircuit,
  ChevronDown,
  Compass,
  Database,
  Image as ImageIcon,
  Radio,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";

type DeviceRecord = {
  id: string;
  name: string;
  device_type: string | null;
  hardware_id: string | null;
  firmware_version: string | null;
  status: string | null;
  last_seen_at: string | null;
  connection_type: string | null;
};

type SensorRecord = {
  recorded_at: string;
  temperature_c: number | null;
  humidity_percent: number | null;
  pressure_hpa: number | null;
};

type ObservationRecord = {
  id: string;
  title: string;
  uploaded_at: string | null;
  observation_type: string | null;
};

type DailyRecord = {
  day: string;
  observations: number;
  analyses: number;
};

type DashboardData = {
  observationsCount: number | null;
  datasetsCount: number | null;
  jobsCount: number;
  completedJobsCount: number;
  devices: DeviceRecord[];
  latestReading: SensorRecord | null;
  chartData: DailyRecord[];
  recentObservations: ObservationRecord[];
  queryErrors: string[];
};

const nasaImages = {
  earth: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031300/a031347/pettit-waning-crescent-moon.jpg",
  andromeda: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031300/a031347/star-field-showing-m31-and-m33.jpg",
  comet: "https://assets.science.nasa.gov/content/dam/science/cds/svs/a030000/a031300/a031347/pettit-comet-c2023a3-and-a-meteor-.jpg",
};

const discoveries = [
  {
    id: "earth-limb",
    number: "01",
    category: "EARTH · ORBITAL PHOTOGRAPHY",
    title: "A thin blue boundary",
    subtitle: "The Moon above Earth's atmosphere",
    description:
      "A crescent Moon photographed from the International Space Station. Earth's atmospheric layers form a luminous boundary between the planet and the darkness of space.",
    credit: "NASA astronaut Don Pettit · January 2025",
    image: nasaImages.earth,
    link: "https://science.nasa.gov/svs/astronaut-don-pettits-photos-from-space/",
  },
  {
    id: "andromeda",
    number: "02",
    category: "GALAXIES · DEEP SKY",
    title: "A neighbouring island universe",
    subtitle: "Andromeda (M31) and Triangulum (M33)",
    description:
      "A star field photographed from the International Space Station showing the Andromeda Galaxy and the Triangulum Galaxy. It is an astronaut photograph, not a calibrated survey image.",
    credit: "NASA astronaut Don Pettit · ISS photography",
    image: nasaImages.andromeda,
    link: "https://science.nasa.gov/svs/astronaut-don-pettits-photos-from-space/",
  },
  {
    id: "tsuchinshan",
    number: "03",
    category: "SOLAR SYSTEM · COMET",
    title: "A visitor from the outer Solar System",
    subtitle: "Comet C/2023 A3 (Tsuchinshan–ATLAS)",
    description:
      "Comet C/2023 A3 and a meteor captured above Earth's atmospheric glow from the International Space Station. The image brings together several distinct sky phenomena.",
    credit: "NASA astronaut Don Pettit · ISS photography",
    image: nasaImages.comet,
    link: "https://science.nasa.gov/svs/astronaut-don-pettits-photos-from-space/",
  },
];

const destinations = [
  {
    number: "01",
    title: "Explore the universe",
    description: "Search celestial objects, missions and astronomical targets.",
    href: "/explore",
    icon: Compass,
  },
  {
    number: "02",
    title: "Investigate with AI",
    description: "Develop questions and examine evidence with research assistance.",
    href: "/intelligence",
    icon: BrainCircuit,
  },
  {
    number: "03",
    title: "Inspect scientific images",
    description: "Open the image workspace and examine astronomical imagery.",
    href: "/image-analysis",
    icon: ImageIcon,
  },
  {
    number: "04",
    title: "Build a research record",
    description: "Work with datasets, projects and saved observations.",
    href: "/research/projects",
    icon: Database,
  },
];

function formatTime(value: string | null) {
  if (!value) return "No report received";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Timestamp unavailable";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function safeStatus(status: string | null) {
  if (!status) return "unknown";
  return status.toLowerCase().replace(/[^a-z0-9-]/g, "");
}

function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduceMotion ? false : { opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }}
      transition={{ duration: reduceMotion ? 0 : 0.72, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}

export function MissionControlExperience(data: DashboardData) {
  const [selectedDiscovery, setSelectedDiscovery] = useState<(typeof discoveries)[number] | null>(null);
  const [networkExpanded, setNetworkExpanded] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!selectedDiscovery) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectedDiscovery(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDiscovery]);

  const online = data.devices.filter((device) => device.status === "online").length;
  const offline = data.devices.filter((device) => device.status === "offline").length;
  const errors = data.devices.filter((device) => device.status === "error").length;
  const maintenance = data.devices.filter((device) => device.status === "maintenance").length;
  const maxActivity = Math.max(
    1,
    ...data.chartData.map((day) => day.observations + day.analyses)
  );
  const totalActivity = data.chartData.reduce(
    (sum, day) => sum + day.observations + day.analyses,
    0
  );

  return (
    <div className="st-dashboard">
      <section className="st-hero" aria-labelledby="st-hero-title">
        <div
          className="st-hero__image"
          role="img"
          aria-label="Crescent Moon above the blue atmospheric limb of Earth, photographed from the International Space Station"
          style={{ backgroundImage: "url('" + nasaImages.earth + "')" }}
        />
        <div className="st-hero__stars" />
        <div className="st-hero__orbital orbital-one" />
        <div className="st-hero__orbital orbital-two" />
        <div className="st-hero__content">
          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="st-hero__overline"
          >
            <span className="st-live-mark" />
            <span>SKYTRACE / MISSION CONTROL</span>
            <span className="st-hero__overline-rule" />
            <span className="st-hero__edition">A SPACE FOR THE CURIOUS</span>
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="st-hero__headline-wrap"
          >
            <p className="st-hero__kicker">THE UNIVERSE IS WAITING</p>
            <h1 id="st-hero-title">
              Look beyond
              <br />
              <em>what you know.</em>
            </h1>
            <p className="st-hero__intro">
              A living space for discovery, scientific learning and the pursuit
              of questions that reach far beyond our world.
            </p>
            <div className="st-hero__actions">
              <Link href="/explore" className="st-action-primary">
                Enter the universe <ArrowUpRight size={17} />
              </Link>
              <Link href="/research/projects" className="st-action-text">
                Continue your research <ArrowUpRight size={16} />
              </Link>
            </div>
          </motion.div>

          <motion.div
            initial={reduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 0.6 }}
            className="st-hero__coordinates"
          >
            <span>EARTH / LOW ORBIT</span>
            <span>BLUE PLANET · 01</span>
          </motion.div>
        </div>

        <div className="st-hero__bottom">
          <span>OBSERVE <i /> QUESTION <i /> DISCOVER</span>
          <a
            href="https://science.nasa.gov/svs/astronaut-don-pettits-photos-from-space/"
            target="_blank"
            rel="noreferrer"
          >
            IMAGE: NASA / DON PETTIT / ISS
          </a>
          <a href="#st-discover" className="st-scroll-cue">
            SCROLL TO EXPLORE <ArrowDownRight size={15} />
          </a>
        </div>
      </section>

      {data.queryErrors.length > 0 && (
        <div className="st-data-warning" role="status">
          <span>DATA CONNECTION NOTICE</span>
          Some SKYTRACE database information could not be loaded: {data.queryErrors.join(", ")}.
        </div>
      )}

      <section className="st-intro-band" id="st-discover">
        <Reveal className="st-intro-band__lead">
          <span className="st-eyebrow">01 / THE OPEN UNIVERSE</span>
          <h2>
            Curiosity has
            <br />
            <em>no horizon.</em>
          </h2>
        </Reveal>
        <Reveal delay={0.12} className="st-intro-band__copy">
          <p>
            From the worlds in our Solar System to galaxies millions of
            light-years away, SKYTRACE brings exploration, scientific context
            and research tools into one connected experience.
          </p>
          <Link href="/explore" className="st-inline-link">
            Start exploring <ArrowUpRight size={16} />
          </Link>
        </Reveal>
      </section>

      <section className="st-discovery-section" aria-labelledby="st-discovery-title">
        <div className="st-section-heading">
          <div>
            <span className="st-eyebrow">02 / SELECTED WINDOWS INTO SPACE</span>
            <h2 id="st-discovery-title">The universe, <em>closer.</em></h2>
          </div>
          <span className="st-section-note">NASA ASTRONAUT PHOTOGRAPHY</span>
        </div>

        <div className="st-discovery-grid">
          {discoveries.map((item, index) => (
            <Reveal key={item.id} delay={index * 0.09} className={"st-discovery st-discovery--" + item.id}>
              <button
                type="button"
                className="st-discovery__button"
                onClick={() => setSelectedDiscovery(item)}
                aria-label={"Open details for " + item.subtitle}
              >
                <span
                  className="st-discovery__image"
                  style={{ backgroundImage: "url('" + item.image + "')" }}
                />
                <span className="st-discovery__shade" />
                <span className="st-discovery__meta">
                  <span>{item.number} / {item.category}</span>
                  <ArrowUpRight size={17} />
                </span>
                <span className="st-discovery__caption">
                  <span>{item.title}</span>
                  <small>{item.subtitle}</small>
                  <span className="st-discovery__open">EXAMINE IMAGE <ArrowUpRight size={13} /></span>
                </span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="st-observatory-section" aria-labelledby="st-observatory-title">
        <div className="st-observatory-heading">
          <div>
            <span className="st-eyebrow">03 / YOUR SCIENTIFIC ACTIVITY</span>
            <h2 id="st-observatory-title">A universe of questions.<br /><em>A record of your work.</em></h2>
          </div>
          <p>
            This overview reflects records stored in your SKYTRACE workspace.
            It is not a simulated live observatory feed.
          </p>
        </div>

        <div className="st-metric-ribbon">
          <div className="st-metric">
            <span className="st-metric__number">{data.observationsCount ?? "—"}</span>
            <span className="st-metric__label">OBSERVATION RECORDS</span>
            <span className="st-metric__note">Saved in your workspace</span>
          </div>
          <div className="st-metric">
            <span className="st-metric__number">{data.datasetsCount ?? "—"}</span>
            <span className="st-metric__label">RESEARCH DATASETS</span>
            <span className="st-metric__note">Available for investigation</span>
          </div>
          <div className="st-metric">
            <span className="st-metric__number">{data.jobsCount}</span>
            <span className="st-metric__label">ANALYSIS JOBS</span>
            <span className="st-metric__note">{data.completedJobsCount} completed in 14 days</span>
          </div>
          <div className="st-metric">
            <span className="st-metric__number">{data.devices.length}</span>
            <span className="st-metric__label">REGISTERED INSTRUMENTS</span>
            <span className="st-metric__note">{online} currently marked online</span>
          </div>
        </div>

        <div className="st-activity-layout">
          <div className="st-activity">
            <div className="st-activity__heading">
              <div>
                <span className="st-eyebrow">THE LAST 14 DAYS</span>
                <h3>Research activity</h3>
              </div>
              <div className="st-activity__total">
                <strong>{totalActivity}</strong>
                <span>RECORDED EVENTS</span>
              </div>
            </div>
            {totalActivity > 0 ? (
              <div className="st-activity-chart" aria-label="Daily observations and analysis jobs over the last fourteen days">
                {data.chartData.map((day) => {
                  const obsHeight = Math.max(2, (day.observations / maxActivity) * 100);
                  const jobHeight = Math.max(2, (day.analyses / maxActivity) * 100);
                  return (
                    <div
                      className="st-activity-day"
                      key={day.day}
                      title={day.day + ": " + day.observations + " observations, " + day.analyses + " analysis jobs"}
                    >
                      <div className="st-activity-day__bars">
                        <span className="st-bar st-bar--observation" style={{ height: day.observations ? obsHeight + "%" : "2px" }} />
                        <span className="st-bar st-bar--analysis" style={{ height: day.analyses ? jobHeight + "%" : "2px" }} />
                      </div>
                      <span>{day.day}</span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="st-activity-empty">
                <Activity size={18} />
                <span>No observation uploads or analysis jobs were recorded during this period.</span>
              </div>
            )}
            <div className="st-chart-legend">
              <span><i className="legend-observation" /> OBSERVATIONS</span>
              <span><i className="legend-analysis" /> ANALYSIS JOBS</span>
              <Link href="/analytics">View scientific analysis <ArrowUpRight size={14} /></Link>
            </div>
          </div>

          <aside className="st-network">
            <span className="st-eyebrow">INSTRUMENT NETWORK</span>
            <div className="st-network__headline">
              <strong>{online}</strong>
              <span>ONLINE</span>
            </div>
            <div className="st-network__states">
              <div><i className="network-online" /><span>Online</span><strong>{online}</strong></div>
              <div><i className="network-offline" /><span>Offline</span><strong>{offline}</strong></div>
              <div><i className="network-error" /><span>Error</span><strong>{errors}</strong></div>
              <div><i className="network-maintenance" /><span>Maintenance</span><strong>{maintenance}</strong></div>
            </div>
            <button
              type="button"
              className="st-network__toggle"
              onClick={() => setNetworkExpanded((value) => !value)}
              aria-expanded={networkExpanded}
            >
              {networkExpanded ? "Close instrument details" : "Inspect registered instruments"}
              <ChevronDown className={networkExpanded ? "is-rotated" : ""} size={16} />
            </button>
            <AnimatePresence initial={false}>
              {networkExpanded && (
                <motion.div
                  className="st-instrument-list"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: reduceMotion ? 0 : 0.35 }}
                >
                  {data.devices.length === 0 ? (
                    <p>No instruments have been registered yet.</p>
                  ) : (
                    data.devices.slice(0, 8).map((device) => (
                      <div className="st-instrument-row" key={device.id}>
                        <span className={"st-instrument-dot st-instrument-dot--" + safeStatus(device.status)} />
                        <span className="st-instrument-row__name">
                          <strong>{device.name}</strong>
                          <small>{device.device_type || "Instrument"} · {device.connection_type || "Connection unknown"}</small>
                        </span>
                        <span className="st-instrument-row__status">{device.status || "unknown"}</span>
                      </div>
                    ))
                  )}
                  <Link href="/research/observatory" className="st-inline-link">
                    Open observatory <ArrowUpRight size={14} />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </aside>
        </div>
      </section>

      <section className="st-field-notes" aria-labelledby="st-field-notes-title">
        <div className="st-field-notes__header">
          <div>
            <span className="st-eyebrow">04 / FIELD NOTES</span>
            <h2 id="st-field-notes-title">The work continues.</h2>
          </div>
          <Link href="/archive" className="st-inline-link">
            Open observation archive <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="st-field-notes__columns">
          <div className="st-observation-list">
            {data.recentObservations.length > 0 ? (
              data.recentObservations.map((record, index) => (
                <div className="st-observation-row" key={record.id}>
                  <span className="st-observation-row__index">0{index + 1}</span>
                  <span className="st-observation-row__type"><strong>{record.title}</strong><small>{record.observation_type || "Unclassified observation"}</small></span>
                  <span className="st-observation-row__date">{formatTime(record.uploaded_at)}</span>
                </div>
              ))
            ) : (
              <p className="st-no-observations">
                No observation records have been uploaded in the last fourteen days.
                Your next recorded observation will appear here.
              </p>
            )}
          </div>
          <aside className="st-telemetry">
            <div className="st-telemetry__header">
              <Radio size={17} />
              <span>ENVIRONMENTAL TELEMETRY</span>
            </div>
            {data.latestReading ? (
              <>
                <p className="st-telemetry__time">Latest stored reading · {formatTime(data.latestReading.recorded_at)}</p>
                <div className="st-telemetry__values">
                  <div><strong>{data.latestReading.temperature_c === null ? "—" : Number(data.latestReading.temperature_c).toFixed(1)}</strong><span>°C / TEMPERATURE</span></div>
                  <div><strong>{data.latestReading.humidity_percent === null ? "—" : Number(data.latestReading.humidity_percent).toFixed(1)}</strong><span>% / HUMIDITY</span></div>
                  <div><strong>{data.latestReading.pressure_hpa === null ? "—" : Number(data.latestReading.pressure_hpa).toFixed(1)}</strong><span>hPa / PRESSURE</span></div>
                </div>
              </>
            ) : (
              <p className="st-telemetry__empty">
                No sensor readings are stored yet. Environmental measurements will appear
                when a connected instrument reports them.
              </p>
            )}
            <span className="st-telemetry__disclaimer">STORED DATABASE VALUES · NOT A CONTINUOUS LIVE STREAM</span>
          </aside>
        </div>
      </section>

      <section className="st-pathways" aria-labelledby="st-pathways-title">
        <div className="st-pathways__heading">
          <span className="st-eyebrow">05 / FOLLOW YOUR CURIOSITY</span>
          <h2 id="st-pathways-title">Where will you <em>go next?</em></h2>
        </div>
        <div className="st-pathways__list">
          {destinations.map((destination) => {
            const Icon = destination.icon;
            return (
              <Link className="st-pathway" href={destination.href} key={destination.href}>
                <span className="st-pathway__number">{destination.number}</span>
                <Icon size={19} />
                <span className="st-pathway__copy">
                  <strong>{destination.title}</strong>
                  <small>{destination.description}</small>
                </span>
                <ArrowUpRight size={18} className="st-pathway__arrow" />
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="st-dashboard-footer">
        <span><Aperture size={16} /> SKYTRACE / EXPLORE · UNDERSTAND · DISCOVER</span>
        <span>SCIENTIFIC RECORDS ARE DISTINGUISHED FROM EXTERNAL IMAGERY AND ILLUSTRATION.</span>
      </footer>

      <AnimatePresence>
        {selectedDiscovery && (
          <motion.div
            className="st-image-modal"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDiscovery(null)}
            role="presentation"
          >
            <motion.div
              className="st-image-modal__dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="st-image-modal-title"
              initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.98 }}
              transition={{ duration: reduceMotion ? 0 : 0.3 }}
              onClick={(event) => event.stopPropagation()}
            >
              <div
                className="st-image-modal__visual"
                style={{ backgroundImage: "url('" + selectedDiscovery.image + "')" }}
              />
              <div className="st-image-modal__body">
                <button
                  type="button"
                  className="st-image-modal__close"
                  onClick={() => setSelectedDiscovery(null)}
                  aria-label="Close image details"
                >
                  <X size={18} />
                </button>
                <span className="st-eyebrow">{selectedDiscovery.category}</span>
                <h2 id="st-image-modal-title">{selectedDiscovery.subtitle}</h2>
                <p>{selectedDiscovery.description}</p>
                <small>{selectedDiscovery.credit}</small>
                <div className="st-image-modal__actions">
                  <a href={selectedDiscovery.link} target="_blank" rel="noreferrer">
                    NASA image context <ArrowUpRight size={15} />
                  </a>
                  <Link href="/explore" onClick={() => setSelectedDiscovery(null)}>
                    Explore more objects <ArrowUpRight size={15} />
                  </Link>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
