"use client";

import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarClock,
  Camera,
  ExternalLink,
  Globe2,
  RadioTower,
  Satellite,
  Telescope,
  Video,
} from "lucide-react";

const FEEDS = [
  {
    id: "cfht-west",
    name: "CFHT–Asahi StarCam",
    location: "Maunakea, Hawai‘i · Western sky",
    kind: "24/7 all-sky camera",
    availability: "Continuous public feed",
    description:
      "A real 4K camera looking across the western sky and the Maunakea observatory summit. This is a sky-camera view, not the image coming through a telescope. Clouds, weather or provider maintenance can interrupt visibility.",
    embedUrl: "https://www.youtube-nocookie.com/embed/Q3UhCgsWDw8?rel=0",
    sourceUrl: "https://www.cfht.hawaii.edu/en/gallery/starcam.php",
    sourceLabel: "CFHT official feed",
  },
  {
    id: "subaru-east",
    name: "Subaru–Asahi StarCam",
    location: "Maunakea, Hawai‘i · Eastern sky",
    kind: "24/7 all-sky camera",
    availability: "Continuous public feed",
    description:
      "The east-facing companion view from the Subaru Telescope site. It shows the real sky above Maunakea, including weather, twilight, satellites and meteor activity. It is not a steerable science-telescope camera.",
    embedUrl: "https://www.youtube-nocookie.com/embed/live_stream?channel=UCiN7OwV8g8dMm_E0xphBVig",
    sourceUrl: "https://www.naoj.org/PIO/LiveCam/cam_redirect.html",
    sourceLabel: "NAOJ official feed",
  },
  {
    id: "virtual-telescope",
    name: "Virtual Telescope Project",
    location: "Bellatrix Observatory · Italy",
    kind: "Robotic telescope broadcasts",
    availability: "Scheduled public events",
    description:
      "Real observations from robotic telescopes, broadcast during announced public sessions. The free feed is event-based, so there may be no live telescope image between events. Personal telescope time is a separate service.",
    embedUrl: "https://www.youtube-nocookie.com/embed/live_stream?channel=UCbnPQoG4Oakfz7EW5D8E2ig",
    sourceUrl: "https://www.virtualtelescope.eu/webtv/",
    sourceLabel: "WebTV and event schedule",
  },
  {
    id: "skieslive",
    name: "SkiesLIVE Observatory",
    location: "Missouri, United States",
    kind: "Ground-based telescope view",
    availability: "When clear and on air",
    description:
      "A genuine telescope feed from an independent observatory, available when its sky is clear and the team is broadcasting. The provider also publishes its own sky conditions and site-sensor readings.",
    embedUrl: null,
    sourceUrl: "https://live.skieslive.com/",
    sourceLabel: "Open telescope player",
  },
] as const;

type FeedId = (typeof FEEDS)[number]["id"];

