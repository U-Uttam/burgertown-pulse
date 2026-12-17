import type {
  ChannelMetric,
  GroupMetric,
  HeatmapCell,
  InsightCard,
  KpiSummary,
  OutletMetric,
} from "./types";

function formatINR(value: number): string {
  if (value >= 1e7) return `₹${(value / 1e7).toFixed(2)} Cr`;
  if (value >= 1e5) return `₹${(value / 1e5).toFixed(2)} L`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function formatHour(hour: number): string {
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:00 ${suffix}`;
}

/**
 * Generates statistical & operational insights directly from the active filtered slice.
 */
export function generateInsights(params: {
  kpis: KpiSummary;
  outlets: OutletMetric[];
  groups: GroupMetric[];
  channels: ChannelMetric[];
  heatmap: HeatmapCell[];
}): InsightCard[] {
  const { kpis, outlets, groups, channels, heatmap } = params;
  const insights: InsightCard[] = [];

  if (kpis.uniqueBills === 0) {
    return [
      {
        id: "empty",
        category: "operations",
        title: "No Matching Orders",
        metric: "0 Bills",
        description: "Adjust your active filters to view operational insights.",
        tone: "neutral",
      },
    ];
  }

  // 1. Outlet Concentration & AOV Leader
  if (outlets.length > 0) {
    const leader = outlets[0];
    const highestAov = [...outlets].sort((a, b) => b.aov - a.aov)[0];
    insights.push({
      id: "outlet-leader",
      category: "revenue",
      title: "Top Revenue & Ticket Leader",
      metric: `${leader.outletName} (${leader.revenueShare.toFixed(1)}%)`,
      description: `${leader.outletName} drives ${formatINR(leader.revenue)} across ${leader.orders.toLocaleString("en-IN")} bills. ${highestAov.outletName} posts the highest AOV at ₹${highestAov.aov.toFixed(0)}.`,
      tone: "highlight",
    });
  }

  // 2. Weekend vs Weekday Lift
  let weekendRev = 0;
  let weekendDays = 0;
  let weekdayRev = 0;
  let weekdayDays = 0;
  const dowTotals = new Map<number, number>();
  for (const cell of heatmap) {
    dowTotals.set(cell.dayOfWeek, (dowTotals.get(cell.dayOfWeek) ?? 0) + cell.revenue);
  }
  for (const [dow, rev] of dowTotals.entries()) {
    if (dow >= 5) {
      weekendRev += rev;
      weekendDays += 1;
    } else {
      weekdayRev += rev;
      weekdayDays += 1;
    }
  }
  if (weekendDays > 0 && weekdayDays > 0 && weekdayRev > 0) {
    const avgWeekend = weekendRev / weekendDays;
    const avgWeekday = weekdayRev / weekdayDays;
    const liftPct = ((avgWeekend - avgWeekday) / avgWeekday) * 100;
    insights.push({
      id: "weekend-lift",
      category: "operations",
      title: liftPct >= 0 ? "Weekend Demand Surge" : "Weekday Demand Dominance",
      metric: `${liftPct >= 0 ? "+" : ""}${liftPct.toFixed(1)}% / day`,
      description: `Weekend days average ${formatINR(avgWeekend)}/day vs ${formatINR(avgWeekday)}/day on weekdays. Peak rush hits around ${formatHour(kpis.peakHour)}.`,
      tone: liftPct > 10 ? "positive" : "neutral",
    });
  }

  // 3. Menu Anchor
  if (groups.length > 0) {
    const topGroup = groups[0];
    const combos = groups.find((g) => g.menuGroup === "Combos");
    insights.push({
      id: "menu-anchor",
      category: "menu",
      title: "Category Revenue Anchor",
      metric: `${topGroup.menuGroup} (${topGroup.revenueShare.toFixed(1)}%)`,
      description: `${topGroup.menuGroup} leads with ${topGroup.units.toLocaleString("en-IN")} units sold (${formatINR(topGroup.revenue)}).${combos ? ` Combos contribute ${combos.revenueShare.toFixed(1)}% of revenue.` : ""}`,
      tone: "positive",
    });
  }

  // 4. Channel & Aggregator Mix
  if (channels.length > 0) {
    const totalRev = channels.reduce((acc, c) => acc + c.revenue, 0);
    const deliveryRev = channels
      .filter((c) => c.orderType === "Delivery")
      .reduce((acc, c) => acc + c.revenue, 0);
    const dineInRev = channels
      .filter((c) => c.orderType === "Dine-In")
      .reduce((acc, c) => acc + c.revenue, 0);
    const deliveryShare = totalRev > 0 ? (deliveryRev / totalRev) * 100 : 0;
    const dineInShare = totalRev > 0 ? (dineInRev / totalRev) * 100 : 0;
    insights.push({
      id: "channel-mix",
      category: "channel",
      title: "Dine-In vs. Delivery Split",
      metric: `${dineInShare.toFixed(1)}% Dine-In · ${deliveryShare.toFixed(1)}% Delivery`,
      description: `Average basket size is ₹${kpis.avgOrderValue.toFixed(0)} with ${kpis.avgItemsPerOrder.toFixed(2)} items per bill across ${kpis.uniqueBills.toLocaleString("en-IN")} orders.`,
      tone: "neutral",
    });
  }

  return insights;
}
