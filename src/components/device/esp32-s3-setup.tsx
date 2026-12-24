"use client";

import { Cpu, Cable, Download, ShieldCheck, TerminalSquare } from "lucide-react";

const firmwareUrl = "https://raw.githubusercontent.com/alladishailendra/skytraceee/redesign/observatory-console/firmware/skytrace-esp32s3/skytrace-esp32s3.ino";

export function Esp32S3Setup() {
  return (
    <section className="mx-auto mb-8 w-full max-w-7xl rounded-2xl border border-cyan-400/20 bg-slate-950/70 p-5 text-slate-100 shadow-[0_20px_70px_rgba(8,145,178,0.08)] sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-[0.22em] text-cyan-300">
            <Cpu size={15} /> ESP32-S3 · FIRST HARDWARE TARGET
          </div>
          <h2 className="text-2xl font-semibold tracking-tight">Bring your ESP32-S3 <span className="text-cyan-300">online.</span></h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Connect the board directly to this computer over USB. SKYTRACE will identify its firmware,
            confirm the live heartbeat and unlock only the commands the firmware really supports.
          </p>
        </div>
        <a href={firmwareUrl} download="skytrace-esp32s3.ino" className="inline-flex items-center gap-2 rounded-lg border border-cyan-300/30 bg-cyan-300/10 px-4 py-2.5 text-xs font-semibold tracking-wide text-cyan-200 transition hover:bg-cyan-300/20">
          <Download size={15} /> DOWNLOAD S3 FIRMWARE
        </a>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-3">
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">01 · REGISTER</span>
          <h3 className="mt-2 text-sm font-semibold">Create the S3 device record</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">In Observatory Network, register your controller and set this exact hardware ID:</p>
          <code className="mt-3 block break-all rounded-md bg-black/40 px-3 py-2 text-xs text-cyan-200">SKYTRACE-ESP32S3-01</code>
        </article>
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">02 · FLASH</span>
          <h3 className="mt-2 text-sm font-semibold">Upload the starter firmware</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">Open the downloaded sketch in Arduino IDE. Select an ESP32-S3 board, the correct USB port and 115200 baud.</p>
          <p className="mt-3 text-xs text-slate-300">For native USB: enable <strong>USB CDC On Boot</strong>. For a USB-to-UART connector, use the board maker&apos;s UART upload/monitor settings.</p>
        </article>
        <article className="rounded-xl border border-white/10 bg-white/[0.035] p-4">
          <span className="text-[10px] font-semibold tracking-[0.18em] text-cyan-300">03 · CONNECT</span>
          <h3 className="mt-2 text-sm font-semibold">Open the hardware link</h3>
          <p className="mt-1 text-xs leading-5 text-slate-400">Return to Hardware Link Configuration below, select the registered S3, keep 115200 baud and choose its serial port.</p>
          <p className="mt-3 flex items-center gap-2 text-xs text-emerald-300"><Cable size={13} /> Wait for DEVICE RESPONDING.</p>
        </article>
      </div>

      <div className="mt-4 flex flex-wrap items-start gap-3 rounded-xl border border-amber-300/15 bg-amber-300/[0.045] p-4">
        <ShieldCheck size={17} className="mt-0.5 shrink-0 text-amber-200" />
        <p className="text-xs leading-5 text-slate-300">
          <strong className="text-amber-100">Honest first connection:</strong> this firmware reports identity,
          heartbeat and controller diagnostics. It does not invent sensor values or move telescope motors.
          We will add each sensor, camera and mount function only after its hardware and driver are connected
          and tested. Use desktop Chrome or Edge over HTTPS (or localhost).
        </p>
      </div>
      <a href="https://github.com/alladishailendra/skytraceee/blob/redesign/observatory-console/docs/esp32-s3-quickstart.md" target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-xs font-semibold tracking-wide text-cyan-200 hover:text-white">
        <TerminalSquare size={14} /> OPEN ESP32-S3 WIRING AND SETUP NOTES
      </a>
    </section>
  );
}
