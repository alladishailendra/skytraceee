"use client";

import { useCallback, useEffect, useState } from "react";
import { Fingerprint, KeyRound, Loader2, Plus, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type PasskeyRecord = {
  id: string;
  friendly_name?: string | null;
  created_at?: string;
  last_used_at?: string | null;
};

export default function PasskeyManager() {
  const [supabase] = useState(() => createClient());
  const [passkeys, setPasskeys] = useState<PasskeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const loadPasskeys = useCallback(async () => {
    try {
      const { data, error: listError } = await supabase.auth.passkey.list();
      if (listError) throw listError;
      setPasskeys((data ?? []) as PasskeyRecord[]);
      setError("");
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String(err.code)
          : "";
      setError(
        code === "passkey_disabled"
          ? "Passkeys are not enabled in this Supabase project yet. Enable them under Authentication → Passkeys in the Supabase Dashboard."
          : err instanceof Error
            ? err.message
            : "Unable to load passkeys for this account."
      );
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    const request = window.setTimeout(() => {
      void loadPasskeys();
    }, 0);

    return () => window.clearTimeout(request);
  }, [loadPasskeys]);

  async function registerPasskey() {
    setError("");
    setMessage("");

    if (!window.isSecureContext || !("PublicKeyCredential" in window)) {
      setError(
        "Passkeys require a supported browser and a secure connection. Use HTTPS or localhost."
      );
      return;
    }

    setRegistering(true);
    try {
      const { data, error: registerError } =
        await supabase.auth.registerPasskey();
      if (registerError) {
        const code = "code" in registerError ? String(registerError.code) : "";
        if (code === "passkey_disabled") {
          throw new Error(
            "Passkeys are not enabled in this Supabase project yet. Enable them under Authentication → Passkeys in the Supabase Dashboard."
          );
        }
        throw registerError;
      }

      setMessage(
        data?.friendly_name
          ? `Passkey registered: ${data.friendly_name}.`
          : "Passkey registered successfully on this device."
      );
      await loadPasskeys();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Passkey registration could not be completed."
      );
    } finally {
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
      setError(
        err instanceof Error ? err.message : "Unable to remove this passkey."
      );
    } finally {
      setRemovingId(null);
    }
  }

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
              Register this device once, then choose Fingerprint / Passkey on the SKYTRACE sign-in screen. Your biometric stays with your device; SKYTRACE receives a cryptographic passkey response, not your fingerprint.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={registerPasskey}
          disabled={registering || loading}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-sm bg-[#1b5267] px-3.5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#246b82] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {registering ? (
            <Loader2 size={14} className="animate-spin" />
          ) : (
            <Plus size={14} />
          )}
          {registering ? "Waiting for device..." : "Register this device"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-sm border border-red-500/20 bg-red-500/[0.07] px-3 py-2.5 text-[11px] leading-5 text-red-300">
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
            disabled={loading}
            className="text-[10px] text-[#8bd8e8] hover:underline disabled:opacity-50"
          >
            Refresh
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
                  disabled={removingId === passkey.id}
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
