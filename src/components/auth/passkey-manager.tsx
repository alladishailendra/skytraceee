"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Fingerprint,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PasskeyRecord = {
  id: string;
  friendly_name?: string | null;
  created_at?: string;
  last_used_at?: string | null;
};

type PlatformAvailability = "checking" | "available" | "unavailable" | "unsupported" | "unknown";

function errorDetails(error: unknown) {
  const value =
    typeof error === "object" && error !== null
      ? (error as { name?: string; code?: string; message?: string })
      : {};

  return {
    name: value.name ?? "",
    code: value.code ?? "",
    message:
      value.message ??
      (error instanceof Error ? error.message : "Unknown authentication error."),
  };
}

export default function PasskeyManager() {
  const [supabase] = useState(() => createClient());
  const abortRef = useRef<AbortController | null>(null);
  const userCancelledRef = useRef(false);
  const timedOutRef = useRef(false);
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [platformAvailability, setPlatformAvailability] =
    useState<PlatformAvailability>("checking");
  const [currentOrigin, setCurrentOrigin] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadPasskeys = useCallback(async () => {
    try {
      const { data, error: listError } = await supabase.auth.passkey.list();
      if (listError) throw listError;
      setPasskeys((data ?? []) as PasskeyRecord[]);
      setError("");
    } catch (err) {
      const details = errorDetails(err);
      setError(
        details.code === "passkey_disabled"
          ? "Passkey authentication is disabled in this Supabase project. Enable it under Authentication → Passkeys."
          : `${details.message}${details.code ? ` (code: ${details.code})` : ""}`
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    let active = true;
    const request = window.setTimeout(() => {
      setCurrentOrigin(window.location.origin);

      async function detectPlatformAuthenticator() {
        if (
          !window.isSecureContext ||
          !("PublicKeyCredential" in window) ||
          !navigator.credentials?.create
        ) {
          if (active) setPlatformAvailability("unsupported");
          return;
        }

        const credentialApi = window.PublicKeyCredential as typeof PublicKeyCredential & {
          isUserVerifyingPlatformAuthenticatorAvailable?: () => Promise<boolean>;
        };

        if (!credentialApi.isUserVerifyingPlatformAuthenticatorAvailable) {
          if (active) setPlatformAvailability("unknown");
          return;
        }

        try {
          const available =
            await credentialApi.isUserVerifyingPlatformAuthenticatorAvailable();
          if (active) {
            setPlatformAvailability(available ? "available" : "unavailable");
          }
        } catch {
          if (active) setPlatformAvailability("unknown");
        }
      }

      void detectPlatformAuthenticator();
      void loadPasskeys();
    }, 0);

    return () => {
      active = false;
      window.clearTimeout(request);
      abortRef.current?.abort();
    };
  }, [loadPasskeys]);

  function cancelRegistration() {
    userCancelledRef.current = true;
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus("");
    setRegistering(false);
    setError("Passkey registration was cancelled.");
  }

  async function registerPasskey() {
    setError("");
    setMessage("");
    setStatus("");

    if (
      !window.isSecureContext ||
      !("PublicKeyCredential" in window) ||
      !navigator.credentials?.create
    ) {
      setError(
        "This browser context cannot create a passkey. Open SKYTRACE on localhost or an HTTPS origin in a supported browser."
      );
      return;
    }

    setRegistering(true);
    setStatus(
      "Starting secure registration. Your browser should open a passkey prompt; choose Touch ID on this Mac if offered."
    );

    const controller = new AbortController();
    abortRef.current = controller;
    userCancelledRef.current = false;
    timedOutRef.current = false;
    const timeout = window.setTimeout(() => {
      timedOutRef.current = true;
      controller.abort();
    }, 90000);

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (userError) throw userError;
      if (!userData.user) {
        throw new Error("Your SKYTRACE session has expired. Sign in again.");
      }
      if (!userData.user.email_confirmed_at) {
        throw new Error(
          "Confirm your SKYTRACE email address before registering a passkey."
        );
      }

      const { data, error: registerError } =
        await supabase.auth.registerPasskey({
          options: { signal: controller.signal },
        });

      if (registerError) throw registerError;
      if (!data?.id) {
        throw new Error("Supabase did not return a registered passkey credential.");
      }

      setStatus("");
      setMessage(
        data.friendly_name
          ? `Passkey registered successfully: ${data.friendly_name}.`
          : "Passkey registered successfully on this device."
      );
      await loadPasskeys();
    } catch (err) {
      const details = errorDetails(err);

      if (timedOutRef.current) {
        setError(
          "No registration completed within 90 seconds. The browser did not finish the passkey ceremony. Check Touch ID setup and the RP ID/origin below, then retry."
        );
      } else if (userCancelledRef.current) {
        setError("Passkey registration was cancelled.");
      } else if (controller.signal.aborted) {
        setError("The browser aborted the passkey registration. Please retry.");
      } else if (details.code === "passkey_disabled") {
        setError(
          "Passkey authentication is disabled in Supabase. Enable Authentication → Passkeys and save the settings."
        );
      } else if (details.code === "email_not_confirmed") {
        setError("Confirm your SKYTRACE email address before registering a passkey.");
      } else if (details.code === "webauthn_credential_exists") {
        setError(
          "This device already has a passkey for this SKYTRACE account. Refresh the registered passkeys list."
        );
      } else if (details.name === "NotAllowedError") {
        setError(
          "The browser or macOS cancelled the request, or no authenticator was selected. Make sure Touch ID is enrolled on this Mac and retry."
        );
      } else if (details.name === "SecurityError") {
        setError(
          `The browser rejected this website's WebAuthn domain. Current origin: ${window.location.origin}. Supabase RP ID and RP Origins must match this origin.`
        );
      } else if (details.name === "InvalidStateError") {
        setError(
          "This authenticator already contains the credential. Refresh the passkey list or remove the old credential before registering again."
        );
      } else if (details.name === "NotSupportedError") {
        setError(
          "This browser or device did not offer a compatible passkey authenticator. Try Chrome on macOS with Touch ID configured, or use another passkey provider."
        );
      } else if (details.name === "AbortError") {
        setError("The browser cancelled the passkey registration.");
      } else {
        setError(
          `${details.message}${details.code ? ` (code: ${details.code})` : details.name ? ` ( ${details.name} )` : ""}`
        );
      }
      setStatus("");
    } finally {
      window.clearTimeout(timeout);
      if (abortRef.current === controller) abortRef.current = null;
      setRegistering(false);
    }
  }

  async function removePasskey(passkey: PasskeyRecord) {
    const label = passkey.friendly_name || "this passkey";
    if (!window.confirm(`Remove ${label} from your SKYTRACE account?`)) return;

    setError("");
    setMessage("");
    setRemovingId(passkey.id);

    try {
      const { error: deleteError } = await supabase.auth.passkey.delete({
        passkeyId: passkey.id,
      });
      if (deleteError) throw deleteError;

      setPasskeys((current) =>
        current.filter((item) => item.id !== passkey.id)
      );
      setMessage("Passkey removed from this account.");
    } catch (err) {
      const details = errorDetails(err);
      setError(
        `${details.message}${details.code ? ` (code: ${details.code})` : ""}`
      );
    } finally {
      setRemovingId(null);
    }
  }

  const availabilityLabel = {
    checking: "Checking this browser…",
    available: "Local biometric authenticator detected",
    unavailable: "No local biometric authenticator detected",
    unsupported: "WebAuthn is unavailable in this browser context",
    unknown: "Platform authenticator status unknown",
  }[platformAvailability];

  return (
    <section className="mb-7 rounded-sm border border-[#31576a]/50 bg-[#0d1b27] p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div className="flex gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#31576a] bg-[#142b39] text-[#8bd8e8]">
            <Fingerprint size={18} />
          </div>
          <div>
            <p className="text-sm font-semibold text-white">Fingerprint / passkey sign-in</p>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-slate-400">
              Register this Mac once. The browser should then open its native passkey prompt so macOS can request Touch ID. Your fingerprint stays on the Mac; SKYTRACE stores only the public-key credential.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={registering ? cancelRegistration : registerPasskey}
          disabled={loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-[#1b5267] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#246b82] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {registering ? (
            <X size={14} />
          ) : loading ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Plus size={14} />
          )}
          {registering ? "Cancel registration" : loading ? "Loading…" : "Register this device"}
        </button>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-4">
        <span
          className={`inline-flex items-center gap-2 rounded-sm border px-2.5 py-1.5 text-[10px] ${
            platformAvailability === "available"
              ? "border-emerald-500/20 bg-emerald-500/[0.07] text-emerald-300"
              : platformAvailability === "unavailable" || platformAvailability === "unsupported"
                ? "border-amber-500/20 bg-amber-500/[0.07] text-amber-300"
                : "border-white/[0.08] bg-black/20 text-slate-400"
          }`}
        >
          {platformAvailability === "checking" ? (
            <Loader2 size={12} className="animate-spin" />
          ) : platformAvailability === "available" ? (
            <Fingerprint size={12} />
          ) : (
            <ShieldAlert size={12} />
          )}
          {availabilityLabel}
        </span>
        {currentOrigin && (
          <span className="text-[10px] text-slate-600">
            Current site: <code className="text-slate-400">{currentOrigin}</code>
          </span>
        )}
      </div>

      {platformAvailability === "unavailable" && (
        <p className="mt-3 text-[11px] leading-5 text-amber-300">
          This browser did not detect a built-in biometric authenticator. On your Mac, set up Touch ID in System Settings → Touch ID & Password. You can still register an external security key or a passkey from a password manager.
        </p>
      )}

      {platformAvailability === "unsupported" && (
        <p className="mt-3 text-[11px] leading-5 text-amber-300">
          Open SKYTRACE directly in Chrome or Safari on localhost or HTTPS, not inside an embedded browser or preview frame.
        </p>
      )}

      {status && (
        <p role="status" className="mt-4 rounded-sm border border-[#31576a]/30 bg-[#10202c] px-3 py-2.5 text-[11px] leading-5 text-[#a8d7e3]">
          {status}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 whitespace-pre-wrap rounded-sm border border-red-500/20 bg-red-500/[0.07] px-3 py-2.5 text-[11px] leading-5 text-red-300">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mt-4 rounded-sm border border-emerald-500/20 bg-emerald-500/[0.07] px-3 py-2.5 text-[11px] text-emerald-300">
          {message}
        </p>
      )}

      <div className="mt-5 border-t border-white/[0.08] pt-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-[10px] font-semibold tracking-[0.16em] text-slate-500">
            REGISTERED PASSKEYS
          </p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadPasskeys();
            }}
            disabled={loading || registering}
            className="inline-flex items-center gap-1.5 text-[10px] text-[#8bd8e8] hover:underline disabled:opacity-50"
          >
            <RefreshCw size={11} /> Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
            <Loader2 size={14} className="animate-spin" /> Checking registered devices...
          </div>
        ) : passkeys.length === 0 ? (
          <div className="flex items-center gap-2 py-2 text-xs text-slate-500">
            <KeyRound size={15} />
            No passkeys registered yet. Register this device to enable passwordless sign-in.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {passkeys.map((passkey) => (
              <div key={passkey.id} className="flex items-center gap-3 py-3">
                <KeyRound size={15} className="shrink-0 text-[#8bd8e8]" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-slate-200">
                    {passkey.friendly_name || "Passkey"}
                  </p>
                  <p className="mt-1 text-[10px] text-slate-600">
                    {passkey.created_at
                      ? `Added ${new Date(passkey.created_at).toLocaleDateString()}`
                      : "Registered credential"}
                    {passkey.last_used_at
                      ? ` · Last used ${new Date(passkey.last_used_at).toLocaleDateString()}`
                      : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void removePasskey(passkey)}
                  disabled={removingId === passkey.id || registering}
                  aria-label={`Remove ${passkey.friendly_name || "passkey"}`}
                  className="inline-flex items-center gap-1.5 rounded-sm border border-red-500/20 px-2.5 py-2 text-[10px] text-red-300 transition hover:bg-red-500/[0.08] disabled:opacity-50"
                >
                  {removingId === passkey.id ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Trash2 size={13} />
                  )}
                  Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
