"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { Aperture, LockKeyhole, Loader2 } from "lucide-react";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);

    if (error) {
      setError(error.message);
      return;
    }

    await supabase.auth.signOut({ scope: "local" });
    router.replace("/auth?passwordReset=success");
  }

  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg items-center justify-center">
      <div className="w-full rounded-2xl border border-[var(--border)] bg-[var(--sidebar)] p-8">
        <Aperture size={30} className="text-[#8bd8e8]" />
        <h1 className="mt-5 text-2xl font-semibold text-white">Create a new password</h1>
        <p className="mt-2 text-sm text-slate-400">Choose a new password for your SKYTRACE account.</p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <input className="w-full rounded-xl border border-[var(--border)] bg-black/20 p-3 text-sm text-white"
            type="password" required minLength={8} autoComplete="new-password"
            value={password} onChange={(e) => setPassword(e.target.value)}
            placeholder="New password" />
          <input className="w-full rounded-xl border border-[var(--border)] bg-black/20 p-3 text-sm text-white"
            type="password" required minLength={8} autoComplete="new-password"
            value={confirm} onChange={(e) => setConfirm(e.target.value)}
            placeholder="Confirm new password" />
          {error && <p className="text-sm text-red-400">{error}</p>}
          <button disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#1c5368] p-3 text-sm font-semibold text-white disabled:opacity-50">
            {loading ? <Loader2 size={17} className="animate-spin" /> : <LockKeyhole size={17} />}
            Update password
          </button>
        </form>
        <Link href="/auth" className="mt-6 inline-block text-sm text-[#8bd8e8] hover:underline">Back to sign in</Link>
      </div>
    </div>
  );
}
