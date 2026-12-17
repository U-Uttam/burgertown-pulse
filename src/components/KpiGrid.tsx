"use client";

import {
  IndianRupee,
  Receipt,
  ShoppingBag,
  TrendingUp,
  Clock,
  MapPin,
} from "lucide-react";
import { formatHour, formatINR, formatNumber } from "@/lib/format";
import type { KpiSummary } from "@/lib/types";

export function KpiGrid({ kpis }: { kpis: KpiSummary }) {
  const cards = [
    {
      label: "Total Revenue",
      value: formatINR(kpis.totalRevenue, true),
      sub: `${formatINR(kpis.totalRevenue)} exact`,
      icon: IndianRupee,
      accent: "text-emerald-400 bg-emerald-500/10 border-emerald-500/20",
    },
    {
      label: "Unique Orders (Bills)",
      value: formatNumber(kpis.uniqueBills),
      sub: `${formatNumber(kpis.totalLineItems)} line items`,
      icon: Receipt,
      accent: "text-sky-400 bg-sky-500/10 border-sky-500/20",
    },
    {
      label: "True Avg Order Value",
      value: formatINR(kpis.avgOrderValue),
      sub: `Grouped by BillNo`,
      icon: TrendingUp,
      accent: "text-amber-400 bg-amber-500/10 border-amber-500/20",
    },
    {
      label: "Avg Items / Bill",
      value: kpis.avgItemsPerOrder.toFixed(2),
      sub: `${formatNumber(kpis.totalUnitsSold)} total units`,
      icon: ShoppingBag,
      accent: "text-violet-400 bg-violet-500/10 border-violet-500/20",
    },
    {
      label: "Peak Rush Hour",
      value: formatHour(kpis.peakHour),
      sub: "Highest revenue hour",
      icon: Clock,
      accent: "text-rose-400 bg-rose-500/10 border-rose-500/20",
    },
    {
      label: "Top Outlet",
      value: kpis.topOutlet,
      sub: `${kpis.topOutletShare.toFixed(1)}% revenue share`,
      icon: MapPin,
      accent: "text-teal-400 bg-teal-500/10 border-teal-500/20",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.label}
            className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4 hover:border-slate-700/80 transition-colors"
          >
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-slate-400">
                {c.label}
              </span>
              <div
                className={`h-8 w-8 rounded-lg border flex items-center justify-center ${c.accent}`}
              >
                <Icon className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold tracking-tight text-white tabular-nums truncate">
              {c.value}
            </div>
            <div className="text-[11px] text-slate-500 mt-1 tabular-nums truncate">
              {c.sub}
            </div>
          </div>
        );
      })}
    </div>
  );
}
