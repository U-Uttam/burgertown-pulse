"use client";

import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatINR, formatNumber } from "@/lib/format";
import type { ChannelMetric, OutletMetric, TrendPoint } from "@/lib/types";

export function OverviewCharts({
  trends,
  outlets,
  channels,
}: {
  trends: TrendPoint[];
  outlets: OutletMetric[];
  channels: ChannelMetric[];
}) {
  // Aggregate channel matrix by Order Type for stacked chart
  const channelByType = new Map<
    string,
    { orderType: string; [settlement: string]: string | number }
  >();
  const settlementSet = new Set<string>();
  for (const c of channels) {
    settlementSet.add(c.settlement);
    const existing = channelByType.get(c.orderType) ?? {
      orderType: c.orderType,
    };
    existing[c.settlement] =
      Number(existing[c.settlement] ?? 0) + c.revenue;
    channelByType.set(c.orderType, existing);
  }
  const channelChartData = Array.from(channelByType.values());
  const settlements = Array.from(settlementSet);
  const SETTLEMENT_COLORS: Record<string, string> = {
    "Cash/Card/Coupon": "#10b981",
    ZomatoPay: "#f43f5e",
    SwiggyPay: "#f59e0b",
    Dineout: "#38bdf8",
  };

  return (
    <div className="space-y-5">
      {/* Revenue & Orders Trend */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-semibold text-white">
              Revenue &amp; Order Volume Trend
            </h3>
            <p className="text-xs text-slate-400">
              Dual-axis view of gross revenue (₹) and unique bills (`BillNo`)
            </p>
          </div>
        </div>
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={trends}>
              <defs>
                <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="period"
                stroke="#64748b"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
              />
              <YAxis
                yAxisId="left"
                stroke="#10b981"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v) => formatINR(Number(v), true)}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#38bdf8"
                tick={{ fill: "#94a3b8", fontSize: 11 }}
                tickFormatter={(v) => formatNumber(Number(v))}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#0f172a",
                  borderColor: "#334155",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
                formatter={(value, name) => {
                  if (name === "Revenue") return [formatINR(Number(value)), name];
                  return [formatNumber(Number(value)), name];
                }}
              />
              <Legend wrapperStyle={{ fontSize: "12px" }} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#10b981"
                strokeWidth={2}
                fill="url(#revGrad)"
              />
              <Line
                yAxisId="right"
                type="monotone"
                dataKey="orders"
                name="Unique Orders"
                stroke="#38bdf8"
                strokeWidth={2}
                dot={trends.length <= 24}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Outlet Performance & Channel Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Outlet Bar Chart */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-base font-semibold text-white mb-1">
            Outlet Revenue Performance
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Bengaluru store comparison ranked by gross revenue
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={outlets} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => formatINR(Number(v), true)}
                />
                <YAxis
                  type="category"
                  dataKey="outletName"
                  stroke="#64748b"
                  width={95}
                  tick={{ fill: "#e2e8f0", fontSize: 12 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                  formatter={(v) => [formatINR(Number(v)), "Revenue"]}
                />
                <Bar
                  dataKey="revenue"
                  fill="#10b981"
                  radius={[0, 6, 6, 0]}
                  barSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Channel x Settlement Stacked Bar */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-base font-semibold text-white mb-1">
            Order Type × Settlement Channel
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Revenue split across Dine-In, Delivery, and Takeaway payment modes
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={channelChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  dataKey="orderType"
                  stroke="#64748b"
                  tick={{ fill: "#e2e8f0", fontSize: 12 }}
                />
                <YAxis
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => formatINR(Number(v), true)}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                  formatter={(v) => formatINR(Number(v))}
                />
                <Legend wrapperStyle={{ fontSize: "12px" }} />
                {settlements.map((s) => (
                  <Bar
                    key={s}
                    dataKey={s}
                    stackId="a"
                    fill={SETTLEMENT_COLORS[s] ?? "#8b5cf6"}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Outlet Leaderboard Table */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 overflow-x-auto">
        <h3 className="text-base font-semibold text-white mb-3">
          Outlet Unit Economics Leaderboard
        </h3>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b border-slate-800 text-xs uppercase tracking-wider text-slate-400">
              <th className="py-2.5 px-3">Outlet</th>
              <th className="py-2.5 px-3 text-right">Revenue</th>
              <th className="py-2.5 px-3 text-right">Share</th>
              <th className="py-2.5 px-3 text-right">Unique Orders</th>
              <th className="py-2.5 px-3 text-right">AOV</th>
              <th className="py-2.5 px-3 text-right">Items / Bill</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 tabular-nums">
            {outlets.map((o) => (
              <tr key={o.outletName} className="hover:bg-slate-800/30">
                <td className="py-2.5 px-3 font-medium text-white">
                  {o.outletName}
                </td>
                <td className="py-2.5 px-3 text-right text-emerald-400 font-semibold">
                  {formatINR(o.revenue)}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-300">
                  {o.revenueShare.toFixed(1)}%
                </td>
                <td className="py-2.5 px-3 text-right text-slate-300">
                  {formatNumber(o.orders)}
                </td>
                <td className="py-2.5 px-3 text-right text-amber-300">
                  {formatINR(o.aov)}
                </td>
                <td className="py-2.5 px-3 text-right text-slate-300">
                  {o.avgItemsPerOrder.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
