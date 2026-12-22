"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft, ArrowUpRight, Camera, CircleStop, Copy, Crosshair,
  ExternalLink, Image as ImageIcon, LoaderCircle, LockKeyhole, RadioTower,
  ShieldCheck, Telescope, Wifi,
} from "lucide-react";

type Station = {
  id: string;
  name: string;
  location_name: string | null;
  latitude: number | null;
  longitude: number | null;
  elevation_m: number | null;
  timezone: string | null;
  description: string | null;
};

type Agent = {
  id: string;
  observatory_id: string;
  name: string;
  protocol: string;
  status: "online" | "offline" | "error";
  capabilities: Record<string, boolean>;
  mount_state: {
    connected?: boolean;
    cameraConnected?: boolean;
    slewing?: boolean;
    atPark?: boolean;
    tracking?: boolean;
    rightAscension?: number | null;
    declination?: number | null;
    altitude?: number | null;
    azimuth?: number | null;
  };
  latest_frame_at: string | null;
  last_seen_at: string | null;
  last_error: string | null;
  frameUrl?: string | null;
};

type Props = {
  station: Station;
  devices: Array<{ id: string; name: string; device_type: string; status: string; connection_type: string; hardware_id: string | null }>;
  initialAgents: Agent[];
  migrationMissing: boolean;
};

function formatCoordinate(value: number | null | undefined, suffix = "") {
  return typeof value === "number" && Number.isFinite(value) ? value.toFixed(3) + suffix : "—";
}

function formatTime(value: string | null | undefined) {
  if (!value) return "No report received";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Invalid timestamp" : date.toLocaleString();
}

