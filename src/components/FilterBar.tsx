"use client";

import { Calendar, Download, Filter, RotateCcw } from "lucide-react";
import type { DashboardFilters, FilterOptions } from "@/lib/types";

interface FilterBarProps {
  filters: DashboardFilters;
  options: FilterOptions;
  onChange: (next: DashboardFilters) => void;
  onReset: () => void;
  onExportCsv: () => void;
}

function MultiPillGroup({
  label,
  items,
  selected,
  onToggle,
}: {
  label: string;
  items: string[];
  selected: string[];
  onToggle: (val: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500 mr-1">
        {label}:
      </span>
      {items.map((item) => {
        const active = selected.includes(item);
        return (
          <button
            key={item}
            type="button"
            onClick={() => onToggle(item)}
            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
              active
                ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-sm"
                : "bg-slate-900/80 text-slate-400 border-slate-800 hover:border-slate-700 hover:text-slate-200"
            }`}
          >
            {item}
          </button>
        );
      })}
    </div>
  );
}

export function FilterBar({
  filters,
  options,
  onChange,
  onReset,
  onExportCsv,
}: FilterBarProps) {
  function toggleArray(
    key: "outlets" | "groups" | "orderTypes" | "settlements",
    val: string
  ) {
    const current = filters[key];
    const next = current.includes(val)
      ? current.filter((x) => x !== val)
      : [...current, val];
    onChange({ ...filters, [key]: next });
  }

  function applyPreset(days: number | null) {
    if (!days) {
      onChange({ ...filters, startDate: options.minDate, endDate: options.maxDate });
      return;
    }
    const end = new Date(options.maxDate);
    const start = new Date(end);
    start.setDate(start.getDate() - days + 1);
    const startStr = start.toISOString().slice(0, 10);
    onChange({
      ...filters,
      startDate: startStr < options.minDate ? options.minDate : startStr,
      endDate: options.maxDate,
    });
  }

  const activeFilterCount =
    filters.outlets.length +
    filters.groups.length +
    filters.orderTypes.length +
    filters.settlements.length +
    (filters.startDate !== options.minDate || filters.endDate !== options.maxDate
      ? 1
      : 0);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 backdrop-blur-md p-4 space-y-3">
      {/* Top Row: Date Range, Presets, Granularity, Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-300 bg-slate-950/70 border border-slate-800 rounded-xl px-3 py-1.5">
            <Calendar className="h-3.5 w-3.5 text-emerald-400" />
            <input
              type="date"
              value={filters.startDate || options.minDate}
              min={options.minDate}
              max={filters.endDate || options.maxDate}
              onChange={(e) =>
                onChange({ ...filters, startDate: e.target.value })
              }
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            />
            <span className="text-slate-600">→</span>
            <input
              type="date"
              value={filters.endDate || options.maxDate}
              min={filters.startDate || options.minDate}
              max={options.maxDate}
              onChange={(e) =>
                onChange({ ...filters, endDate: e.target.value })
              }
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1">
            {[
              { label: "All 12M", days: null },
              { label: "90D", days: 90 },
              { label: "30D", days: 30 },
              { label: "7D", days: 7 },
            ].map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p.days)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-950/60 border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700 cursor-pointer transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Granularity */}
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950/70 p-0.5">
            {(["daily", "weekly", "monthly"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => onChange({ ...filters, granularity: g })}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                  filters.granularity === g
                    ? "bg-emerald-500 text-slate-950 font-semibold"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {g}
              </button>
            ))}
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium border border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset ({activeFilterCount})
            </button>
          )}

          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/25 cursor-pointer transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Dimension Pills */}
      <div className="pt-2 border-t border-slate-800/70 flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Filter className="h-3.5 w-3.5 text-slate-500" />
          </div>
          <MultiPillGroup
            label="Outlets"
            items={options.outlets}
            selected={filters.outlets}
            onToggle={(v) => toggleArray("outlets", v)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-5">
          <MultiPillGroup
            label="Order Type"
            items={options.orderTypes}
            selected={filters.orderTypes}
            onToggle={(v) => toggleArray("orderTypes", v)}
          />
          <MultiPillGroup
            label="Settlement"
            items={options.settlements}
            selected={filters.settlements}
            onToggle={(v) => toggleArray("settlements", v)}
          />
        </div>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-5">
          <MultiPillGroup
            label="Menu Group"
            items={options.groups}
            selected={filters.groups}
            onToggle={(v) => toggleArray("groups", v)}
          />
        </div>
      </div>
    </div>
  );
}
