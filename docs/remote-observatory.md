# SKYTRACE Remote Observatory — first integration

This release adds a remote observing workspace backed by an observatory-side Python agent and the ASCOM Alpaca protocol.

## What this integration supports

- A station owner can register an agent from the station's Remote Observatory page.
- SKYTRACE generates a one-time 256-bit bearer token and stores only its SHA-256 hash.
- The agent polls SKYTRACE over outbound HTTPS. No inbound public port or browser-to-mount connection is required.
- Agent heartbeats report mount/camera connectivity, coordinates, park/tracking/slew state and driver capabilities.
- The operator can queue validated equatorial slews, abort-slew, park, single exposures and a repeating exposure preview.
- Camera frames are JPEG uploads to a private Supabase Storage bucket. The owner receives short-lived signed URLs.
- The browser refreshes agent state and the newest camera frame every five seconds.

This is an initial ASCOM Alpaca implementation. INDI support, continuous low-latency video, object-name resolution, automatic horizon modelling, weather interlocks and multi-operator scheduling are not implemented yet.

## Requirements

- Supabase project used by this SKYTRACE deployment.
- A server-side SUPABASE_SERVICE_ROLE_KEY environment variable. Never prefix it with NEXT_PUBLIC_ and never expose it to the browser.
- Python 3.10 or later on the computer physically connected to the telescope and camera.
- An ASCOM Alpaca endpoint reachable from that computer.
- ASCOM Alpaca-compatible telescope and camera drivers. The telescope and camera must be connected in their local driver/observatory software.

## 1. Apply the database migration

Run supabase/migrations/005_remote_observatory.sql in the Supabase SQL Editor. It creates the private agent registry, typed command queue, owner-read policies and private camera-frame bucket.

Set SUPABASE_SERVICE_ROLE_KEY in the SKYTRACE server deployment environment and restart/redeploy the server. Do not put this key in .env files that are committed to Git, in browser code, or in the agent computer.

## 2. Register the remote agent

1. Open Observatory Network.
2. Open the station you want to connect.
3. In Remote Observatory, register an ASCOM Alpaca agent.
4. Copy the credential when it is displayed. It is shown only once.
5. Store the token securely on the observatory computer.

## 3. Install the local agent

From the repository root on the observatory computer:

    cd observatory-agent
    python3 -m venv .venv
    source .venv/bin/activate
    pip install -r requirements.txt

Create an environment file outside the repository or use the operating system's service manager to provide:

    SKYTRACE_URL=https://YOUR-SKYTRACE-HOST
    SKYTRACE_AGENT_TOKEN=PASTE_THE_ONE_TIME_TOKEN
    ALPACA_URL=http://127.0.0.1:11111
    ALPACA_TELESCOPE_DEVICE=0
    ALPACA_CAMERA_DEVICE=0
    SKYTRACE_PREVIEW_INTERVAL=8

Run:

    python agent.py

ALPACA_URL is the local endpoint used by your Alpaca device server. Port 11111 is a common default, but verify the configured endpoint on the actual computer. Set device indexes to match your local Alpaca device list.

## 4. Operator workflow

- Wait for the agent heartbeat to report online.
- Confirm the mount and camera separately report connected.
- Use Start Live Preview for a sequence of real exposures. This is not a video stream; each new camera exposure replaces the previous private JPEG frame.
- Use Capture Single Frame for one exposure.
- For a slew, enter Right Ascension in hours and Declination in degrees. Confirm that the mount travel path is clear before queueing it.
- Abort Movement requests the mount driver's abort-slew method.
- Park Telescope requests the driver's park method.

## Safety and limitations

- Test first with the ASCOM telescope simulator and camera simulator, with no physical mount attached.
- The mount's physical limits, driver safety checks, local emergency stop and observatory operator remain authoritative.
- The UI requires an explicit clear-path acknowledgement before a slew. This is not a substitute for a horizon/meridian model, collision model, dome interlock, weather interlock or solar-safety system.
- The first release does not provide manual axis jog, unpark, sun pointing, dome movement or focuser movement.
- Keep the Alpaca endpoint on the private observatory LAN. Only the agent should communicate with it. Do not port-forward it to the internet.
- Revoke an agent by deleting its row from public.observatory_agents; the stored token hash then stops authenticating the agent.
- A camera frame is a still exposure, not a real-time video stream. The page displays its capture timestamp.

## Upstream protocol references

- ASCOM Alpaca API reference: https://ascom-standards.org/AlpacaDeveloper/ASCOMAlpacaAPIReference.html
- ASCOM Alpyca: https://ascom-standards.org/alpyca/