export function RemoteObservatoryWorkspace({ station, devices, initialAgents, migrationMissing }: Props) {
  const [agents, setAgents] = useState<Agent[]>(initialAgents);
  const [selectedAgentId, setSelectedAgentId] = useState(initialAgents[0]?.id || "");
  const [agentName, setAgentName] = useState(station.name + " control agent");
  const [registering, setRegistering] = useState(false);
  const [oneTimeToken, setOneTimeToken] = useState("");
  const [tokenCopied, setTokenCopied] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busyCommand, setBusyCommand] = useState("");
  const [rightAscension, setRightAscension] = useState("12.000");
  const [declination, setDeclination] = useState("20.000");
  const [durationSeconds, setDurationSeconds] = useState("5");
  const [operatorConfirmed, setOperatorConfirmed] = useState(false);
  const [previewEnabled, setPreviewEnabled] = useState(false);

  const selectedAgent = useMemo(
    () => agents.find((agent) => agent.id === selectedAgentId) || null,
    [agents, selectedAgentId]
  );

  const refreshAgents = useCallback(async () => {
    if (!selectedAgentId) return;
    try {
      const response = await fetch("/api/observatory/agents?agentId=" + encodeURIComponent(selectedAgentId), { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not refresh agent status.");
      const updated = (payload.agents || []) as Agent[];
      if (updated.length) {
        setAgents((current) => current.map((agent) => agent.id === updated[0].id ? updated[0] : agent));
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Status refresh failed.");
    }
  }, [selectedAgentId]);

  useEffect(() => {
    if (!selectedAgentId) return;
    const initialRefresh = window.setTimeout(() => { void refreshAgents(); }, 0);
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshAgents();
    }, 5000);
    return () => {
      window.clearTimeout(initialRefresh);
      window.clearInterval(interval);
    };
  }, [selectedAgentId, refreshAgents]);

  async function registerAgent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setRegistering(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/observatory/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ observatoryId: station.id, name: agentName, protocol: "alpaca" }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not register agent.");
      setOneTimeToken(payload.token);
      setAgents((current) => [payload.agent, ...current]);
      setSelectedAgentId(payload.agent.id);
      setPreviewEnabled(false);
      setMessage("Agent registered. Copy its token now; SKYTRACE will not display it again.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Agent registration failed.");
    } finally {
      setRegistering(false);
    }
  }

  async function copyToken() {
    if (!oneTimeToken) return;
    try {
      await navigator.clipboard.writeText(oneTimeToken);
      setTokenCopied(true);
    } catch {
      setError("Clipboard access was blocked. Select and copy the token manually.");
    }
  }

  async function sendCommand(commandType: string, values: Record<string, unknown> = {}) {
    if (!selectedAgent) return;
    setBusyCommand(commandType);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/observatory/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentId: selectedAgent.id, commandType, ...values }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "The command could not be queued.");
      setMessage("Command queued. The observatory agent must be online to execute it.");
      window.setTimeout(() => void refreshAgents(), 1200);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Command failed.");
    } finally {
      setBusyCommand("");
    }
  }

  function submitSlew(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendCommand("slew_equatorial", {
      rightAscension: Number(rightAscension),
      declination: Number(declination),
      operatorConfirmed,
    });
  }

  const connected = selectedAgent?.status === "online" && selectedAgent.mount_state?.connected === true;
  const cameraConnected = selectedAgent?.status === "online" && selectedAgent.mount_state?.cameraConnected === true;

  return (
    <main className="st-remote-observatory">
      <div className="st-remote-back"><Link href="/research/observatory"><ArrowLeft size={14} /> OBSERVATORY NETWORK</Link><span>REMOTE OBSERVATORY / {station.name.toUpperCase()}</span></div>
      <header className="st-remote-hero">
        <span>SKYTRACE / REMOTE OBSERVING / STATION CONTROL</span>
        <h1>Look deeper.<br /><em>From anywhere.</em></h1>
        <p>Connect an observatory-side agent to a supported telescope mount and camera. View the latest camera frames, inspect pointing state and issue carefully validated observing commands.</p>
        <div className="st-remote-hero__meta">
          <span><Telescope size={13} /> {station.name}</span>
          <span><Wifi size={13} /> OUTBOUND AGENT LINK</span>
          <span><LockKeyhole size={13} /> OWNER AUTHENTICATED</span>
        </div>
      </header>

      {migrationMissing && (
        <div className="st-remote-alert is-warning">
          <strong>REMOTE OBSERVATORY DATABASE NOT READY</strong>
          <p>Apply <code>supabase/migrations/005_remote_observatory.sql</code> in the Supabase SQL Editor, then refresh this page.</p>
        </div>
      )}
      {error && <div className="st-remote-alert is-error" role="alert">{error}</div>}
      {message && <div className="st-remote-alert is-success" role="status">{message}</div>}

      <section className="st-remote-station-strip">
        <div><span>OBSERVING SITE</span><strong>{station.location_name || "Location not supplied"}</strong></div>
        <div><span>LATITUDE / LONGITUDE</span><strong>{formatCoordinate(station.latitude, "°")} / {formatCoordinate(station.longitude, "°")}</strong></div>
        <div><span>TIMEZONE</span><strong>{station.timezone || "Not configured"}</strong></div>
        <div><span>REGISTERED INSTRUMENTS</span><strong>{devices.length}</strong></div>
      </section>

      <section className="st-remote-connect">
        <div className="st-remote-section-heading">
          <div><span>01 / OBSERVATORY AGENT</span><h2>Connect the <em>observatory.</em></h2></div>
          <RadioTower size={23} />
        </div>
        {agents.length > 0 && (
          <div className="st-remote-agent-picker">
            <label htmlFor="remote-agent-select">CONTROL AGENT</label>
            <select id="remote-agent-select" value={selectedAgentId} onChange={(event) => setSelectedAgentId(event.target.value)}>
              {agents.map((agent) => <option value={agent.id} key={agent.id}>{agent.name} · {agent.status}</option>)}
            </select>
            <span className={"st-remote-status-dot is-" + (selectedAgent?.status || "offline")} />
            <strong>{selectedAgent?.status || "no agent"}</strong>
          </div>
        )}
        {!migrationMissing && (
          <form className="st-remote-register" onSubmit={registerAgent}>
            <label><span>AGENT NAME</span><input value={agentName} onChange={(event) => setAgentName(event.target.value)} maxLength={100} required /></label>
            <div className="st-remote-register__protocol"><span>PROTOCOL</span><strong>ASCOM ALPACA</strong><small>First supported integration</small></div>
            <button type="submit" disabled={registering || !agentName.trim()}>{registering ? <LoaderCircle className="st-remote-spin" size={14} /> : <ArrowUpRight size={14} />} REGISTER AGENT</button>
          </form>
        )}
        {oneTimeToken && (
          <div className="st-remote-token">
            <div><LockKeyhole size={18} /><div><strong>One-time agent credential</strong><p>Copy this into the agent computer&apos;s environment file. It is stored only as a SHA-256 hash in SKYTRACE.</p></div></div>
            <code>{oneTimeToken}</code>
            <button type="button" onClick={copyToken}><Copy size={13} /> {tokenCopied ? "COPIED" : "COPY TOKEN"}</button>
          </div>
        )}
        {selectedAgent && (
          <div className="st-remote-agent-facts">
            <div><span>LAST AGENT HEARTBEAT</span><strong>{formatTime(selectedAgent.last_seen_at)}</strong></div>
            <div><span>AGENT PROTOCOL</span><strong>{selectedAgent.protocol.toUpperCase()}</strong></div>
            <div><span>LAST ERROR</span><strong>{selectedAgent.last_error || "None reported"}</strong></div>
          </div>
        )}
      </section>

      {selectedAgent && (
        <>
          <section className="st-remote-viewer">
            <div className="st-remote-section-heading">
              <div><span>02 / CAMERA OBSERVATION</span><h2>The live <em>view.</em></h2></div>
              <span className="st-remote-refresh-label"><i /> REFRESHES EVERY 5 SEC</span>
            </div>
            <div className="st-remote-camera-layout">
              <div className="st-remote-camera-frame">
                {selectedAgent.frameUrl ? (
                  <Image
                    src={selectedAgent.frameUrl + (selectedAgent.frameUrl.includes("?") ? "&" : "?") + "frame=" + encodeURIComponent(selectedAgent.latest_frame_at || "")}
                    alt="Latest frame captured by the connected observatory camera"
                    width={1600}
                    height={1000}
                    unoptimized
                  />
                ) : (
                  <div className="st-remote-camera-empty"><ImageIcon size={37} /><strong>NO CAMERA FRAME RECEIVED</strong><p>Connect an ASCOM Alpaca camera and start preview to receive real captured exposures here.</p></div>
                )}
                <div className="st-remote-camera-overlay"><span><i /> {cameraConnected ? "CAMERA CONNECTED" : "CAMERA NOT CONNECTED"}</span><span>{formatTime(selectedAgent.latest_frame_at)}</span></div>
              </div>
              <aside className="st-remote-camera-side">
                <div><span>CAMERA LINK</span><strong className={cameraConnected ? "is-positive" : ""}>{cameraConnected ? "CONNECTED" : "NOT CONNECTED"}</strong></div>
                <div><span>LAST EXPOSURE</span><strong>{formatTime(selectedAgent.latest_frame_at)}</strong></div>
                <div><span>FRAME DELIVERY</span><strong>PRIVATE JPEG SNAPSHOTS</strong></div>
                <button type="button" disabled={!cameraConnected || Boolean(busyCommand)} onClick={() => {
                  const next = !previewEnabled;
                  setPreviewEnabled(next);
                  void sendCommand(next ? "start_preview" : "stop_preview");
                }}>
                  {busyCommand === "start_preview" || busyCommand === "stop_preview" ? <LoaderCircle className="st-remote-spin" size={14} /> : <Camera size={14} />}
                  {previewEnabled ? "STOP PREVIEW" : "START LIVE PREVIEW"}
                </button>
                <button type="button" className="is-secondary" disabled={!cameraConnected || Boolean(busyCommand)} onClick={() => void sendCommand("expose", { durationSeconds: Number(durationSeconds) })}>
                  <ImageIcon size={14} /> CAPTURE SINGLE FRAME
                </button>
                <label><span>EXPOSURE (SECONDS)</span><input type="number" min="0.1" max="120" step="0.1" value={durationSeconds} onChange={(event) => setDurationSeconds(event.target.value)} /></label>
                <small>Preview is a sequence of real exposures, not a video stream. Exposure duration and camera cooling depend on the connected camera.</small>
              </aside>
            </div>
          </section>

          <section className="st-remote-control">
            <div className="st-remote-section-heading">
              <div><span>03 / TELESCOPE MOUNT</span><h2>Choose where to <em>look.</em></h2></div>
              <Crosshair size={23} />
            </div>
            <div className="st-remote-mount-status">
              <div><span>MOUNT</span><strong className={connected ? "is-positive" : ""}>{connected ? "CONNECTED" : "NOT CONNECTED"}</strong></div>
              <div><span>RIGHT ASCENSION</span><strong>{formatCoordinate(selectedAgent.mount_state?.rightAscension, " h")}</strong></div>
              <div><span>DECLINATION</span><strong>{formatCoordinate(selectedAgent.mount_state?.declination, "°")}</strong></div>
              <div><span>ALTITUDE / AZIMUTH</span><strong>{formatCoordinate(selectedAgent.mount_state?.altitude, "°")} / {formatCoordinate(selectedAgent.mount_state?.azimuth, "°")}</strong></div>
              <div><span>TRACKING</span><strong>{selectedAgent.mount_state?.tracking ? "ON" : "OFF"}</strong></div>
              <div><span>MOTION</span><strong>{selectedAgent.mount_state?.slewing ? "SLEWING" : selectedAgent.mount_state?.atPark ? "PARKED" : "IDLE / UNKNOWN"}</strong></div>
            </div>
            <div className="st-remote-command-grid">
              <form className="st-remote-slew-form" onSubmit={submitSlew}>
                <h3>Point to celestial coordinates</h3>
                <p>Enter equatorial coordinates in hours and degrees. Verify the coordinate convention used by the configured mount driver before the first movement.</p>
                <div className="st-remote-coordinate-fields">
                  <label><span>RIGHT ASCENSION (HOURS)</span><input type="number" min="0" max="23.999999" step="0.001" value={rightAscension} onChange={(event) => setRightAscension(event.target.value)} required /></label>
                  <label><span>DECLINATION (DEGREES)</span><input type="number" min="-90" max="90" step="0.001" value={declination} onChange={(event) => setDeclination(event.target.value)} required /></label>
                </div>
                <label className="st-remote-confirm"><input type="checkbox" checked={operatorConfirmed} onChange={(event) => setOperatorConfirmed(event.target.checked)} /><span>I have verified the mount’s travel path is clear, the telescope is safe to move, and no person or equipment is in its path.</span></label>
                <button type="submit" disabled={!connected || !operatorConfirmed || Boolean(busyCommand)}>{busyCommand === "slew_equatorial" ? <LoaderCircle className="st-remote-spin" size={14} /> : <Crosshair size={14} />} SLEW TO COORDINATES</button>
              </form>
              <div className="st-remote-safety-actions">
                <h3>Mount safety actions</h3>
                <p>These commands are passed to the mount driver. Use park after the observing session and abort if movement needs to stop.</p>
                <button type="button" disabled={!connected || Boolean(busyCommand)} onClick={() => void sendCommand("abort_slew")}><CircleStop size={14} /> ABORT MOVEMENT</button>
                <button type="button" className="is-secondary" disabled={!connected || Boolean(busyCommand)} onClick={() => {
                  if (window.confirm("Park the telescope now? Ensure no exposure or equipment operation is in progress.")) void sendCommand("park");
                }}><Telescope size={14} /> PARK TELESCOPE</button>
                <div className="st-remote-safety-note"><ShieldCheck size={15} /><span>Movement requires an online agent, a connected mount and explicit operator acknowledgement. The physical mount’s own limits and interlocks remain authoritative.</span></div>
              </div>
            </div>
          </section>
        </>
      )}

      <section className="st-remote-setup">
        <div className="st-remote-section-heading">
          <div><span>04 / LOCAL COMPUTER SETUP</span><h2>Install the <em>observatory agent.</em></h2></div>
          <ExternalLink size={21} />
        </div>
        {oneTimeToken ? (
          <ol>
            <li>On the observatory computer, install Python 3.10+ and the Alpaca-compatible ASCOM driver or Alpaca server for the mount and camera.</li>
            <li>Download <code>agent.py</code> from <a href="https://github.com/alladishailendra/skytraceee/blob/redesign/observatory-console/observatory-agent/agent.py" target="_blank" rel="noreferrer">the SKYTRACE repository <ArrowUpRight size={11} /></a>.</li>
            <li>Set SKYTRACE_URL, SKYTRACE_AGENT_TOKEN, ALPACA_URL and device indexes on the observatory computer. Keep the token private.</li>
            <li>Run <code>python agent.py</code>. The agent connects outward to SKYTRACE; do not expose the local Alpaca port to the public internet.</li>
          </ol>
        ) : (
          <p>Register an agent above to create a one-time credential and reveal the setup steps. The agent runs on the same local network as your mount and camera and makes an outbound HTTPS connection to SKYTRACE.</p>
        )}
        <div className="st-remote-setup-links">
          <a href="https://ascom-standards.org/AlpacaDeveloper/ASCOMAlpacaAPIReference.html" target="_blank" rel="noreferrer">ASCOM Alpaca API <ArrowUpRight size={12} /></a>
          <a href="https://ascom-standards.org/alpyca/" target="_blank" rel="noreferrer">Alpyca documentation <ArrowUpRight size={12} /></a>
        </div>
      </section>

      <footer className="st-remote-footnote">
        <ShieldCheck size={15} />
        <p>SKYTRACE queues only typed, validated commands. Agent credentials are stored as hashes, camera frames are private, and remote control is disabled until an owner registers an agent and it reports a real connected mount. A browser or server status indicator is not proof that a telescope has physically moved.</p>
      </footer>
    </main>
  );
}
