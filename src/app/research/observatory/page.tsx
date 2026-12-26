import { connection } from "next/server";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { ArrowUpRight, MapPin, RadioTower, Telescope } from "lucide-react";
import {
  DeviceRegistration,
  ObservatoryCreation,
} from "@/components/research/research-creation-forms";
import { PublicObservatoryNetwork } from "@/components/observatory/public-observatory-network";
import { SpaceTelescopeOperations } from "@/components/space/space-telescope-operations";
import { PlanetaryExplorer } from "@/components/observatory/planetary-explorer";

function formatCoordinate(value: number | null) {
  return value === null ? "—" : value.toFixed(5) + "°";
}

function formatTime(value: string | null) {
  if (!value) return "No heartbeat received";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid timestamp" : date.toLocaleString();
}

export default async function ObservatoryPage() {
  await connection();
  const supabase = await createClient();
  const [stationsResult, devicesResult] = await Promise.all([
    supabase
      .from("observatories")
      .select("id,name,location_name,latitude,longitude,elevation_m,description,created_at")
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("devices")
      .select("id,observatory_id,name,device_type,hardware_id,firmware_version,status,last_seen_at,connection_type")
      .order("updated_at", { ascending: false })
      .limit(100),
  ]);

  const stations = stationsResult.data ?? [];
  const devices = devicesResult.data ?? [];
  const online = devices.filter((device) => device.status === "online").length;
  const offline = devices.filter((device) => device.status === "offline").length;
  const errors = devices.filter((device) => device.status === "error").length;
  const maintenance = devices.filter((device) => device.status === "maintenance").length;
  const queryErrors = [
    stationsResult.error && "Observatory stations",
    devicesResult.error && "Device inventory",
  ].filter((value): value is string => Boolean(value));
  const stationById = new Map(stations.map((station) => [station.id, station.name]));

  return (
    <main className="st-observatory-page">
      <header className="st-observatory-hero">
        <span className="st-observatory-eyebrow">SKYTRACE / OBSERVATION / INSTRUMENTATION</span>
        <h1>Where science<br /><em>meets the sky.</em></h1>
        <p>
          Explore real planetary surfaces in 3D, inspect NASA spacecraft-derived maps,
          follow Hubble and Webb observations, and identify celestial targets using
          astronomical catalogues. Every view is labelled with its source and data type.
        </p>
        <div className="st-observatory-hero__footer">
          <span>OBSERVATORY NETWORK / LIVE PUBLIC SOURCES</span>
          <span>REAL PROVIDER FEEDS / NO GENERATED SPACE IMAGES</span>
        </div>
      </header>

      <PlanetaryExplorer />

      <SpaceTelescopeOperations variant="observatory" />

      <PublicObservatoryNetwork localStations={stations.map((station) => ({ id: station.id, name: station.name, location_name: station.location_name }))} />

      {queryErrors.length > 0 && (
        <p className="st-observatory-warning" role="status">
          Some records could not be loaded: {queryErrors.join(", ")}.
        </p>
      )}

      <section className="st-observatory-metrics">
        <div><strong>{stations.length}</strong><span>OBSERVATORY SITES</span></div>
        <div><strong>{devices.length}</strong><span>REGISTERED DEVICES</span></div>
        <div><strong>{online}</strong><span>REPORTED ONLINE</span></div>
        <div><strong>{offline + errors + maintenance}</strong><span>NOT ONLINE</span></div>
      </section>

      <section className="st-observatory-registrations" id="my-observatories">
        <div>
          <span className="st-observatory-eyebrow">03 / REGISTER YOUR OBSERVATORY</span>
          <h2>Register a site.<br /><em>Bring in your instruments.</em></h2>
          <p>Site registration records a location only. Device registration records equipment only; neither action establishes a live connection.</p>
        </div>
        <div className="st-observatory-forms">
          <ObservatoryCreation />
          <DeviceRegistration stations={stations.map((station) => ({ id: station.id, name: station.name }))} />
        </div>
      </section>

      <section className="st-observatory-sites">
        <div className="st-observatory-section-head">
          <div>
            <span className="st-observatory-eyebrow">04 / OBSERVING LOCATIONS</span>
            <h2>Your observing <em>sites.</em></h2>
          </div>
          <MapPin size={24} strokeWidth={1.2} />
        </div>

        {stationsResult.error ? (
          <p className="st-observatory-empty">Observatory records could not be retrieved. Check your database permissions and connection.</p>
        ) : stations.length === 0 ? (
          <p className="st-observatory-empty">No observing sites have been registered. Add a site above to begin organising physical observatory locations.</p>
        ) : (
          <div className="st-observatory-site-list">
            {stations.map((station, index) => {
              const stationDevices = devices.filter((device) => device.observatory_id === station.id);
              return (
                <article className="st-observatory-site-row" key={station.id}>
                  <span className="st-observatory-site-row__index">{String(index + 1).padStart(2, "0")}</span>
                  <div className="st-observatory-site-row__main">
                    <h3>{station.name}</h3>
                    <p>{station.location_name || "Location name not provided"}</p>
                    {station.description && <small>{station.description}</small>}
                    <div className="st-observatory-site-coordinates">
                      <span>LAT {formatCoordinate(station.latitude)}</span>
                      <span>LON {formatCoordinate(station.longitude)}</span>
                      <span>{station.elevation_m === null ? "ELEVATION —" : "ELEVATION " + station.elevation_m + " M"}</span>
                    </div>
                  </div>
                  <div className="st-observatory-site-row__devices">
                    <strong>{stationDevices.length}</strong>
                    <span>ASSIGNED DEVICES</span>
                    <Link href={"/research/observatory/" + station.id}>OPEN MY STATION CONTROLS <ArrowUpRight size={12} /></Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="st-observatory-devices">
        <div className="st-observatory-section-head">
          <div>
            <span className="st-observatory-eyebrow">05 / INSTRUMENT INVENTORY</span>
            <h2>The equipment <em>register.</em></h2>
            <p>Connection status is taken from stored device records and heartbeat timestamps.</p>
          </div>
          <Telescope size={25} strokeWidth={1.2} />
        </div>

        <div className="st-observatory-status-ribbon">
          <div><i className="status-online" /><span>ONLINE</span><strong>{online}</strong></div>
          <div><i className="status-offline" /><span>OFFLINE</span><strong>{offline}</strong></div>
          <div><i className="status-error" /><span>ERROR</span><strong>{errors}</strong></div>
          <div><i className="status-maintenance" /><span>MAINTENANCE</span><strong>{maintenance}</strong></div>
        </div>

        {devicesResult.error ? (
          <p className="st-observatory-empty">Device inventory could not be retrieved. Check your database connection and row-level permissions.</p>
        ) : devices.length === 0 ? (
          <p className="st-observatory-empty">No instruments are registered yet. Register a telescope, camera, mount, controller or sensor above. Each new device begins offline.</p>
        ) : (
          <div className="st-observatory-device-list">
            {devices.map((device) => (
              <article className="st-observatory-device-row" key={device.id}>
                <div className="st-observatory-device-icon"><RadioTower size={17} /></div>
                <div className="st-observatory-device-main">
                  <h3>{device.name}</h3>
                  <p>{device.device_type.replaceAll("_", " ")} · {device.connection_type}</p>
                  <small>{device.hardware_id || "Hardware ID not supplied"}{device.firmware_version ? " · FW " + device.firmware_version : ""}</small>
                </div>
                <div className="st-observatory-device-site">
                  <span>ASSIGNED SITE</span>
                  <strong>{device.observatory_id ? stationById.get(device.observatory_id) || "Station unavailable" : "Not assigned"}</strong>
                </div>
                <div className="st-observatory-device-state">
                  <span className={"st-observatory-state st-observatory-state--" + device.status}>
                    <i /> {device.status}
                  </span>
                  <small>{formatTime(device.last_seen_at)}</small>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <div className="st-observatory-note">
        <strong>YOUR CONNECTED INSTRUMENTS</strong>
        <p>
          Public feeds above are for genuine third-party viewing; they do not grant permission to
          steer those observatories. For a telescope you own or are authorised to operate, register
          its site and equipment below. Station controls can report real mount and camera status and
          issue supported slew, abort or park commands only after the local ASCOM Alpaca bridge and
          the actual instruments are connected. Registration alone does not mean a telescope is live.
        </p>
        <a href="/api/health" target="_blank" rel="noreferrer">Check database service health <ArrowUpRight size={13} /></a>
      </div>
    </main>
  );
}
