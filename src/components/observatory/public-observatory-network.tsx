"use client";

import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  BadgeCheck,
  Camera,
  Clock3,
  ExternalLink,
  RadioTower,
  Telescope,
  Wifi,
} from "lucide-react";
import { AladinFinder } from "@/components/observatory/aladin-finder";

type LocalStation = {
  id: string;
  name: string;
  location_name: string | null;
};

const INSTRUMENTS = [
  {
    id: "slooh",
    name: "Slooh Global Telescope Network",
    location: "Canary Islands · Chile · Australia",
    aperture: "Network of robotic optical telescopes",
    access: "Free Observer membership",
    availability: "Provider-reported status",
    state: "Live views",
    control: "Watch real telescope sessions and capture snapshots. Free Observer access can join up to three scheduled missions in a rolling seven-day period; it does not provide direct RA/Dec telescope control.",
    accessNote: "The Slooh telescope list shows which instruments are online, their queues and observatory conditions after sign-in.",
    href: "https://slooh.com/",
    hrefLabel: "OPEN TELESCOPE NETWORK",
    statusHref: "https://support.slooh.com/observatories",
    statusLabel: "How telescope status works",
    tag: "BEST FREE LIVE VIEW",
    type: "live",
  },
  {
    id: "faulkes",
    name: "Faulkes / Las Cumbres Live Observing",
    location: "Hawaii · Australia",
    aperture: "2-metre robotic telescope",
    access: "Registered educator booking",
    availability: "30-minute reserved session",
    state: "Live control session",
    control: "During an authorised session, the Real-Time Interface lets the operator select targets and control the real telescope. Captured observations are processed within minutes.",
    accessNote: "Live Observing slots are restricted to registered educators and are intended for groups of pre-university students. Weather and maintenance can affect a session.",
    href: "https://www.schoolsobservatory.org/obs/liveobs",
    hrefLabel: "BOOKING & ACCESS RULES",
    statusHref: "https://rti.lco.global/",
    statusLabel: "OPEN REAL-TIME INTERFACE",
    tag: "ACTUAL TELESCOPE CONTROL",
    type: "control",
  },
  {
    id: "micro",
    name: "Harvard MicroObservatory",
    location: "Harvard–Smithsonian observatory sites · USA",
    aperture: "Five computer-controlled 6-inch telescopes",
    access: "Free public access",
    availability: "Remote observation request",
    state: "Queued exposure",
    control: "Choose a celestial target and exposure through the telescope request interface. The telescope points and captures the requested object; this is remote imaging, not instant live steering.",
    accessNote: "The telescopes are built for public use. Images are returned after the telescope completes the observation.",
    href: "https://mo-www.cfa.harvard.edu/OWN/",
    hrefLabel: "REQUEST A REAL EXPOSURE",
    statusHref: "https://www.cfa.harvard.edu/facilities-technology/telescopes-instruments/microobservatory-telescope-network",
    statusLabel: "TELESCOPE NETWORK DETAILS",
    tag: "FREE REMOTE IMAGING",
    type: "queued",
  },
] as const;

type InstrumentId = (typeof INSTRUMENTS)[number]["id"];

