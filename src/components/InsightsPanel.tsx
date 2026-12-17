"use client";

import { Sparkles } from "lucide-react";
import type { InsightCard } from "@/lib/types";

export function InsightsPanel({ insights }: { insights: InsightCard[] }) {
  return (
    <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-950/20 via-slate-900/60 to-slate-900/60 p-4">
      <div className="flex items-center gap-2 mb-3">
        <Sparkles className="h-4 w-4 text-emerald-400" />
        <h2 className="text-sm font-semibold text-white">
          Automated Operational Insights
        </h2>
        <span className="text-[11px] text-slate-400">
          · Dynamically computed from active filter slice
        </span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
        {insights.map((ins) => (
          <div
            key={ins.id}
            className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5"
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                {ins.category}
              </span>
              <span className="text-xs font-bold text-white tabular-nums">
                {ins.metric}
              </span>
            </div>
            <h3 className="text-xs font-semibold text-slate-200 mb-1">
              {ins.title}
            </h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              {ins.description}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
