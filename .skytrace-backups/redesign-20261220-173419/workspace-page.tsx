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
    <div className="mx-auto max-w-[1450px] space-y-7">
      <div className="border-b border-[var(--border)] pb-6">
        <div className="mb-3 text-[10px] font-semibold tracking-[0.17em] text-[#77bfd0]">
          {eyebrow}
        </div>

        <h1 className="text-2xl font-semibold tracking-tight text-slate-100 md:text-[30px]">
          {title}
        </h1>

        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
          {description}
        </p>
      </div>

      {metrics.length > 0 && (
        <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {metrics.map((metric) => (
            <article key={metric.label} className="instrument-panel p-4">
              <div className="instrument-label">{metric.label}</div>
              <div className="instrument-value mt-3 text-2xl font-semibold">
                {metric.value}
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {metric.detail}
              </div>
            </article>
          ))}
        </section>
      )}

      <section className="grid gap-4 xl:grid-cols-2">
        {sections.map((section) => (
          <article key={section.title} className="instrument-panel p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-200">
                  {section.title}
                </h2>
                <p className="mt-2 max-w-xl text-xs leading-5 text-slate-400">
                  {section.description}
                </p>
              </div>
              <ArrowUpRight size={16} className="shrink-0 text-slate-600" />
            </div>

            <div className="mt-5 flex items-center gap-2 border-t border-[var(--border)] pt-3">
              <CircleHelp size={13} className="text-slate-500" />
              <span className="text-[11px] text-slate-500">
                {section.status ?? "Integration not configured"}
              </span>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
