"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Aperture, UserRound, ShieldCheck, Bell, SlidersHorizontal,
  Telescope, Database, LockKeyhole, LogOut, Save, Loader2,
  Check, ChevronRight, Mail, Globe2, Monitor, Download,
  Fingerprint, AlertCircle
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import PasskeyManager from "@/components/auth/passkey-manager";
import { SKYTRACE_TAB_SESSION } from "@/components/auth/tab-session-gate";

type Section =
  | "profile"
  | "security"
  | "preferences"
  | "notifications"
  | "observatory"
  | "privacy";

const navigation: {
  group: string;
  items: { id: Section; label: string; description: string; icon: typeof UserRound }[];
}[] = [
  {
    group: "ACCOUNT",
    items: [
      { id: "profile", label: "Profile", description: "Personal information and identity", icon: UserRound },
      { id: "security", label: "Security", description: "Password and account access", icon: ShieldCheck },
    ],
  },
  {
    group: "WORKSPACE",
    items: [
      { id: "preferences", label: "Preferences", description: "Regional and display settings", icon: SlidersHorizontal },
      { id: "notifications", label: "Notifications", description: "Research and observation alerts", icon: Bell },
    ],
  },
  {
    group: "INTEGRATIONS",
    items: [
      { id: "observatory", label: "Observatory", description: "Station and device configuration", icon: Telescope },
      { id: "privacy", label: "Privacy & data", description: "Account information and data", icon: Database },
    ],
  },
];

const fieldClass =
  "mt-2 w-full rounded-sm border border-white/[0.10] bg-[#090f19] px-3.5 py-3 text-sm text-slate-200 outline-none transition placeholder:text-slate-600 focus:border-[#4c91a7] focus:ring-2 focus:ring-[#4c91a7]/10";

const panelClass =
  "rounded-sm border border-white/[0.09] bg-[#0d1521]";

function SectionHeading({ eyebrow, title, description }: {
  eyebrow: string; title: string; description: string;
}) {
  return (
    <div className="mb-7 border-b border-white/[0.08] pb-6">
      <p className="text-[10px] font-semibold tracking-[0.2em] text-[#83b9c8]">
        {eyebrow}
      </p>
      <h2 className="mt-2 text-xl font-semibold tracking-tight text-white">
        {title}
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
        {description}
      </p>
    </div>
  );
}

function Field({ label, hint, children }: {
  label: string; hint?: string; children: React.ReactNode;
}) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-300">{label}</label>
      {children}
      {hint && <p className="mt-2 text-[11px] leading-5 text-slate-500">{hint}</p>}
    </div>
  );
}

