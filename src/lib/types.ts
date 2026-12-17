export interface DashboardFilters {
  startDate: string;
  endDate: string;
  outlets: string[];
  groups: string[];
  orderTypes: string[];
  settlements: string[];
  granularity: "daily" | "weekly" | "monthly";
}

export interface FilterOptions {
  minDate: string;
  maxDate: string;
  outlets: string[];
  groups: string[];
  orderTypes: string[];
  settlements: string[];
}

export interface KpiSummary {
  totalRevenue: number;
  uniqueBills: number;
  totalLineItems: number;
  totalUnitsSold: number;
  avgOrderValue: number;
  avgItemsPerOrder: number;
  peakHour: number;
  topOutlet: string;
  topOutletShare: number;
}

export interface TrendPoint {
  period: string;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
}

export interface OutletMetric {
  outletName: string;
  revenue: number;
  orders: number;
  units: number;
  aov: number;
  revenueShare: number;
  avgItemsPerOrder: number;
}

export interface GroupMetric {
  menuGroup: string;
  revenue: number;
  units: number;
  lineItems: number;
  revenueShare: number;
  avgPrice: number;
}

export interface ItemMetric {
  item: string;
  menuGroup: string;
  revenue: number;
  units: number;
  avgPrice: number;
}

export interface ChannelMetric {
  orderType: string;
  settlement: string;
  revenue: number;
  orders: number;
  aov: number;
}

export interface HeatmapCell {
  dayOfWeek: number; // 0=Mon .. 6=Sun
  hour: number;      // 0..23
  revenue: number;
  orders: number;
}

export interface MarketBasketPair {
  itemA: string;
  itemB: string;
  groupA: string;
  groupB: string;
  pairCount: number;
}

export interface InsightCard {
  id: string;
  category: "revenue" | "operations" | "menu" | "channel";
  title: string;
  metric: string;
  description: string;
  tone: "positive" | "neutral" | "highlight";
}

export interface AnalyticsResponse {
  kpis: KpiSummary;
  trends: TrendPoint[];
  outlets: OutletMetric[];
  groups: GroupMetric[];
  topItems: ItemMetric[];
  channels: ChannelMetric[];
  heatmap: HeatmapCell[];
  marketBasket: MarketBasketPair[];
  insights: InsightCard[];
  options: FilterOptions;
  meta: {
    queryMs: number;
    cacheHit: boolean;
    generatedAt: string;
  };
}

export interface OrderSummary {
  billNo: number;
  outletName: string;
  orderDatetime: string;
  orderType: string;
  settlement: string;
  itemCount: number;
  lineCount: number;
  billTotal: number;
}

export interface OrderLineItem {
  id: number;
  menuGroup: string;
  item: string;
  price: number;
  quantity: number;
  lineRevenue: number;
}
