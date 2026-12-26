"use client";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import type { Entry } from "@/lib/data";
export default function Trend({ entries }: { entries: Entry[] }) {
  const days: Record<string, number> = {};
  for (const e of entries) days[e.date] = (days[e.date] || 0) + e.paise / 100;
  return (
    <>
      <p>Recorded value in INR by day for the evidence on this page.</p>
      <div className="graph">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={Object.entries(days).map(([date, inr]) => ({ date, inr }))}
          >
            <XAxis dataKey="date" />
            <YAxis width={80} />
            <Tooltip />
            <Bar dataKey="inr" fill="#2b1a1a" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </>
  );
}
