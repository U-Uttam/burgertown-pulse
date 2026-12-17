"use client";

import { useEffect, useState } from "react";
import {
  Activity,
  BarChart3,
  Cpu,
  Flame,
  LogOut,
  Receipt,
  Sparkles,
  UtensilsCrossed,
  Zap,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";
import type { AnalyticsResponse, DashboardFilters } from "@/lib/types";
import { ArchitectureView } from "./ArchitectureView";
import { AuthGate } from "./AuthGate";
import { FilterBar } from "./FilterBar";
import { HeatmapChart } from "./HeatmapChart";
import { InsightsPanel } from "./InsightsPanel";
import { KpiGrid } from "./KpiGrid";
import { MenuAnalytics } from "./MenuAnalytics";
import { OrderExplorer } from "./OrderExplorer";
import { OverviewCharts } from "./OverviewCharts";

type TabId = "overview" | "heatmap" | "menu" | "orders" | "architecture";

const TABS: { id: TabId; label: string; icon: typeof BarChart3 }[] = [
  { id: "overview", label: "Executive Overview", icon: BarChart3 },
  { id: "heatmap", label: "Operations & Heatmap", icon: Flame },
  { id: "menu", label: "Menu & Market Basket", icon: UtensilsCrossed },
  { id: "orders", label: "Order Explorer", icon: Receipt },
  { id: "architecture", label: "Architecture", icon: Cpu },
];

export function DashboardClient({
  initialUser,
  initialData,
}: {
  initialUser: Omit<SessionUser, "exp"> | null;
  initialData: AnalyticsResponse | null;
}) {
  const [user, setUser] = useState(initialUser);
  const [data, setData] = useState<AnalyticsResponse | null>(initialData);
  const [tab, setTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(false);

  const defaultFilters: DashboardFilters = {
    startDate: initialData?.options.minDate ?? "",
    endDate: initialData?.options.maxDate ?? "",
    outlets: [],
    groups: [],
    orderTypes: [],
    settlements: [],
    granularity: "monthly",
  };

  const [filters, setFilters] = useState<DashboardFilters>(defaultFilters);

  function buildQueryString(f: DashboardFilters): string {
    const sp = new URLSearchParams();
    if (f.startDate) sp.set("startDate", f.startDate);
    if (f.endDate) sp.set("endDate", f.endDate);
    if (f.outlets.length) sp.set("outlets", f.outlets.join(","));
    if (f.groups.length) sp.set("groups", f.groups.join(","));
    if (f.orderTypes.length) sp.set("orderTypes", f.orderTypes.join(","));
    if (f.settlements.length) sp.set("settlements", f.settlements.join(","));
    sp.set("granularity", f.granularity);
    return sp.toString();
  }

  useEffect(() => {
    if (!user) return;
    const qs = buildQueryString(filters);
    let cancelled = false;
    setLoading(true);
    fetch(`/api/analytics?${qs}`)
      .then((r) => r.json())
      .then((res: AnalyticsResponse) => {
        if (cancelled) return;
        setData(res);
        if (!filters.startDate && res.options) {
          setFilters((prev) => ({
            ...prev,
            startDate: res.options.minDate,
            endDate: res.options.maxDate,
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, filters]);

  async function handleLogout() {
    await fetch("/api/auth", { method: "DELETE" });
    setUser(null);
  }

  function handleExportCsv() {
    const qs = buildQueryString(filters);
    window.location.href = `/api/export?${qs}`;
  }

  if (!user) {
    return (
      <AuthGate
        onSuccess={(u) => {
          setUser(u);
        }}
      />
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm">
        <Activity className="h-4 w-4 animate-spin mr-2 text-emerald-400" />
        Loading 300,000 POS records...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#090d16]/85 backdrop-blur-xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-md shadow-emerald-500/20">
              <Sparkles className="h-4 w-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-bold tracking-tight text-white">
                  Burger Town Pulse
                </h1>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                  300K POS Dataset
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Bengaluru 6-Outlet Revenue &amp; Operations Intelligence
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Live Query Latency Badge */}
            <div
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-800 bg-slate-900/90 text-[11px] tabular-nums"
              title="Backend SQLite query execution time"
            >
              <Zap
                className={`h-3 w-3 ${
                  data.meta.cacheHit ? "text-amber-400" : "text-emerald-400"
                }`}
              />
              <span className="text-slate-300 font-medium">
                {data.meta.queryMs.toFixed(1)}ms
              </span>
              <span className="text-slate-500">
                · {data.meta.cacheHit ? "LRU Cache" : "SQLite"}
              </span>
              {loading && (
                <Activity className="h-3 w-3 animate-spin text-emerald-400 ml-1" />
              )}
            </div>

            <div className="hidden sm:flex flex-col items-end text-right mr-1">
              <span className="text-xs font-medium text-slate-200">
                {user.name}
              </span>
              <span className="text-[10px] text-slate-500">{user.role}</span>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-800 bg-slate-900/80 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer transition-colors"
              title="Sign out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 flex items-center gap-1 overflow-x-auto pb-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  active
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/40"
                    : "text-slate-400 hover:text-slate-200 hover:bg-slate-900/70 border border-transparent"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
        {tab !== "architecture" && (
          <>
            <FilterBar
              filters={filters}
              options={data.options}
              onChange={setFilters}
              onReset={() =>
                setFilters({
                  startDate: data.options.minDate,
                  endDate: data.options.maxDate,
                  outlets: [],
                  groups: [],
                  orderTypes: [],
                  settlements: [],
                  granularity: "monthly",
                })
              }
              onExportCsv={handleExportCsv}
            />

            <KpiGrid kpis={data.kpis} />
            <InsightsPanel insights={data.insights} />
          </>
        )}

        {tab === "overview" && (
          <OverviewCharts
            trends={data.trends}
            outlets={data.outlets}
            channels={data.channels}
          />
        )}

        {tab === "heatmap" && <HeatmapChart heatmap={data.heatmap} />}

        {tab === "menu" && (
          <MenuAnalytics
            groups={data.groups}
            topItems={data.topItems}
            marketBasket={data.marketBasket}
          />
        )}

        {tab === "orders" && <OrderExplorer filters={filters} />}

        {tab === "architecture" && <ArchitectureView />}
      </main>
    </div>
  );
}
