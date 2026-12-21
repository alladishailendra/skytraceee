import { ArrowUpRight, CircleHelp } from "lucide-react";

export type WorkspaceMetric = {
  label: string;
  value: string;
  detail: string;
};

type WorkspaceSection = {
  title: string;
  description: string;
  status?: string;
};

export function WorkspacePage({
  eyebrow,
  title,
  description,
  metrics = [],
  sections = [],
}: {
  eyebrow: string;
  title: string;
  description: string;
  metrics?: WorkspaceMetric[];
  sections?: WorkspaceSection[];
}) {
  return (
    <div className="mx-auto max-w-[1600px] space-y-5">
      <header className="border-b border-[var(--border)] pb-5">
        <div className="mb-2 flex items-center gap-2 text-[9px] font-bold tracking-[0.2em] text-[var(--amber)]">
          <span className="h-1.5 w-1.5 bg-[var(--amber)]" />
          {eyebrow}
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] md:text-[32px]">
          {title}
        </h1>
        <p className="mt-2 max-w-4xl text-xs leading-5 text-[var(--muted)]">
          {description}
        </p>
      </header>

      {metrics.length > 0 && (
        <section className="grid grid-cols-2 gap-px overflow-hidden border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric, index) => (
            <article key={metric.label} className="min-w-0 bg-[#151819] p-4">
              <div className="instrument-label">{metric.label}</div>
              <div className="instrument-value mt-3 text-2xl font-semibold">
                {metric.value}
              </div>
              <div className="mt-2 text-[10px] text-[var(--muted)]">
                {metric.detail}
              </div>
              <div className="mt-3 h-px w-8 bg-[var(--amber)] opacity-70" />
            </article>
          ))}
        </section>
      )}

      {sections.length > 0 && (
        <section className="grid gap-3 xl:grid-cols-2">
          {sections.map((section, index) => (
            <article key={section.title} className="instrument-panel p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="instrument-label">
                    MODULE / {String(index + 1).padStart(2, "0")}
                  </div>
                  <h2 className="mt-2 text-sm font-semibold text-[var(--foreground)]">
                    {section.title}
                  </h2>
                  <p className="mt-2 max-w-xl text-xs leading-5 text-[var(--muted)]">
                    {section.description}
                  </p>
                </div>
                <ArrowUpRight size={15} className="shrink-0 text-[var(--amber)]" />
              </div>
              <div className="mt-4 flex items-center gap-2 border-t border-[var(--border)] pt-3">
                <CircleHelp size={12} className="text-[var(--amber)]" />
                <span className="text-[10px] text-[var(--muted)]">
                  {section.status ?? "Integration not configured"}
                </span>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
