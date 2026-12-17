"use client";

import { useState } from "react";
import { formatHour, formatINR, formatNumber } from "@/lib/format";
import type { HeatmapCell } from "@/lib/types";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function HeatmapChart({ heatmap }: { heatmap: HeatmapCell[] }) {
  const [hovered, setHovered] = useState<HeatmapCell | null>(null);

  const cellMap = new Map<string, HeatmapCell>();
  let maxRev = 1;
  for (const c of heatmap) {
    cellMap.set(`${c.dayOfWeek}-${c.hour}`, c);
    if (c.revenue > maxRev) maxRev = c.revenue;
  }

  function getColor(rev: number): string {
    if (rev <= 0) return "bg-slate-900/80 border-slate-800/60";
    const ratio = rev / maxRev;
    if (ratio > 0.8) return "bg-emerald-400 border-emerald-300/60";
    if (ratio > 0.6) return "bg-emerald-500 border-emerald-400/50";
    if (ratio > 0.4) return "bg-emerald-600/85 border-emerald-500/40";
    if (ratio > 0.2) return "bg-emerald-800/80 border-emerald-700/40";
    return "bg-emerald-950/90 border-emerald-900/50";
  }

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            Peak Hour × Day-of-Week Demand Heatmap
          </h3>
          <p className="text-xs text-slate-400">
            Identify lunch &amp; dinner rush windows for kitchen staffing and prep planning
          </p>
        </div>

        <div className="min-h-[34px] flex items-center rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-1.5 text-xs">
          {hovered ? (
            <span className="text-slate-200 tabular-nums">
              <strong className="text-emerald-400">
                {DAYS[hovered.dayOfWeek]} {formatHour(hovered.hour)}
              </strong>{" "}
              · {formatINR(hovered.revenue)} · {formatNumber(hovered.orders)} bills
            </span>
          ) : (
            <span className="text-slate-500">
              Hover any cell to inspect exact revenue &amp; order count
            </span>
          )}
        </div>
      </div>

      <div className="overflow-x-auto pb-2">
        <div className="min-w-[740px] space-y-1.5">
          {/* Hour Header */}
          <div className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] text-slate-500 text-center">
            <div />
            {HOURS.map((h) => (
              <div key={h}>{h % 2 === 0 ? `${h}h` : ""}</div>
            ))}
          </div>

          {/* Rows */}
          {DAYS.map((dayName, dow) => (
            <div
              key={dayName}
              className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))] gap-1 items-center"
            >
              <div className="text-xs font-medium text-slate-400 pr-2 text-right">
                {dayName}
              </div>
              {HOURS.map((h) => {
                const cell = cellMap.get(`${dow}-${h}`) ?? {
                  dayOfWeek: dow,
                  hour: h,
                  revenue: 0,
                  orders: 0,
                };
                return (
                  <div
                    key={h}
                    onMouseEnter={() => setHovered(cell)}
                    onMouseLeave={() => setHovered(null)}
                    className={`h-8 rounded-md border transition-transform hover:scale-110 cursor-pointer ${getColor(
                      cell.revenue
                    )}`}
                    title={`${dayName} ${formatHour(h)}: ${formatINR(cell.revenue)} (${cell.orders} orders)`}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 text-[11px] text-slate-400">
        <span>Low</span>
        <span className="h-3 w-3 rounded bg-emerald-950 border border-emerald-900" />
        <span className="h-3 w-3 rounded bg-emerald-800" />
        <span className="h-3 w-3 rounded bg-emerald-600" />
        <span className="h-3 w-3 rounded bg-emerald-500" />
        <span className="h-3 w-3 rounded bg-emerald-400" />
        <span>Peak</span>
      </div>
    </div>
  );
}