export function PublicObservatoryNetwork({ localStations = [] }: { localStations?: LocalStation[] }) {
  const [activeId, setActiveId] = useState<InstrumentId>("slooh");
  const active = INSTRUMENTS.find((instrument) => instrument.id === activeId) ?? INSTRUMENTS[0];

  return (
    <section className="st-public-observatory" aria-labelledby="st-public-observatory-title">
      <div className="st-public-observatory__heading">
        <div>
          <span className="st-observatory-eyebrow">01 / REMOTE TELESCOPE NETWORK</span>
          <h2 id="st-public-observatory-title">Your window to the <em>observatory.</em></h2>
          <p>
            Select a real telescope network, inspect how its access works, and open its authorised
            observing controls. No simulated optical feed and no decorative space video.
          </p>
        </div>
        <div className="st-public-observatory__network-mark">
          <Telescope size={19} />
          <span>REAL INSTRUMENTS</span>
        </div>
      </div>

      <div className="st-public-observatory__console">
        <aside className="st-public-observatory__instrument-rail">
          <div className="st-public-observatory__rail-head">
            <span>REMOTE INSTRUMENTS</span>
            <small>{INSTRUMENTS.length.toString().padStart(2, "0")} NETWORKS</small>
          </div>
          {INSTRUMENTS.map((instrument, index) => (
            <button
              key={instrument.id}
              type="button"
              className={"st-public-observatory__instrument" + (instrument.id === activeId ? " is-active" : "")}
              onClick={() => setActiveId(instrument.id)}
              aria-pressed={instrument.id === activeId}
            >
              <span className="st-public-observatory__instrument-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="st-public-observatory__instrument-copy">
                <strong>{instrument.name}</strong>
                <small>{instrument.location}</small>
                <em>{instrument.tag}</em>
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))}
          <div className="st-public-observatory__rail-note">
            <Activity size={15} />
            <p>Availability is reported by each observatory. SKYTRACE does not claim a public telescope is online without a live provider status.</p>
          </div>
        </aside>

        <div className="st-public-observatory__main">
          <div className="st-public-observatory__instrument-heading">
            <div>
              <span className="st-public-observatory__micro-label">SELECTED REMOTE INSTRUMENT</span>
              <h3>{active.name}</h3>
              <p>{active.location}</p>
            </div>
            <span className={"st-public-observatory__mode-badge is-" + active.type}>
              <i /> {active.state}
            </span>
          </div>

          <div className="st-public-observatory__finder-layout">
            <div className="st-public-observatory__finder-column">
              <div className="st-public-observatory__finder-heading">
                <div>
                  <span>TELESCOPE FINDER</span>
                  <strong>Locate a celestial target</strong>
                </div>
                <span><Wifi size={12} /> INTERACTIVE SKY ATLAS</span>
              </div>
              <AladinFinder />
            </div>

            <aside className="st-public-observatory__instrument-details">
              <div className="st-public-observatory__detail-section">
                <span className="st-public-observatory__micro-label">INSTRUMENT</span>
                <strong>{active.aperture}</strong>
                <small>{active.access}</small>
              </div>
              <div className="st-public-observatory__detail-section">
                <span className="st-public-observatory__micro-label">OBSERVING MODE</span>
                <p>{active.control}</p>
              </div>
              <div className="st-public-observatory__detail-section">
                <span className="st-public-observatory__micro-label">AVAILABILITY & ACCESS</span>
                <div className="st-public-observatory__availability-line"><Clock3 size={13} /> {active.availability}</div>
                <p>{active.accessNote}</p>
              </div>
              <div className="st-public-observatory__instrument-actions">
                <a href={active.href} target="_blank" rel="noreferrer">
                  {active.hrefLabel} <ArrowUpRight size={13} />
                </a>
                <a href={active.statusHref} target="_blank" rel="noreferrer" className="is-secondary">
                  {active.statusLabel} <ExternalLink size={12} />
                </a>
              </div>
            </aside>
          </div>

          <div className="st-public-observatory__camera-note">
            <Camera size={17} />
            <div>
              <strong>Optical camera session</strong>
              <p>
                The finder above is an interactive real-sky survey, not a live camera exposure.
                External telescope images and movement controls are available only after the
                provider grants an authorised session. SKYTRACE will display real camera frames
                when a connected instrument supplies them; it will not substitute a video loop.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="st-public-observatory__own-instruments" id="my-observatories">
        <div className="st-public-observatory__own-heading">
          <div>
            <span className="st-observatory-eyebrow">02 / YOUR OWN OBSERVATORY</span>
            <h3>Connect a telescope you can <em>actually move.</em></h3>
            <p>
              For in-page slew, tracking, park and camera control, connect a telescope you own
              or are authorised to operate. Controls become available only when its real mount
              and camera report connected.
            </p>
          </div>
          <RadioTower size={22} />
        </div>
        {localStations.length > 0 ? (
          <div className="st-public-observatory__local-list">
            {localStations.map((station) => (
              <a href={"/research/observatory/" + station.id} key={station.id}>
                <span><Telescope size={16} /></span>
                <span><strong>{station.name}</strong><small>{station.location_name || "Location not configured"}</small></span>
                <b>OPEN CONTROL ROOM <ArrowUpRight size={13} /></b>
              </a>
            ))}
          </div>
        ) : (
          <div className="st-public-observatory__local-empty">
            <BadgeCheck size={16} />
            <p>No personal observatory registered yet. Register your site and mount below to enable real hardware monitoring and control.</p>
          </div>
        )}
      </div>
    </section>
  );
}
