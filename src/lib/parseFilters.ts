import type { DashboardFilters } from "./types";

function splitCsv(val: string | null): string[] {
  if (!val) return [];
  return val
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function parseFiltersFromUrl(url: URL): DashboardFilters {
  const sp = url.searchParams;
  const gran = sp.get("granularity");
  const granularity: DashboardFilters["granularity"] =
    gran === "daily" || gran === "weekly" || gran === "monthly"
      ? gran
      : "monthly";

  return {
    startDate: sp.get("startDate") ?? "",
    endDate: sp.get("endDate") ?? "",
    outlets: splitCsv(sp.get("outlets")),
    groups: splitCsv(sp.get("groups")),
    orderTypes: splitCsv(sp.get("orderTypes")),
    settlements: splitCsv(sp.get("settlements")),
    granularity,
  };
}
