"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { ArrowLeft, ExternalLink, LoaderCircle, MessageCircle, Send, Sparkles } from "lucide-react";

type NasaObject = {
  nasaId: string; title: string; description: string; dateCreated: string; center: string;
  photographer: string; keywords: string[]; location: string | null; previewUrl: string | null;
  assets: string[]; nasaUrl: string; source: string; retrievedAt: string;
};

export default function NasaObjectPage() {
  const params = useParams<{ nasaId: string }>();
  const nasaId = params.nasaId;
  const [object, setObject] = useState<NasaObject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [assistantError, setAssistantError] = useState("");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch(`/api/nasa/explore/${encodeURIComponent(nasaId)}`, { signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || "Unable to load NASA record.");
        setObject(payload.object);
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : "Unable to load NASA record.");
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }
    void load();
    return () => controller.abort();
  }, [nasaId]);

  const context = useMemo(() => object ? JSON.stringify({
    title: object.title, description: object.description, dateCreated: object.dateCreated,
    center: object.center, photographer: object.photographer, keywords: object.keywords,
    source: object.source, nasaUrl: object.nasaUrl,
  }, null, 2) : "", [object]);

  async function ask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!question.trim() || !object) return;
    setAsking(true); setAnswer(""); setAssistantError("");
    try {
      const response = await fetch("/api/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ question, context }) });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Assistant request failed.");
      setAnswer(payload.answer);
    } catch (cause) {
      setAssistantError(cause instanceof Error ? cause.message : "Assistant unavailable.");
    } finally { setAsking(false); }
  }

  if (loading) return <div className="flex min-h-80 items-center justify-center gap-3 text-sm text-slate-400"><LoaderCircle className="animate-spin"/> Loading NASA object…</div>;
  if (error || !object) return <div className="mx-auto max-w-3xl space-y-4"><Link href="/explore" className="inline-flex items-center gap-2 text-sm text-cyan-200"><ArrowLeft size={15}/> Back to Explore</Link><div className="rounded-xl border border-rose-300/20 p-5 text-sm text-rose-200">{error || "NASA record not found."}</div></div>;

  return <div className="mx-auto max-w-[1300px] space-y-7">
    <Link href="/explore" className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-200"><ArrowLeft size={14}/> Back to Explore the sky</Link>
    <section className="grid gap-7 lg:grid-cols-[1.25fr_0.75fr]">
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#070d18]">
        {object.previewUrl && <img src={object.previewUrl} alt={object.title} className="max-h-[620px] w-full object-contain"/>}
        {object.assets.length > 1 && <div className="grid grid-cols-3 gap-2 border-t border-white/10 p-3">{object.assets.slice(0,6).map((url) => <a key={url} href={url} target="_blank" rel="noreferrer" className="truncate rounded-lg bg-white/5 px-2 py-2 text-[9px] text-cyan-200">Open asset ↗</a>)}</div>}
      </div>
      <div className="space-y-5">
        <div><p className="text-[10px] tracking-[0.2em] text-cyan-200">NASA OBJECT RECORD</p><h1 className="mt-3 text-3xl font-light leading-tight text-white sm:text-4xl">{object.title}</h1><p className="mt-3 text-xs text-slate-500">NASA ID: {object.nasaId}</p></div>
        <div className="grid grid-cols-2 gap-3">
          {[["Mission / centre",object.center],["Date created",object.dateCreated ? new Date(object.dateCreated).toLocaleDateString() : "Not supplied"],["Photographer",object.photographer],["Location",object.location || "Not supplied"]].map(([label,value]) => <div key={label} className="rounded-xl border border-white/10 bg-white/[0.025] p-3"><p className="text-[9px] uppercase tracking-wider text-slate-500">{label}</p><p className="mt-2 break-words text-xs text-slate-200">{value || "Not supplied"}</p></div>)}
        </div>
        <div className="rounded-xl border border-white/10 p-4"><h2 className="text-sm text-white">NASA description</h2><p className="mt-3 whitespace-pre-line text-xs leading-6 text-slate-400">{object.description || "NASA did not provide a description for this record."}</p></div>
        <div className="flex flex-wrap gap-2">{object.keywords.map((keyword) => <span key={keyword} className="rounded-full border border-cyan-200/15 bg-cyan-200/5 px-3 py-1.5 text-[10px] text-cyan-100">{keyword}</span>)}</div>
        <a href={object.nasaUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-4 py-3 text-xs text-slate-300 hover:border-cyan-200/30 hover:text-cyan-100">Open original NASA record <ExternalLink size={13}/></a>
      </div>
    </section>

    <section className="rounded-2xl border border-cyan-200/15 bg-[#081322] p-5 sm:p-7">
      <div className="flex items-center gap-3"><div className="rounded-xl bg-cyan-200/10 p-2 text-cyan-200"><Sparkles size={18}/></div><div><h2 className="text-lg text-white">SKYTRACE Science Assistant</h2><p className="text-xs text-slate-500">Ask questions grounded in this NASA record. The assistant must state when the record lacks an answer.</p></div></div>
      <form onSubmit={ask} className="mt-5 flex flex-col gap-2 sm:flex-row"><input value={question} onChange={(e)=>setQuestion(e.target.value)} placeholder="What does this record show? Explain the science…" className="h-12 flex-1 rounded-xl border border-white/10 bg-black/20 px-4 text-sm text-white outline-none placeholder:text-slate-600 focus:border-cyan-200/40"/><button disabled={asking || !question.trim()} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-cyan-200 px-5 text-sm font-semibold text-slate-950 disabled:opacity-50">{asking?<LoaderCircle size={15} className="animate-spin"/>:<Send size={15}/>}Ask assistant</button></form>
      {answer && <div className="mt-4 rounded-xl border border-emerald-200/15 bg-emerald-200/[0.04] p-4"><div className="mb-2 flex items-center gap-2 text-xs text-emerald-200"><MessageCircle size={14}/> Grounded explanation</div><p className="whitespace-pre-line text-sm leading-7 text-slate-300">{answer}</p></div>}
      {assistantError && <p role="alert" className="mt-4 rounded-lg border border-amber-200/15 bg-amber-200/[0.04] p-3 text-xs leading-5 text-amber-100">{assistantError}</p>}
      <p className="mt-4 text-[10px] leading-5 text-slate-600">AI service: Google Gemini. Responses are generated through the server-side Gemini API and grounded in the NASA record shown above.</p>
    </section>
    <p className="border-t border-white/[0.07] pt-4 text-[10px] text-slate-600">Source: {object.source} · Retrieved {new Date(object.retrievedAt).toLocaleString()}</p>
  </div>;
}
