"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Aperture,
  Eye,
  EyeOff,
  Fingerprint,
  Loader2,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { SKYTRACE_TAB_SESSION } from "@/components/auth/tab-session-gate";

export default function AuthForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPath = searchParams.get("next");
  const nextPath =
    requestedPath?.startsWith("/") && !requestedPath.startsWith("//")
      ? requestedPath
      : "/dashboard";

  const [mode, setMode] = useState<"login" | "signup">(
    () => searchParams.get("mode") === "signup" ? "signup" : "login"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [signInMethod, setSignInMethod] = useState<"password" | "passkey">("password");
  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passkeyAbortRef = useRef<AbortController | null>(null);
  const [passkeyPending, setPasskeyPending] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      passkeyAbortRef.current?.abort();
    };
  }, []);

  function cancelPasskeySignIn() {
    passkeyAbortRef.current?.abort();
    passkeyAbortRef.current = null;
    setPasskeyPending(false);
    setLoading(false);
    setMessage("");
  }

  async function handlePasskeySignIn() {
    setError("");
    setMessage("");

    const requestedEmail = email.trim().toLowerCase();
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(requestedEmail)) {
      setError("Enter the email address for the SKYTRACE account you want to open.");
      emailInputRef.current?.focus();
      return;
    }

    if (!window.isSecureContext || !("PublicKeyCredential" in window)) {
      setError(
        "Passkeys require a supported browser and a secure connection. Use HTTPS or localhost, or choose password sign-in."
      );
      return;
    }

    setLoading(true);
    setPasskeyPending(false);

    try {
      const supabase = createClient();

      // Prefer WebAuthn Conditional UI: the saved passkey is offered as an
      // autofill choice in the email field instead of opening a separate picker.
      const credentialApi = PublicKeyCredential as typeof PublicKeyCredential & {
        isConditionalMediationAvailable?: () => Promise<boolean>;
      };
      const conditionalAvailable =
        (await credentialApi.isConditionalMediationAvailable?.()) ?? false;

      if (conditionalAvailable) {
        const controller = new AbortController();
        passkeyAbortRef.current = controller;
        setPasskeyPending(true);
        setMessage(
          "Passkey autofill is active. Choose your SKYTRACE passkey from the email field, then approve with Touch ID."
        );
        emailInputRef.current?.focus();

        const { data, error: passkeyError } =
          await supabase.auth.signInWithPasskey({
            options: {
              mediation: "conditional",
              signal: controller.signal,
            },
          });

        passkeyAbortRef.current = null;
        setPasskeyPending(false);

        if (passkeyError) {
          const code = "code" in passkeyError ? String(passkeyError.code) : "";
          if (code === "ERROR_CEREMONY_ABORTED") return;
          if (code === "passkey_disabled") {
            throw new Error(
              "Passkey sign-in is not enabled for this SKYTRACE Supabase project. Check Authentication → Passkeys in the Supabase Dashboard."
            );
          }
          if (code === "webauthn_credential_not_found") {
            throw new Error(
              "No SKYTRACE passkey was found. Sign in with your password once, then register this device under Settings → Security."
            );
          }
          throw passkeyError;
        }

        await completePasskeySignIn(supabase, data, requestedEmail);
        return;
      }

      // Older browsers fall back to Supabase's standard WebAuthn account picker.
      const { data, error: passkeyError } =
        await supabase.auth.signInWithPasskey();

      if (passkeyError) {
        const code = "code" in passkeyError ? String(passkeyError.code) : "";
        if (code === "passkey_disabled") {
          throw new Error(
            "Passkey sign-in is not enabled for this SKYTRACE Supabase project. Check Authentication → Passkeys in the Supabase Dashboard."
          );
        }
        if (code === "webauthn_credential_not_found") {
          throw new Error(
            "No SKYTRACE passkey was found. Sign in with your password once, then register this device under Settings → Security."
          );
        }
        throw passkeyError;
      }

      await completePasskeySignIn(supabase, data, requestedEmail);
    } catch (err) {
      const errorName =
        typeof err === "object" && err !== null && "name" in err
          ? String(err.name)
          : "";
      const errorCode =
        typeof err === "object" && err !== null && "code" in err
          ? String(err.code)
          : "";

      if (
        errorName !== "AbortError" &&
        errorCode !== "ERROR_CEREMONY_ABORTED"
      ) {
        setError(
          err instanceof Error
            ? err.message
            : "Passkey sign-in could not be completed. Try password sign-in."
        );
      }
    } finally {
      passkeyAbortRef.current = null;
      setPasskeyPending(false);
      setLoading(false);
    }
  }

  async function completePasskeySignIn(
    supabase: ReturnType<typeof createClient>,
    data: Awaited<ReturnType<ReturnType<typeof createClient>["auth"]["signInWithPasskey"]>>["data"],
    requestedEmail: string
  ) {
    const authenticatedEmail = data.user?.email?.trim().toLowerCase();
    if (!data.session || !authenticatedEmail) {
      throw new Error(
        "The passkey was verified, but no complete sign-in session was returned."
      );
    }

    // Supabase passkeys are discoverable. Confirm the account returned by the
    // authenticator matches the email typed in SKYTRACE before granting access.
    if (authenticatedEmail !== requestedEmail) {
      await supabase.auth.signOut({ scope: "local" });
      sessionStorage.removeItem(SKYTRACE_TAB_SESSION);
      throw new Error(
        "The selected passkey belongs to a different email address. Choose the passkey registered for " +
          requestedEmail +
          " and try again."
      );
    }

    sessionStorage.setItem(SKYTRACE_TAB_SESSION, "true");
    router.replace(nextPath);
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "signup") {
        if (!name.trim()) {
          setError("Please enter your full name.");
          return;
        }

        if (password.length < 8) {
          setError("Your password must contain at least 8 characters.");
          return;
        }

        const { data, error: signupError } =
          await supabase.auth.signUp({
            email: email.trim(),
            password,
            options: {
              data: {
                display_name: name.trim(),
              },
              emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
            },
          });

        if (signupError) throw signupError;

        if (data.session) {
          sessionStorage.setItem(SKYTRACE_TAB_SESSION, "true");
          router.replace(nextPath);
          router.refresh();
          return;
        }

        setMessage(
          "Account created. Check your email for a confirmation link before signing in."
        );
      } else {
        const { error: loginError } =
          await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });

        if (loginError) throw loginError;

        sessionStorage.setItem(SKYTRACE_TAB_SESSION, "true");
        router.replace(nextPath);
        router.refresh();
        return;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-150px)] w-full max-w-5xl items-center justify-center py-10">
      <div className="grid w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--sidebar)] shadow-2xl md:grid-cols-2">

        {/* Left branding panel */}
        <div className="hidden flex-col justify-between border-r border-[var(--border)] bg-[#0b1722] p-10 md:flex">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#31576a] bg-[#142b39] text-[#8bd8e8]">
              <Aperture size={26} />
            </div>

            <p className="mt-8 text-xs font-semibold tracking-[0.25em] text-[#8bd8e8]">
              SKYTRACE RESEARCH NETWORK
            </p>

            <h1 className="mt-4 text-4xl font-semibold leading-tight text-white">
              Explore beyond what you can see.
            </h1>

            <p className="mt-5 max-w-sm text-sm leading-7 text-slate-400">
              Analyse astronomical images, connect observatories, manage
              scientific datasets and build reproducible research workflows.
            </p>
          </div>

          <div className="border-t border-white/10 pt-5 text-xs leading-6 text-slate-500">
            Scientific exploration starts with observation.
            <br />
            SKYTRACE · Astronomy Research Platform
          </div>
        </div>

        {/* Authentication panel */}
        <div className="p-6 sm:p-10">
          <div className="mb-8 md:hidden">
            <div className="flex items-center gap-3">
              <Aperture className="text-[#8bd8e8]" size={27} />
              <span className="font-bold tracking-[0.2em] text-white">
                SKYTRACE
              </span>
            </div>
          </div>

          <div className="mb-7">
            <p className="text-xs font-semibold tracking-[0.2em] text-[#8bd8e8]">
              RESEARCHER ACCESS
            </p>

            <h2 className="mt-3 text-2xl font-semibold text-white">
              {mode === "login" ? "Welcome back" : "Create your account"}
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              {mode === "login"
                ? "Sign in to access your research workspace."
                : "Join SKYTRACE and start building your research workspace."}
            </p>
          </div>

          {/* Login / Signup selector */}
          <div className="mb-6 grid grid-cols-2 rounded-lg border border-[var(--border)] bg-black/20 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setSignInMethod("password");
                setError("");
                setMessage("");
              }}
              className={`rounded-md py-2.5 text-sm transition ${
                mode === "login"
                  ? "bg-[#183444] text-[#8bd8e8]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={() => {
                setMode("signup");
                setSignInMethod("password");
                setError("");
                setMessage("");
              }}
              className={`rounded-md py-2.5 text-sm transition ${
                mode === "signup"
                  ? "bg-[#183444] text-[#8bd8e8]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              Create account
            </button>
          </div>

          {mode === "login" && (
            <div className="mb-6">
              <p className="mb-2 text-xs font-medium text-slate-300">
                Choose how you want to sign in
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSignInMethod("password");
                    setError("");
                    setMessage("");
                  }}
                  aria-pressed={signInMethod === "password"}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs font-medium transition ${
                    signInMethod === "password"
                      ? "border-[#4b91a5] bg-[#183444] text-[#a8deea]"
                      : "border-[var(--border)] bg-black/20 text-slate-400 hover:text-white"
                  }`}
                >
                  <LockKeyhole size={15} /> Password
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSignInMethod("passkey");
                    setError("");
                    setMessage("");
                  }}
                  aria-pressed={signInMethod === "passkey"}
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-3 text-xs font-medium transition ${
                    signInMethod === "passkey"
                      ? "border-[#4b91a5] bg-[#183444] text-[#a8deea]"
                      : "border-[var(--border)] bg-black/20 text-slate-400 hover:text-white"
                  }`}
                >
                  <Fingerprint size={16} /> Fingerprint / Passkey
                </button>
              </div>
              {signInMethod === "passkey" && (
                <p className="mt-2 text-[11px] leading-5 text-slate-500">
                  Enter your account email and continue. Where supported, your browser offers the saved SKYTRACE passkey inside the email field. Select it and approve with Touch ID. Older browsers may show the standard passkey picker.
                </p>
              )}
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="space-y-5"
            autoComplete="on"
          >
            {/* Full name */}
            {mode === "signup" && (
              <div>
                <label
                  htmlFor="name"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  Full name
                </label>

                <input
                  id="name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                  className="w-full rounded-lg border border-[var(--border)] bg-black/20 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#4b91a5]"
                />
              </div>
            )}

            {(mode === "signup" || mode === "login") && (
              <>
              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  Email address
                </label>
  
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                  />
  
                  <input
                    id="email"
                    ref={emailInputRef}
                    name="username"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    autoComplete={
                      mode === "login" && signInMethod === "passkey"
                        ? "username webauthn"
                        : "username"
                    }
                    required
                    className="w-full rounded-lg border border-[var(--border)] bg-black/20 py-3 pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#4b91a5]"
                  />
                </div>
              </div>
              </>
            )}

            {(mode === "signup" || signInMethod === "password") && (
              <>
                {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-xs font-medium text-slate-300"
                >
                  Password
                </label>
  
                <div className="relative">
                  <LockKeyhole
                    size={16}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500"
                  />
  
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                    autoComplete={
                      mode === "login"
                        ? "current-password"
                        : "new-password"
                    }
                    minLength={8}
                    required
                    className="w-full rounded-lg border border-[var(--border)] bg-black/20 py-3 pl-11 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#4b91a5]"
                  />
  
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
                  >
                    {showPassword ? (
                      <EyeOff size={16} />
                    ) : (
                      <Eye size={16} />
                    )}
                  </button>
                </div>
              </div>
              </>
            )}

            {/* Error message */}
            {error && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            {/* Success message */}
            {message && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm leading-6 text-emerald-300">
                {message}
              </div>
            )}

            {/* Submit */}
            {mode === "login" && signInMethod === "passkey" ? (
              <button
                type="button"
                onClick={passkeyPending ? cancelPasskeySignIn : handlePasskeySignIn}
                disabled={loading && !passkeyPending}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c5368] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#246b82] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {loading && !passkeyPending ? (
                  <Loader2 size={17} className="animate-spin" />
                ) : passkeyPending ? (
                  <EyeOff size={17} />
                ) : (
                  <Fingerprint size={18} />
                )}
                {passkeyPending
                  ? "Cancel passkey request"
                  : loading
                    ? "Preparing passkey..."
                    : "Continue with Touch ID / passkey"}
              </button>
            ) : (
              <button
                type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c5368] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[#246b82] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading && (
                <Loader2 size={17} className="animate-spin" />
              )}

              {loading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign in to SKYTRACE"
                  : "Create SKYTRACE account"}
              </button>
            )}

            {/* Forgot password */}
            {mode === "login" && (
              <div className="text-right">
                <a
                  href="/auth/forgot-password"
                  className="text-xs text-[#8bd8e8] hover:underline"
                >
                  Forgot password?
                </a>
              </div>
            )}
          </form>

          <p className="mt-7 text-center text-xs leading-6 text-slate-500">
            Your research workspace is private to your account and governed by
            project permissions.
          </p>
        </div>
      </div>
    </div>
  );
}
