"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Aperture, Mail, Loader2 } from "lucide-react";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    const supabase = createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/auth/reset-password")}`,
    });

    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setMessage("If an account exists for this email, a password recovery link has been sent. Check your inbox.");
  }

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center justify-center">
      <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--sidebar)] p-8">
        <Aperture size={30} className="text-[#8bd8e8]" />
        <h1 className="mt-5 text-2xl font-semibold text-white">Forgot password?</h1>
        <p className="mt-2 text-sm text-slate-400">Enter your account email and we&apos;ll send you a secure reset link.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <input className="w-full rounded-xl border border-[var(--border)] bg-black/20 p-3 text-sm text-white"
            type="email" required autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} placeholder="Email address" />
          {error && <p className="text-sm text-red-400">{error}</p>}
          {message && <p className="text-sm leading-6 text-emerald-300">{message}</p>}
          <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c5368] p-3 text-sm font-semibold text-white disabled:opacity-50">
            {loading ? <Loader2 size={17} className="animate-spin" /> : <Mail size={17} />}
            Send recovery email
          </button>
        </form>
        <Link href="/auth" className="mt-6 inline-block text-sm text-[#8bd8e8] hover:underline">← Back to sign in</Link>
      </div>
    </div>
  );
}
