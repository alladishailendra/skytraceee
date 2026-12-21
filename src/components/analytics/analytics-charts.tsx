"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type Daily = {
  day: string;
  observations: number;
  analyses: number;
  temperature: number | null;
};

function EmptyState({ children }: { children: string }) {
  return (
    <div className="st-analytics-chart-empty">
      <span>{children}</span>
    </div>
  );
}

export function AnalyticsCharts({
  data,
  observationError,
  jobError,
  sensorError,
}: {
  data: Daily[];
  observationError: boolean;
  jobError: boolean;
  sensorError: boolean;
}) {
  const hasActivity = data.some((day) => day.observations > 0 || day.analyses > 0);
  const hasTemperature = data.some((day) => day.temperature !== null);

  const tooltipStyle = {
    background: "#f8f7f2",
    border: "1px solid rgba(35,55,66,.18)",
    borderRadius: 0,
    color: "#344b55",
    fontSize: 10,
    padding: "9px 12px",
  };

  return (
    <div className="st-analytics-charts">
      <section className="st-analytics-chart">
        <div className="st-analytics-chart__heading">
          <div>
            <span>01 / OBSERVATION & COMPUTATION</span>
            <h3>Research activity</h3>
            <p>Daily records created in SKYTRACE · last 14 UTC days</p>
          </div>
          <div className="st-analytics-chart__legend">
            <span><i className="legend-observations" />OBSERVATIONS</span>
            <span><i className="legend-jobs" />ANALYSIS JOBS</span>
          </div>
        </div>
        {observationError || jobError ? (
          <EmptyState>Activity data could not be loaded for this reporting window.</EmptyState>
        ) : hasActivity ? (
          <div className="st-analytics-chart__plot">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={3}>
                <CartesianGrid stroke="rgba(46,68,78,.10)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "#879499", fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fill: "#879499", fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "rgba(65,100,116,.06)" }} />
                <Legend />
                <Bar dataKey="observations" name="Observations" fill="#6c99aa" maxBarSize={13} radius={0} />
                <Bar dataKey="analyses" name="Analysis jobs" fill="#b4916d" maxBarSize={13} radius={0} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState>No observation uploads or analysis jobs were recorded in this 14-day window.</EmptyState>
        )}
      </section>

      <section className="st-analytics-chart">
        <div className="st-analytics-chart__heading">
          <div>
            <span>02 / ENVIRONMENTAL RECORDS</span>
            <h3>Temperature history</h3>
            <p>Arithmetic mean of stored temperature_c readings · °C</p>
          </div>
          <span className="st-analytics-chart__unit">°C / UTC DAILY MEAN</span>
        </div>
        {sensorError ? (
          <EmptyState>Temperature telemetry could not be loaded for this reporting window.</EmptyState>
        ) : hasTemperature ? (
          <div className="st-analytics-chart__plot">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <defs>
                  <linearGradient id="stTemperatureFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7fae9b" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#7fae9b" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="rgba(46,68,78,.10)" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: "#879499", fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "#879499", fontSize: 9 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="temperature"
                  name="Temperature °C"
                  stroke="#5f907c"
                  strokeWidth={1.8}
                  fill="url(#stTemperatureFill)"
                  connectNulls={false}
                  dot={{ r: 2, fill: "#5f907c", strokeWidth: 0 }}
                  activeDot={{ r: 4, fill: "#345f51" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState>No non-null temperature readings were recorded in this 14-day window.</EmptyState>
        )}
      </section>
    </div>
  );
}
