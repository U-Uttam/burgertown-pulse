"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ShoppingBasket } from "lucide-react";
import { formatINR, formatNumber } from "@/lib/format";
import type { GroupMetric, ItemMetric, MarketBasketPair } from "@/lib/types";

const GROUP_COLORS = [
  "#10b981",
  "#38bdf8",
  "#f59e0b",
  "#a855f7",
  "#f43f5e",
  "#14b8a6",
  "#6366f1",
];

export function MenuAnalytics({
  groups,
  topItems,
  marketBasket,
}: {
  groups: GroupMetric[];
  topItems: ItemMetric[];
  marketBasket: MarketBasketPair[];
}) {
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Category Donut */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-base font-semibold text-white mb-1">
            Menu Category Revenue Mix
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Share of revenue across all 7 menu groups
          </p>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={groups}
                  dataKey="revenue"
                  nameKey="menuGroup"
                  cx="50%"
                  cy="50%"
                  innerRadius={64}
                  outerRadius={104}
                  paddingAngle={2}
                >
                  {groups.map((entry, idx) => (
                    <Cell
                      key={entry.menuGroup}
                      fill={GROUP_COLORS[idx % GROUP_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#334155",
                    borderRadius: "12px",
                    fontSize: "12px",
                  }}
                  formatter={(v) => formatINR(Number(v))}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-2">
            {groups.map((g, idx) => (
              <div
                key={g.menuGroup}
                className="flex items-center gap-2 text-xs bg-slate-950/50 rounded-lg px-2.5 py-1.5 border border-slate-800/60"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: GROUP_COLORS[idx % GROUP_COLORS.length],
                  }}
                />
                <span className="text-slate-300 truncate">{g.menuGroup}</span>
                <span className="ml-auto text-slate-400 tabular-nums">
                  {g.revenueShare.toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Top 12 Items */}
        <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
          <h3 className="text-base font-semibold text-white mb-1">
            Top 12 Revenue-Generating Items
          </h3>
          <p className="text-xs text-slate-400 mb-4">
            Best-performing SKUs in the active filter slice
          </p>
          <div className="h-88 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={topItems}
                layout="vertical"
                margin={{ left: 30, right: 16 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                <XAxis
                  type="number"
                  stroke="#64748b"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  tickFormatter={(v) => formatINR(Number(v), true)}
                />
                <YAxis
                  type="category"
                  dataKey="item"
                  width={150}
                  stroke="#64748b"
                  tick={{ fill: "#e2e8f0", fontSize: 11 }}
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
                  fill="#38bdf8"
                  radius={[0, 6, 6, 0]}
                  barSize={18}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Market Basket Co-occurrence */}
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 mb-1">
          <ShoppingBasket className="h-4 w-4 text-amber-400" />
          <h3 className="text-base font-semibold text-white">
            Market Basket Analysis (Frequently Bought Together)
          </h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Top item pairs co-occurring in the same `BillNo` — ideal for bundle &amp; upsell design
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {marketBasket.map((pair, idx) => (
            <div
              key={`${pair.itemA}-${pair.itemB}`}
              className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] text-slate-500 mb-0.5">
                  #{idx + 1} · {pair.groupA} + {pair.groupB}
                </div>
                <div className="text-xs font-semibold text-slate-200 truncate">
                  {pair.itemA}
                </div>
                <div className="text-xs text-emerald-400 truncate">
                  + {pair.itemB}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="text-sm font-bold text-white tabular-nums">
                  {formatNumber(pair.pairCount)}
                </div>
                <div className="text-[10px] text-slate-500">co-orders</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
