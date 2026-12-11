"use client";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  BarChart,
  Bar,
} from "recharts";
export function RevenueChart({
  data,
}: {
  data: { date: string; revenue: number }[];
}) {
  if (!data.length)
    return (
      <div className="empty">
        No sales in this period. Real orders will appear here.
      </div>
    );
  return (
    <div
      role="img"
      aria-label="Daily sales chart in Pakistani rupees"
      className="chart"
    >
      <ResponsiveContainer width="100%" height={280}>
        <AreaChart data={data}>
          <defs>
            <linearGradient id="blue" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity={0.25} />
              <stop offset="100%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Area
            isAnimationActive={false}
            type="monotone"
            dataKey="revenue"
            stroke="#2563eb"
            fill="url(#blue)"
            strokeWidth={2}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function StatusChart({
  data,
}: {
  data: { name: string; count: number }[];
}) {
  return (
    <div className="chart" role="img" aria-label="Orders by status">
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data}>
          <XAxis dataKey="name" tick={{ fontSize: 9 }} />
          <YAxis allowDecimals={false} />
          <Tooltip />
          <Bar
            isAnimationActive={false}
            dataKey="count"
            fill="#2563eb"
            radius={[5, 5, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
