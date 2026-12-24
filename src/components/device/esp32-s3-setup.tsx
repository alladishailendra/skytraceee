"use client";

import { Cpu, Cable, Download, ShieldCheck, TerminalSquare } from "lucide-react";

const firmwareUrl = "https://raw.githubusercontent.com/alladishailendra/skytraceee/redesign/observatory-console/firmware/skytrace-esp32s3/skytrace-esp32s3.ino";

export function Esp32S3Setup() {
  return (
    <section className="mx-auto mb-8 w-full max-w-7xl rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-5 text-slate-100 shadow-[0_20px_70px_rgba(8,145,178,0.08)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-cyan-300">
            <Cpu size={15} /> ESP32-S3 FAMILY · GENERIC SERIAL
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Connect an ESP32-S3 <span className="text-cyan-300">development board.</span></h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            SKYTRACE uses one board-independent JSON serial protocol for ESP32-S3 development boards.
            The same starter sketch works across the S3 family when the board exposes a working USB CDC
            or USB-to-UART serial interface.
          </p>
        </div>
        <a href={firmwareUrl} download="skytrace-esp32s3.ino" className="inline-flex items-center gap-2 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-4 py-2.5 text-xs font-semibold tracking-wide text-cyan-200 transition hover:bg-cyan-300/20">
          <Download size={15} /> DOWNLOAD UNIVERSAL S3 FIRMWARE
        </a>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">01 · REGISTER</span>
          <h3 className="mt-2 text-sm font-semibold">Register your controller</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">In Observatory Network, create one device record using this firmware identity:</p>
          <code className="mt-3 block break-all rounded-md bg-black/40 px-3 py-2 text-xs text-cyan-200">SKYTRACE-ESP32S3-01</code>
        </article>
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">02 · FLASH</span>
          <h3 className="mt-2 text-sm font-semibold">Choose your board variant</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">In Arduino IDE, select the exact ESP32-S3 board if listed; otherwise use ESP32S3 Dev Module when supported by the board maker.</p>
          <p className="mt-3 text-xs text-slate-300">Native USB boards need USB CDC On Boot enabled. Boards with a USB-to-UART bridge use their UART port. Menu names can vary by board and core version.</p>
        </article>
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">03 · CONNECT</span>
          <h3 className="mt-2 text-sm font-semibold">Open the hardware link</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">Select the registered S3, keep 115200 baud and choose the serial port exposed by your board.</p>
          <p className="mt-3 flex items-center gap-2 text-xs text-emerald-300"><Cable size={13} /> Wait for DEVICE RESPONDING.</p>
        </article>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
        <ShieldCheck size={17} className="mt-0.5 shrink-0 text-amber-200" />
        <p className="text-xs leading-5 text-slate-300">
          <strong className="text-amber-100">Compatibility boundary:</strong> the protocol and sketch avoid
          board-specific GPIO assignments and are intended for ESP32-S3 boards using the Espressif Arduino
          core. A board still needs a data-capable USB connector and a supported serial path; camera connectors,
          PSRAM, flash size and pin layouts differ by model. This first firmware reports identity, heartbeat
          and diagnostics only. It does not claim to operate motors or cameras.
        </p>
      </div>
      <a href="https://github.com/alladishailendra/skytraceee/blob/redesign/observatory-console/docs/esp32-s3-quickstart.md" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-cyan-200 hover:text-white">
        <TerminalSquare size={14} /> OPEN UNIVERSAL ESP32-S3 SETUP NOTES
      </a>
    </section>
  );
}
