#!/usr/bin/env python3
"""SKYTRACE Observatory Agent — ASCOM Alpaca bridge.

Runs on the observatory computer beside the local Alpaca endpoint. The agent
makes outbound HTTPS requests to SKYTRACE; never expose the mount's Alpaca
port directly to the public internet.
"""
from __future__ import annotations

import io
import os
import sys
import time
import logging
from typing import Any

import numpy as np
import requests
from PIL import Image

SKYTRACE_URL = os.environ["SKYTRACE_URL"].rstrip("/")
AGENT_TOKEN = os.environ["SKYTRACE_AGENT_TOKEN"]
ALPACA_URL = os.getenv("ALPACA_URL", "http://127.0.0.1:11111").rstrip("/")
TELESCOPE_DEVICE = int(os.getenv("ALPACA_TELESCOPE_DEVICE", "0"))
CAMERA_DEVICE = int(os.getenv("ALPACA_CAMERA_DEVICE", "0"))
CLIENT_ID = int(os.getenv("ALPACA_CLIENT_ID", "4242"))
PREVIEW_INTERVAL = max(3.0, float(os.getenv("SKYTRACE_PREVIEW_INTERVAL", "8")))
HTTP_TIMEOUT = 8
HEARTBEAT_INTERVAL = 4.0
COMMAND_INTERVAL = 1.5

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"),
                    format="%(asctime)s %(levelname)s %(message)s")
log = logging.getLogger("skytrace-agent")
session = requests.Session()
session.headers.update({"Authorization": "Bearer " + AGENT_TOKEN})


class AlpacaError(RuntimeError):
    pass


def alpaca_request(device_type: str, device_number: int, command: str,
                   method: str = "GET", **parameters: Any) -> Any:
    url = (f"{ALPACA_URL}/api/v1/{device_type}/{device_number}/"
           f"{command.lower()}")
    if method == "GET":
        response = requests.get(url, params=parameters, timeout=HTTP_TIMEOUT)
    else:
        payload = {
            "ClientID": CLIENT_ID,
            "ClientTransactionID": int(time.time() * 1000) % 2_000_000_000,
            **parameters,
        }
        response = requests.put(url, data=payload, timeout=HTTP_TIMEOUT)
    response.raise_for_status()
    data = response.json()
    if data.get("ErrorNumber", 0):
        raise AlpacaError(data.get("ErrorMessage") or "Alpaca device error")
    return data.get("Value")


def get_value(kind: str, index: int, property_name: str, default: Any = None) -> Any:
    try:
        return alpaca_request(kind, index, property_name)
    except Exception:
        return default


def device_connected(kind: str, index: int) -> bool:
    return get_value(kind, index, "connected", False) is True


def send_heartbeat(error: str | None = None) -> None:
    mount_connected = device_connected("telescope", TELESCOPE_DEVICE)
    camera_connected = device_connected("camera", CAMERA_DEVICE)
    state = {
        "mountAvailable": True,
        "cameraAvailable": True,
        "mountConnected": mount_connected,
        "cameraConnected": camera_connected,
        "abortSlewAvailable": True,
        "parkAvailable": True,
        "asynchronousSlewAvailable": True,
        "slewing": get_value("telescope", TELESCOPE_DEVICE, "slewing", False) is True,
        "atPark": get_value("telescope", TELESCOPE_DEVICE, "atpark", False) is True,
        "tracking": get_value("telescope", TELESCOPE_DEVICE, "tracking", False) is True,
        "rightAscension": get_value("telescope", TELESCOPE_DEVICE, "rightascension"),
        "declination": get_value("telescope", TELESCOPE_DEVICE, "declination"),
        "altitude": get_value("telescope", TELESCOPE_DEVICE, "altitude"),
        "azimuth": get_value("telescope", TELESCOPE_DEVICE, "azimuth"),
    }
    if error:
        state["error"] = error[:500]
    response = session.post(SKYTRACE_URL + "/api/observatory/agent/heartbeat",
                            json=state, timeout=HTTP_TIMEOUT)
    response.raise_for_status()


def capture_jpeg(duration_seconds: float) -> bytes:
    if not device_connected("camera", CAMERA_DEVICE):
        raise AlpacaError("Camera is not connected in the ASCOM Alpaca driver.")
    alpaca_request("camera", CAMERA_DEVICE, "startexposure", method="PUT",
                   Duration=duration_seconds, Light=True)
    deadline = time.monotonic() + duration_seconds + 90
    while time.monotonic() < deadline:
        if alpaca_request("camera", CAMERA_DEVICE, "imageready") is True:
            break
        time.sleep(0.5)
    else:
        raise AlpacaError("Camera exposure timed out while waiting for ImageReady.")

    image_value = alpaca_request("camera", CAMERA_DEVICE, "imagearray")
    pixels = np.asarray(image_value)
    if pixels.size == 0 or pixels.ndim not in (2, 3):
        raise AlpacaError("Camera returned an unsupported image array.")
    pixels = np.nan_to_num(pixels.astype(np.float32), nan=0.0, posinf=0.0, neginf=0.0)
    low, high = np.percentile(pixels, [1, 99.5])
    if high <= low:
        high = low + 1
    pixels = np.clip((pixels - low) * 255.0 / (high - low), 0, 255).astype(np.uint8)
    if pixels.ndim == 2:
        image = Image.fromarray(pixels, mode="L").convert("RGB")
    else:
        if pixels.shape[-1] not in (3, 4):
            raise AlpacaError("Camera color array must have 3 or 4 channels.")
        image = Image.fromarray(pixels).convert("RGB")
    output = io.BytesIO()
    image.save(output, format="JPEG", quality=88, optimize=True)
    return output.getvalue()