function SaveButton({ saving, onClick, label = "Save changes" }: {
  saving: boolean; onClick: () => void; label?: string;
}) {
  return (
    <button onClick={onClick} disabled={saving}
      className="inline-flex items-center gap-2 rounded-sm bg-[#1b5267] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#246b82] disabled:opacity-50">
      {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
      {saving ? "Saving..." : label}
    </button>
  );
}

export default function SettingsPage() {
  const router = useRouter();
  const [supabase] = useState(() => createClient());
  const [active, setActive] = useState<Section>("profile");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const [email, setEmail] = useState("");
  const [userId, setUserId] = useState("");
  const [name, setName] = useState("");
  const [createdAt, setCreatedAt] = useState("");

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [units, setUnits] = useState("metric");
  const [dateFormat, setDateFormat] = useState("DD MMM YYYY");

  const [researchAlerts, setResearchAlerts] = useState(true);
  const [observationAlerts, setObservationAlerts] = useState(true);
  const [systemAlerts, setSystemAlerts] = useState(true);

  const [stationName, setStationName] = useState("");
  const [deviceEndpoint, setDeviceEndpoint] = useState("");

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;

    async function load() {
      const { data, error } = await supabase.auth.getUser();

      if (!mounted) return;

      if (error || !data.user) {
        router.replace("/auth");
        return;
      }

      const user = data.user;
      setEmail(user.email ?? "");
      setUserId(user.id);
      setName(user.user_metadata?.display_name ?? "");
      setCreatedAt(user.created_at);

      try {
        const raw = localStorage.getItem("skytrace_preferences");
        if (raw) {
          const p = JSON.parse(raw);
          setTimezone(p.timezone ?? "Asia/Kolkata");
          setUnits(p.units ?? "metric");
          setDateFormat(p.dateFormat ?? "DD MMM YYYY");
          setResearchAlerts(p.researchAlerts ?? true);
          setObservationAlerts(p.observationAlerts ?? true);
          setSystemAlerts(p.systemAlerts ?? true);
          setStationName(p.stationName ?? "");
          setDeviceEndpoint(p.deviceEndpoint ?? "");
        }
      } catch {
        // Keep default preferences if local settings are unavailable.
      }

      setLoading(false);
    }

    load();
    return () => { mounted = false; };
  }, [router, supabase]);

  function notify(text: string) {
    setError("");
    setMessage(text);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveProfile() {
    setSaving(true);
    setError("");
    setMessage("");

    const { error } = await supabase.auth.updateUser({
      data: { display_name: name.trim() },
    });

    setSaving(false);

    if (error) setError(error.message);
    else notify("Your profile has been updated.");
  }

  async function updatePassword() {
    setError("");
    setMessage("");

    if (password.length < 8) {
      setError("Your password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      setError(error.message);
      return;
    }

    setPassword("");
    setConfirmPassword("");
    notify("Your password has been updated successfully.");
  }

  function savePreferences() {
    setSaving(true);
    setError("");

    try {
      localStorage.setItem(
        "skytrace_preferences",
        JSON.stringify({
          timezone,
          units,
          dateFormat,
          researchAlerts,
          observationAlerts,
          systemAlerts,
          stationName,
          deviceEndpoint,
        })
      );
      notify("Your workspace preferences have been saved in this browser.");
    } catch {
      setError("Unable to save preferences in this browser.");
    }

    setSaving(false);
  }

  async function signOut() {
    setLoggingOut(true);
    sessionStorage.removeItem(SKYTRACE_TAB_SESSION);

    try {
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      // Always continue to the login screen.
    }

    window.location.replace("/auth?loggedOut=1");
  }

  function exportAccountData() {
    const data = {
      platform: "SKYTRACE",
      exportedAt: new Date().toISOString(),
      account: { email, userId, name, createdAt },
      preferences: {
        timezone, units, dateFormat,
        researchAlerts, observationAlerts, systemAlerts,
        stationName, deviceEndpoint,
      },
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "skytrace-account-export.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  const activeItem = navigation.flatMap((g) => g.items).find((i) => i.id === active);
  const ActiveIcon = activeItem?.icon ?? UserRound;

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-3 text-sm text-slate-400">
        <Loader2 size={18} className="animate-spin" />
        Loading account configuration...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6">
      <header className="flex flex-col justify-between gap-4 border-b border-white/[0.08] pb-6 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.2em] text-[#83b9c8]">
            <Aperture size={14} /> SKYTRACE / CONTROL PANEL
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Settings
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Configure your account and research environment.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start rounded-sm border border-white/[0.08] bg-[#0d1521] px-3 py-2 sm:self-auto">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
          <span className="text-[11px] text-slate-400">Account authenticated</span>
        </div>
      </header>

      {message && (
        <div className="flex items-center gap-2 rounded-sm border border-emerald-500/20 bg-emerald-500/[0.07] px-4 py-3 text-xs text-emerald-300">
          <Check size={15} /> {message}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-sm border border-red-500/20 bg-red-500/[0.07] px-4 py-3 text-xs text-red-300">
          <AlertCircle size={15} /> {error}
        </div>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[245px_minmax(0,1fr)]">
        <aside className={`${panelClass} p-3`}>
          <div className="px-3 pb-3 pt-2">
            <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-600">
              CONFIGURATION
            </p>
          </div>

          {navigation.map((group) => (
            <div key={group.group} className="mb-5">
              <p className="mb-2 px-3 text-[9px] font-semibold tracking-[0.17em] text-slate-600">
                {group.group}
              </p>
              <div className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const selected = active === item.id;
                  return (
                    <button key={item.id} onClick={() => {
                      setActive(item.id);
                      setMessage("");
                      setError("");
                    }}
                      className={`flex w-full items-center gap-3 rounded-sm border px-3 py-3 text-left transition ${
                        selected
                          ? "border-[#31576a] bg-[#142b39] text-[#a9dce8]"
                          : "border-transparent text-slate-400 hover:bg-white/[0.035] hover:text-slate-200"
                      }`}>
                      <Icon size={16} />
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-medium">{item.label}</span>
                        <span className={`mt-1 block text-[10px] ${selected ? "text-[#83b9c8]" : "text-slate-600"}`}>
                          {item.description}
                        </span>
                      </span>
                      {selected && <ChevronRight size={14} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div className="mt-3 border-t border-white/[0.07] pt-3">
            <button onClick={signOut} disabled={loggingOut}
              className="flex w-full items-center gap-3 rounded-sm px-3 py-3 text-left text-red-300 transition hover:bg-red-500/[0.08] disabled:opacity-50">
              {loggingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
              <span className="text-xs font-medium">{loggingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </aside>

        <main className={`${panelClass} min-w-0 p-5 sm:p-8`}>
          <div className="mb-7 flex items-center gap-3 border-b border-white/[0.07] pb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-sm border border-[#31576a] bg-[#142b39] text-[#8bd8e8]">
              <ActiveIcon size={19} />
            </div>
            <div>
              <p className="text-[9px] font-semibold tracking-[0.17em] text-slate-600">
                SKYTRACE CONFIGURATION
              </p>
              <p className="mt-1 text-sm font-semibold text-white">
                {activeItem?.label}
              </p>
            </div>
          </div>

          {active === "profile" && (
            <>
              <SectionHeading eyebrow="ACCOUNT / PROFILE" title="Personal information"
                description="Manage the identity associated with your SKYTRACE research account." />
              <div className="mb-7 flex items-center gap-4 rounded-sm border border-white/[0.07] bg-[#090f19] p-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#31576a] bg-[#142b39] text-[#9bd2df]">
                  <UserRound size={22} />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{name || "SKYTRACE Researcher"}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">{email}</p>
                </div>
                <span className="ml-auto rounded-md border border-emerald-500/20 bg-emerald-500/[0.07] px-2 py-1 text-[9px] text-emerald-300">
                  VERIFIED SESSION
                </span>
              </div>
              <div className="max-w-2xl space-y-5">
                <Field label="Display name">
                  <input className={fieldClass} value={name}
                    onChange={(e) => setName(e.target.value)} placeholder="Your full name" />
                </Field>
                <Field label="Email address" hint="Email address changes require a separate verification process.">
                  <input className={`${fieldClass} cursor-not-allowed opacity-70`} value={email} readOnly />
                </Field>
                <Field label="Account identifier">
                  <input className={`${fieldClass} font-mono text-xs opacity-70`} value={userId} readOnly />
                </Field>
                <SaveButton saving={saving} onClick={saveProfile} />
              </div>
            </>
          )}

          {active === "security" && (
            <>
              <SectionHeading eyebrow="ACCOUNT / SECURITY" title="Password and access"
                description="Maintain the security of your SKYTRACE account." />
              <PasskeyManager />

              <div className="mb-6 flex gap-3 rounded-sm border border-[#31576a]/50 bg-[#10202c] p-4">
                <Fingerprint size={19} className="shrink-0 text-[#8bd8e8]" />
                <div>
                  <p className="text-xs font-medium text-slate-200">Supabase authentication enabled</p>
                  <p className="mt-1 text-[11px] leading-5 text-slate-400">
                    Your account credentials are managed securely by the authentication provider.
                  </p>
                </div>
              </div>
              <div className="max-w-xl space-y-5">
                <Field label="New password">
                  <input className={fieldClass} type="password" autoComplete="new-password"
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters" />
                </Field>
                <Field label="Confirm new password">
                  <input className={fieldClass} type="password" autoComplete="new-password"
                    value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password" />
                </Field>
                <SaveButton saving={saving} onClick={updatePassword} label="Update password" />
              </div>
              <div className="mt-8 border-t border-white/[0.07] pt-6">
                <p className="text-xs font-medium text-white">Password recovery</p>
                <p className="mt-1 text-xs text-slate-500">Send a secure recovery link to your registered email.</p>
                <a href="/auth/forgot-password" className="mt-3 inline-flex items-center gap-2 text-xs text-[#8bd8e8] hover:underline">
                  <Mail size={14} /> Open password recovery
                </a>
              </div>
              <div className="mt-8 border-t border-white/[0.07] pt-6">
                <p className="text-xs font-medium text-white">Current account session</p>
                <p className="mt-1 text-xs text-slate-500">Signed in as {email}</p>
                <button onClick={signOut} className="mt-3 rounded-sm border border-red-500/20 px-3 py-2 text-xs text-red-300 hover:bg-red-500/[0.07]">
                  Sign out of this browser
                </button>
              </div>
            </>
          )}

          {active === "preferences" && (
            <>
              <SectionHeading eyebrow="WORKSPACE / PREFERENCES" title="Regional and display settings"
                description="Choose how dates, times and measurements are presented in your workspace." />
              <div className="max-w-xl space-y-5">
                <Field label="Timezone">
                  <select className={fieldClass} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                    <option value="UTC">UTC — Coordinated Universal Time</option>
                    <option value="Asia/Kolkata">Asia/Kolkata — India Standard Time</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="America/New_York">America/New York</option>
                    <option value="Asia/Tokyo">Asia/Tokyo</option>
                    <option value="Australia/Sydney">Australia/Sydney</option>
                  </select>
                </Field>
                <Field label="Measurement system">
                  <select className={fieldClass} value={units} onChange={(e) => setUnits(e.target.value)}>
                    <option value="metric">Metric</option>
                    <option value="imperial">Imperial</option>
                  </select>
                </Field>
                <Field label="Date format">
                  <select className={fieldClass} value={dateFormat} onChange={(e) => setDateFormat(e.target.value)}>
                    <option>DD MMM YYYY</option>
                    <option>YYYY-MM-DD</option>
                    <option>MM/DD/YYYY</option>
                  </select>
                </Field>
                <SaveButton saving={saving} onClick={savePreferences} />
                <p className="text-[10px] text-slate-600">Preferences are currently stored in this browser. They are not yet synchronized across devices.</p>
              </div>
            </>
          )}

          {active === "notifications" && (
            <>
              <SectionHeading eyebrow="WORKSPACE / NOTIFICATIONS" title="Notification preferences"
                description="Choose the categories of updates you want SKYTRACE to prepare for your account." />
              <div className="max-w-2xl divide-y divide-white/[0.07]">
                {[
                  { title: "Research updates", detail: "Research workspace and project activity.", value: researchAlerts, set: setResearchAlerts },
                  { title: "Observation alerts", detail: "Observation and station-related updates.", value: observationAlerts, set: setObservationAlerts },
                  { title: "System announcements", detail: "Platform status and important service information.", value: systemAlerts, set: setSystemAlerts },
                ].map((item) => (
                  <div key={item.title} className="flex items-center justify-between gap-5 py-5">
                    <div>
                      <p className="text-xs font-medium text-slate-200">{item.title}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{item.detail}</p>
                    </div>
                    <button type="button" role="switch" aria-checked={item.value}
                      onClick={() => item.set(!item.value)}
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${item.value ? "bg-[#27667c]" : "bg-slate-700"}`}>
                      <span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition-all ${item.value ? "left-6" : "left-1"}`} />
                    </button>
                  </div>
                ))}
              </div>
              <SaveButton saving={saving} onClick={savePreferences} />
              <p className="mt-4 text-[10px] text-slate-600">These settings store your notification preferences. Email and push delivery are not yet connected.</p>
            </>
          )}

          {active === "observatory" && (
            <>
              <SectionHeading eyebrow="INTEGRATIONS / OBSERVATORY" title="Station configuration"
                description="Configure the identity and network endpoint of your astronomical observation station." />
              <div className="mb-6 flex items-center gap-3 rounded-sm border border-amber-500/20 bg-amber-500/[0.05] p-4">
                <Monitor size={19} className="text-amber-300" />
                <div>
                  <p className="text-xs font-medium text-slate-200">No active station connection</p>
                  <p className="mt-1 text-[11px] text-slate-500">Saving an endpoint does not establish a live connection.</p>
                </div>
              </div>
              <div className="max-w-xl space-y-5">
                <Field label="Observatory / station name">
                  <input className={fieldClass} value={stationName}
                    onChange={(e) => setStationName(e.target.value)} placeholder="SKYTRACE Station 01" />
                </Field>
                <Field label="Device network endpoint" hint="Enter the HTTP endpoint provided by your station controller.">
                  <input className={fieldClass} value={deviceEndpoint}
                    onChange={(e) => setDeviceEndpoint(e.target.value)} placeholder="http://192.168.1.100" />
                </Field>
                <SaveButton saving={saving} onClick={savePreferences} label="Save station configuration" />
              </div>
            </>
          )}

          {active === "privacy" && (
            <>
              <SectionHeading eyebrow="ACCOUNT / PRIVACY" title="Privacy and data"
                description="Review your account information and export the information currently available to this settings page." />
              <div className="space-y-3">
                <div className="flex items-start gap-3 rounded-sm border border-white/[0.07] bg-[#090f19] p-4">
                  <LockKeyhole size={18} className="mt-0.5 text-[#8bd8e8]" />
                  <div>
                    <p className="text-xs font-medium text-slate-200">Account authentication</p>
                    <p className="mt-1 text-[11px] leading-5 text-slate-500">Your sign-in credentials are handled by Supabase. SKYTRACE does not store your plaintext password.</p>
                  </div>
                </div>
                <div className="flex items-start gap-3 rounded-sm border border-white/[0.07] bg-[#090f19] p-4">
                  <Database size={18} className="mt-0.5 text-[#8bd8e8]" />
                  <div>
                    <p className="text-xs font-medium text-slate-200">Account data</p>
                    <p className="mt-1 break-all text-[11px] leading-5 text-slate-500">{userId}</p>
                  </div>
                </div>
              </div>
              <button onClick={exportAccountData}
                className="mt-6 inline-flex items-center gap-2 rounded-sm border border-white/[0.12] px-4 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.05]">
                <Download size={15} /> Export available account information
              </button>
              <div className="mt-8 border-t border-white/[0.07] pt-6">
                <p className="text-xs font-medium text-white">Account deletion</p>
                <p className="mt-2 text-[11px] leading-5 text-slate-500">
                  Permanent account deletion is not enabled in this interface. It requires a verified server-side deletion workflow that also handles research records and stored files.
                </p>
              </div>
            </>
          )}

          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.07] pt-5">
            <p className="text-[10px] text-slate-600">SKYTRACE · Account configuration</p>
            <p className="text-[10px] text-slate-600">Changes apply according to each section&apos;s storage status.</p>
          </div>
        </main>
      </div>
    </div>
  );
}