export function PublicObservatoryNetwork() {
  const [activeFeedId, setActiveFeedId] = useState<FeedId>("cfht-west");
  const activeFeed = FEEDS.find((feed) => feed.id === activeFeedId) ?? FEEDS[0];

  return (
    <section className="st-public-observatory" aria-labelledby="st-public-observatory-title">
      <div className="st-public-observatory__heading">
        <div>
          <span className="st-observatory-eyebrow">01 / PUBLIC OBSERVATORY NETWORK</span>
          <h2 id="st-public-observatory-title">Look through the <em>real sky.</em></h2>
          <p>
            Open public observatory feeds, follow real telescope broadcasts and reach remote
            observing services. Every view below comes from its named provider.
          </p>
        </div>
        <div className="st-public-observatory__source-mark">
          <RadioTower size={17} />
          <span>EXTERNAL LIVE SOURCES</span>
        </div>
      </div>

      <div className="st-public-observatory__viewer">
        <div className="st-public-observatory__screen-column">
          <div className="st-public-observatory__screen-top">
            <div>
              <span className="st-public-observatory__screen-kicker">SELECTED PUBLIC FEED</span>
              <h3>{activeFeed.name}</h3>
              <p>{activeFeed.location}</p>
            </div>
            <span className="st-public-observatory__availability">
              <i /> {activeFeed.availability}
            </span>
          </div>

          <div className="st-public-observatory__player">
            {activeFeed.embedUrl ? (
              <iframe
                key={activeFeed.id}
                src={activeFeed.embedUrl}
                title={activeFeed.name + " public live feed"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            ) : (
              <div className="st-public-observatory__external-player">
                <Telescope size={34} />
                <strong>OPEN THE PROVIDER&apos;S LIVE TELESCOPE</strong>
                <p>
                  This observatory publishes its live player on a separate page. Open that
                  player to see the telescope feed and its current site conditions.
                </p>
                <a href={activeFeed.sourceUrl} target="_blank" rel="noreferrer">
                  OPEN LIVE PLAYER <ArrowUpRight size={14} />
                </a>
              </div>
            )}
          </div>

          <div className="st-public-observatory__screen-bottom">
            <span><Video size={13} /> {activeFeed.kind}</span>
            <a href={activeFeed.sourceUrl} target="_blank" rel="noreferrer">
              {activeFeed.sourceLabel} <ExternalLink size={12} />
            </a>
          </div>
          <p className="st-public-observatory__feed-description">{activeFeed.description}</p>
        </div>

        <aside className="st-public-observatory__feed-list" aria-label="Choose a public observatory feed">
          <div className="st-public-observatory__feed-list-head">
            <span>AVAILABLE FEEDS</span>
            <small>{FEEDS.length.toString().padStart(2, "0")} SOURCES</small>
          </div>
          {FEEDS.map((feed, index) => (
            <button
              className={"st-public-observatory__feed-option" + (feed.id === activeFeedId ? " is-active" : "")}
              key={feed.id}
              type="button"
              onClick={() => setActiveFeedId(feed.id)}
              aria-pressed={feed.id === activeFeedId}
            >
              <span className="st-public-observatory__feed-index">{String(index + 1).padStart(2, "0")}</span>
              <span className="st-public-observatory__feed-copy">
                <strong>{feed.name}</strong>
                <small>{feed.kind}</small>
                <small>{feed.availability}</small>
              </span>
              <ArrowUpRight size={14} />
            </button>
          ))}
          <div className="st-public-observatory__provider-note">
            <Activity size={15} />
            <p>
              Availability belongs to the source observatory. A player may be paused by
              weather, daylight, maintenance or its broadcast schedule; SKYTRACE does not
              invent an online status.
            </p>
          </div>
        </aside>
      </div>

      <div className="st-public-observatory__subsection">
        <div className="st-public-observatory__subheading">
          <div>
            <span className="st-observatory-eyebrow">02 / REMOTE OBSERVING ACCESS</span>
            <h3>Use a telescope, not just a stream.</h3>
            <p>These services let eligible users request or control observations on real instruments.</p>
          </div>
          <Telescope size={23} />
        </div>
        <div className="st-public-observatory__access-grid">
          <article className="st-public-observatory__access-card">
            <span className="st-public-observatory__access-icon"><Telescope size={17} /></span>
            <span className="st-public-observatory__access-type">FREE PUBLIC REMOTE OBSERVING</span>
            <h4>Harvard–Smithsonian MicroObservatory</h4>
            <p>
              Choose a target, exposure time and filters through its telescope-control
              interface. Images are returned later—usually the next day or within 48 hours,
              not as an instant live video.
            </p>
            <a href="https://mo-www.cfa.harvard.edu/OWN/" target="_blank" rel="noreferrer">
              CONTROL A TELESCOPE <ArrowUpRight size={13} />
            </a>
          </article>

          <article className="st-public-observatory__access-card">
            <span className="st-public-observatory__access-icon"><Globe2 size={17} /></span>
            <span className="st-public-observatory__access-type">FREE EDUCATION ACCESS</span>
            <h4>The Schools&apos; Observatory</h4>
            <p>
              Registered students and educators can access a network of more than 25
              robotic telescopes, including Liverpool Telescope and Las Cumbres facilities.
              Account and education eligibility rules apply.
            </p>
            <a href="https://www.schoolsobservatory.org/register" target="_blank" rel="noreferrer">
              CHECK ACCESS AND REGISTER <ArrowUpRight size={13} />
            </a>
          </article>

          <article className="st-public-observatory__access-card">
            <span className="st-public-observatory__access-icon"><CalendarClock size={17} /></span>
            <span className="st-public-observatory__access-type">FREE SCHEDULED BROADCASTS</span>
            <h4>Virtual Telescope Project</h4>
            <p>
              Join announced public observing sessions with real robotic telescopes and
              astronomer commentary. Public broadcasts are free; personal telescope time
              is separate and may be paid.
            </p>
            <a href="https://www.virtualtelescope.eu/upcoming-events/" target="_blank" rel="noreferrer">
              VIEW UPCOMING EVENTS <ArrowUpRight size={13} />
            </a>
          </article>
        </div>
      </div>

      <div className="st-public-observatory__mission">
        <div className="st-public-observatory__mission-heading">
          <span className="st-observatory-eyebrow">03 / SPACE TELESCOPE MONITORING</span>
          <h3>Follow what Hubble and Webb are observing.</h3>
          <p>
            Official mission schedules show current and upcoming targets, instruments,
            observation windows and status. These are mission updates—not live camera images.
          </p>
        </div>
        <div className="st-public-observatory__mission-links">
          <a href="https://spacetelescopelive.org/hubble" target="_blank" rel="noreferrer">
            <Satellite size={18} />
            <span><strong>Hubble Space Telescope</strong><small>Current and scheduled observations</small></span>
            <ArrowUpRight size={14} />
          </a>
          <a href="https://spacetelescopelive.org/webb" target="_blank" rel="noreferrer">
            <Satellite size={18} />
            <span><strong>James Webb Space Telescope</strong><small>Current and scheduled observations</small></span>
            <ArrowUpRight size={14} />
          </a>
        </div>
      </div>

      <div className="st-public-observatory__truth-note">
        <Camera size={16} />
        <p>
          <strong>Real-data policy.</strong> Live views are embedded from the named providers.
          Remote telescope movement is available only through a provider&apos;s own authorised
          controls or a connected telescope you own or operate. SKYTRACE will not simulate
          telescope movement, invent feed availability or substitute AI-generated space imagery.
        </p>
      </div>
    </section>
  );
}