def upload_frame(jpeg: bytes) -> None:
    response = session.post(SKYTRACE_URL + "/api/observatory/agent/frame",
                            data=jpeg, headers={"Content-Type": "image/jpeg"},
                            timeout=30)
    response.raise_for_status()


def acknowledge(command_id: str, success: bool, message: str) -> None:
    response = session.post(
        SKYTRACE_URL + "/api/observatory/agent/commands/" + command_id,
        json={"success": success, "message": message},
        timeout=HTTP_TIMEOUT,
    )
    response.raise_for_status()


preview_active = False


def run_command(command: dict[str, Any]) -> None:
    global preview_active
    command_id = str(command["id"])
    kind = command.get("command_type")
    params = command.get("parameters") or {}
    try:
        if kind == "slew_equatorial":
            if not device_connected("telescope", TELESCOPE_DEVICE):
                raise AlpacaError("Mount is not connected in the ASCOM Alpaca driver.")
            if get_value("telescope", TELESCOPE_DEVICE, "atpark", False) is True:
                raise AlpacaError("Mount is parked. Unpark it at the observatory before slewing.")
            ra = float(params["rightAscension"])
            dec = float(params["declination"])
            if not (0 <= ra < 24 and -90 <= dec <= 90):
                raise AlpacaError("Coordinates are outside valid RA/Dec limits.")
            alpaca_request("telescope", TELESCOPE_DEVICE, "slewtocoordinatesasync",
                           method="PUT", RightAscension=ra, Declination=dec)
        elif kind == "abort_slew":
            alpaca_request("telescope", TELESCOPE_DEVICE, "abortslew", method="PUT")
        elif kind == "park":
            alpaca_request("telescope", TELESCOPE_DEVICE, "park", method="PUT")
        elif kind == "expose":
            upload_frame(capture_jpeg(float(params["durationSeconds"])))
        elif kind == "start_preview":
            preview_active = True
        elif kind == "stop_preview":
            preview_active = False
        else:
            raise AlpacaError("Unsupported command received by agent.")
        acknowledge(command_id, True, "Command accepted by the local ASCOM Alpaca driver.")
        log.info("Executed command %s (%s)", command_id, kind)
    except Exception as exc:
        log.exception("Command %s failed", command_id)
        try:
            acknowledge(command_id, False, str(exc))
        except Exception:
            log.exception("Could not acknowledge failed command %s", command_id)


def poll_commands() -> None:
    response = session.get(SKYTRACE_URL + "/api/observatory/agent/commands",
                           timeout=HTTP_TIMEOUT)
    response.raise_for_status()
    for command in response.json().get("commands", []):
        run_command(command)


def preview_tick(next_preview_at: float) -> float:
    if not preview_active or time.monotonic() < next_preview_at:
        return next_preview_at
    if not device_connected("camera", CAMERA_DEVICE):
        return time.monotonic() + PREVIEW_INTERVAL
    try:
        upload_frame(capture_jpeg(min(10.0, PREVIEW_INTERVAL)))
    except Exception:
        log.exception("Preview exposure failed")
    return time.monotonic() + PREVIEW_INTERVAL


def main() -> int:
    if len(AGENT_TOKEN) < 32:
        log.error("SKYTRACE_AGENT_TOKEN is missing or too short.")
        return 2
    log.info("Starting SKYTRACE remote observatory agent.")
    log.info("Alpaca endpoint: %s", ALPACA_URL)
    log.info("Telescope device index: %s; camera device index: %s",
             TELESCOPE_DEVICE, CAMERA_DEVICE)

    last_heartbeat = 0.0
    last_command_poll = 0.0
    next_preview_at = 0.0
    while True:
        now = time.monotonic()
        try:
            if now - last_heartbeat >= HEARTBEAT_INTERVAL:
                send_heartbeat()
                last_heartbeat = now
            if now - last_command_poll >= COMMAND_INTERVAL:
                poll_commands()
                last_command_poll = now
            next_preview_at = preview_tick(next_preview_at)
        except requests.RequestException as exc:
            log.warning("Network/agent service unavailable: %s", exc)
        except Exception:
            log.exception("Unexpected agent loop failure")
        time.sleep(0.25)


if __name__ == "__main__":
    sys.exit(main())
