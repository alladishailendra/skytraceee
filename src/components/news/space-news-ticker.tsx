"use client";

import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Radio, RefreshCw } from "lucide-react";

type Article = {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  publishedAt: string;
};

export function SpaceNewsTicker() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadNews = useCallback(async () => {
    try {
      const response = await fetch("/api/space-news", { cache: "no-store" });
      if (!response.ok) throw new Error("News feed unavailable");

      const data = await response.json();
      if (!Array.isArray(data.articles)) throw new Error("Invalid news response");

      setArticles(data.articles);
      setError("");
    } catch {
      setError("Live news temporarily unavailable");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void loadNews();
    }, 0);
    const interval = window.setInterval(loadNews, 5 * 60 * 1000);

    return () => {
      window.clearTimeout(initialLoad);
      window.clearInterval(interval);
    };
  }, [loadNews]);

  const formatDate = (value: string) => {
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? "Publication time unavailable"
      : date.toLocaleString();
  };

  const tickerItems = [...articles, ...articles];

  return (
    <section
      aria-label="Latest space news"
      className="border-b border-white/10 bg-[#071321]"
    >
      <div className="flex min-h-11 items-center gap-3 overflow-hidden px-4 sm:px-6">
        <div className="flex shrink-0 items-center gap-2 border-r border-white/10 pr-3">
          <Radio size={14} className="text-cyan-300" />
          <span className="text-[10px] font-bold tracking-[0.14em] text-cyan-200">
            SPACE NEWS
          </span>
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
        </div>

        {loading && !articles.length ? (
          <p className="text-xs text-slate-500">Connecting to space news feeds…</p>
        ) : error && !articles.length ? (
          <div className="flex min-w-0 items-center gap-3">
            <p className="truncate text-xs text-amber-300">{error}</p>
            <button onClick={loadNews} className="text-slate-400 hover:text-white" aria-label="Retry news">
              <RefreshCw size={13} />
            </button>
          </div>
        ) : (
          <div className="group min-w-0 flex-1 overflow-hidden">
            <div className="space-news-track flex w-max items-center">
              {tickerItems.map((article, index) => (
                <a
                  key={`${article.id}-${index}`}
                  href={article.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${article.source} · ${formatDate(article.publishedAt)}`}
                  className="flex shrink-0 items-center gap-2 px-5 text-xs text-slate-300 transition hover:text-cyan-200"
                >
                  <span className="h-1 w-1 rounded-full bg-cyan-400" />
                  <span>{article.title}</span>
                  <span className="text-[10px] text-slate-600">{article.source}</span>
                  <ExternalLink size={10} className="text-slate-600" />
                </a>
              ))}
            </div>
          </div>
        )}

        <button
          onClick={loadNews}
          disabled={loading}
          aria-label="Refresh space news"
          title="Refresh news"
          className="shrink-0 rounded-md p-2 text-slate-500 hover:bg-white/5 hover:text-cyan-200 disabled:opacity-40"
        >
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
        </button>
      </div>

      <style jsx>{`
        .space-news-track {
          animation: space-news-scroll 100s linear infinite;
        }
        .group:hover .space-news-track {
          animation-play-state: paused;
        }
        @keyframes space-news-scroll {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        @media (prefers-reduced-motion: reduce) {
          .space-news-track { animation: none; }
        }
      `}</style>
    </section>
  );
}
