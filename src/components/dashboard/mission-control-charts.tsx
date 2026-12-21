"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type DailyRecord = {
  day: string;
  observations: number;
  analyses: number;
  temperature: number | null;
};

export function MissionControlCharts({ data }: { data: DailyRecord[] }) {
  const hasActivity = data.some(
    (item) => item.observations > 0 || item.analyses > 0
  );
  const hasTemperature = data.some((item) => item.temperature !== null);

  const tooltipStyle = {
    background: "#171a19",
    border: "1px solid rgba(214,154,87,.25)",
    borderRadius: 4,
    color: "#e8e6de",
    fontSize: 11,
  };

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <section className="instrument-panel p-4 sm:p-5">
        <div className="instrument-label">01 / Observation activity</div>
        <h2 className="mt-2 text-base text-[var(--foreground)]">
          Research activity
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Recorded observations and analysis jobs · 14 days
        </p>

        {hasActivity ? (
          <div className="mt-5 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data}>
                <CartesianGrid
                  stroke="rgba(210,211,199,.09)"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#92968e", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: "#92968e", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar
                  dataKey="observations"
                  name="Observations"
                  fill="#d69a57"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey="analyses"
                  name="Analysis jobs"
                  fill="#91a18c"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState>
            No observation or analysis activity recorded in this period.
          </EmptyState>
        )}
      </section>

      <section className="instrument-panel p-4 sm:p-5">
        <div className="instrument-label">02 / Environment telemetry</div>
        <h2 className="mt-2 text-base text-[var(--foreground)]">
          Temperature history
        </h2>
        <p className="mt-1 text-xs text-[var(--muted)]">
          Average recorded sensor temperature · °C
        </p>

        {hasTemperature ? (
          <div className="mt-5 h-[250px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data}>
                <defs>
                  <linearGradient
                    id="missionTemperature"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#91a18c"
                      stopOpacity={0.3}
                    />
                    <stop
                      offset="100%"
                      stopColor="#91a18c"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  stroke="rgba(210,211,199,.09)"
                  vertical={false}
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: "#92968e", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: "#92968e", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature °C"
                  stroke="#91a18c"
                  strokeWidth={2}
                  fill="url(#missionTemperature)"
                  connectNulls={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState>
            No temperature telemetry has been recorded. Connect a reporting
            sensor to populate this chart.
          </EmptyState>
        )}
      </section>
    </div>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-5 flex h-[250px] items-center justify-center border border-dashed border-[var(--border)] px-8 text-center text-xs leading-6 text-[var(--muted)]">
      {children}
    </div>
  );
}
