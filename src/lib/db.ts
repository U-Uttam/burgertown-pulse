import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { analyticsCache } from "./cache";
import { generateInsights } from "./insights";
import type {
  AnalyticsResponse,
  ChannelMetric,
  DashboardFilters,
  FilterOptions,
  GroupMetric,
  HeatmapCell,
  ItemMetric,
  KpiSummary,
  MarketBasketPair,
  OrderLineItem,
  OrderSummary,
  OutletMetric,
  TrendPoint,
} from "./types";

const DB_PATH = path.join(process.cwd(), "data", "burgertown.db");

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (!dbInstance) {
    dbInstance = new DatabaseSync(DB_PATH, { readOnly: true });
    dbInstance.exec("PRAGMA cache_size = -32000;");
    dbInstance.exec("PRAGMA temp_store = MEMORY;");
  }
  return dbInstance;
}

interface WhereClause {
  sql: string;
  params: (string | number)[];
}

function buildWhere(
  filters: Omit<DashboardFilters, "granularity">,
  includeGroups: boolean
): WhereClause {
  const clauses: string[] = [];
  const params: (string | number)[] = [];

  if (filters.startDate) {
    clauses.push("order_date >= ?");
    params.push(filters.startDate);
  }
  if (filters.endDate) {
    clauses.push("order_date <= ?");
    params.push(filters.endDate);
  }
  if (filters.outlets.length > 0) {
    clauses.push(`outlet_name IN (${filters.outlets.map(() => "?").join(",")})`);
    params.push(...filters.outlets);
  }
  if (filters.orderTypes.length > 0) {
    clauses.push(`order_type IN (${filters.orderTypes.map(() => "?").join(",")})`);
    params.push(...filters.orderTypes);
  }
  if (filters.settlements.length > 0) {
    clauses.push(`settlement IN (${filters.settlements.map(() => "?").join(",")})`);
    params.push(...filters.settlements);
  }
  if (includeGroups && filters.groups.length > 0) {
    clauses.push(`menu_group IN (${filters.groups.map(() => "?").join(",")})`);
    params.push(...filters.groups);
  }

  return {
    sql: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

export function getFilterOptions(): FilterOptions {
  const cacheKey = "filter_options";
  const cached = analyticsCache.get(cacheKey) as FilterOptions | null;
  if (cached) return cached;

  const db = getDb();
  const range = db
    .prepare("SELECT MIN(order_date) AS minDate, MAX(order_date) AS maxDate FROM orders")
    .get() as { minDate: string; maxDate: string };

  const outlets = (
    db.prepare("SELECT DISTINCT outlet_name AS v FROM orders ORDER BY v").all() as { v: string }[]
  ).map((r) => r.v);
  const groups = (
    db.prepare("SELECT DISTINCT menu_group AS v FROM order_items ORDER BY v").all() as { v: string }[]
  ).map((r) => r.v);
  const orderTypes = (
    db.prepare("SELECT DISTINCT order_type AS v FROM orders ORDER BY v").all() as { v: string }[]
  ).map((r) => r.v);
  const settlements = (
    db.prepare("SELECT DISTINCT settlement AS v FROM orders ORDER BY v").all() as { v: string }[]
  ).map((r) => r.v);

  const result: FilterOptions = {
    minDate: range.minDate,
    maxDate: range.maxDate,
    outlets,
    groups,
    orderTypes,
    settlements,
  };
  analyticsCache.set(cacheKey, result);
  return result;
}

export function getAnalytics(filters: DashboardFilters): AnalyticsResponse {
  const t0 = performance.now();
  const cacheKey = `analytics:${JSON.stringify(filters)}`;
  const cached = analyticsCache.get(cacheKey) as AnalyticsResponse | null;
  if (cached) {
    return {
      ...cached,
      meta: {
        ...cached.meta,
        queryMs: Number((performance.now() - t0).toFixed(2)),
        cacheHit: true,
      },
    };
  }

  const db = getDb();
  const options = getFilterOptions();
  const hasGroupFilter = filters.groups.length > 0;
  const itemWhere = buildWhere(filters, true);
  const orderWhere = buildWhere(filters, false);

  // Use materialized `orders` table when no menu_group filter is active for maximum speed
  const baseTable = hasGroupFilter ? "order_items" : "orders";
  const baseWhere = hasGroupFilter ? itemWhere : orderWhere;

  // 1. KPIs
  const itemAgg = db
    .prepare(
      `SELECT
        COALESCE(SUM(line_revenue), 0) AS totalRevenue,
        COUNT(*) AS totalLineItems,
        COALESCE(SUM(quantity), 0) AS totalUnitsSold,
        COUNT(DISTINCT bill_no) AS uniqueBills
      FROM order_items ${itemWhere.sql}`
    )
    .get(...itemWhere.params) as {
      totalRevenue: number;
      totalLineItems: number;
      totalUnitsSold: number;
      uniqueBills: number;
    };

  const uniqueBills = itemAgg.uniqueBills;
  const totalRevenue = Number(itemAgg.totalRevenue);
  const avgOrderValue = uniqueBills > 0 ? totalRevenue / uniqueBills : 0;
  const avgItemsPerOrder = uniqueBills > 0 ? itemAgg.totalUnitsSold / uniqueBills : 0;

  // Peak hour
  const peakHourRow = db
    .prepare(
      `SELECT order_hour AS peakHour, SUM(${hasGroupFilter ? "line_revenue" : "bill_total"}) AS rev
       FROM ${baseTable} ${baseWhere.sql}
       GROUP BY order_hour
       ORDER BY rev DESC
       LIMIT 1`
    )
    .get(...baseWhere.params) as { peakHour: number; rev: number } | undefined;

  // 2. Trends
  let periodExpr = "order_date";
  if (filters.granularity === "monthly") {
    periodExpr = "substr(order_date, 1, 7)";
  } else if (filters.granularity === "weekly") {
    periodExpr = "strftime('%Y-W%W', order_date)";
  }

  const trends = db
    .prepare(
      hasGroupFilter
        ? `SELECT
            ${periodExpr} AS period,
            ROUND(SUM(line_revenue), 2) AS revenue,
            COUNT(DISTINCT bill_no) AS orders,
            SUM(quantity) AS units,
            ROUND(SUM(line_revenue) * 1.0 / MAX(COUNT(DISTINCT bill_no), 1), 2) AS aov
          FROM order_items ${itemWhere.sql}
          GROUP BY period
          ORDER BY period ASC`
        : `SELECT
            ${periodExpr} AS period,
            ROUND(SUM(bill_total), 2) AS revenue,
            COUNT(*) AS orders,
            SUM(item_count) AS units,
            ROUND(SUM(bill_total) * 1.0 / MAX(COUNT(*), 1), 2) AS aov
          FROM orders ${orderWhere.sql}
          GROUP BY period
          ORDER BY period ASC`
    )
    .all(...baseWhere.params) as unknown as TrendPoint[];

  // 3. Outlet Breakdown
  const rawOutlets = db
    .prepare(
      hasGroupFilter
        ? `SELECT
            outlet_name AS outletName,
            ROUND(SUM(line_revenue), 2) AS revenue,
            COUNT(DISTINCT bill_no) AS orders,
            SUM(quantity) AS units
          FROM order_items ${itemWhere.sql}
          GROUP BY outlet_name
          ORDER BY revenue DESC`
        : `SELECT
            outlet_name AS outletName,
            ROUND(SUM(bill_total), 2) AS revenue,
            COUNT(*) AS orders,
            SUM(item_count) AS units
          FROM orders ${orderWhere.sql}
          GROUP BY outlet_name
          ORDER BY revenue DESC`
    )
    .all(...baseWhere.params) as {
      outletName: string;
      revenue: number;
      orders: number;
      units: number;
    }[];

  const outlets: OutletMetric[] = rawOutlets.map((o) => ({
    ...o,
    aov: o.orders > 0 ? Number((o.revenue / o.orders).toFixed(2)) : 0,
    revenueShare: totalRevenue > 0 ? Number(((o.revenue / totalRevenue) * 100).toFixed(2)) : 0,
    avgItemsPerOrder: o.orders > 0 ? Number((o.units / o.orders).toFixed(2)) : 0,
  }));

  // 4. Menu Groups
  const rawGroups = db
    .prepare(
      `SELECT
        menu_group AS menuGroup,
        ROUND(SUM(line_revenue), 2) AS revenue,
        SUM(quantity) AS units,
        COUNT(*) AS lineItems
      FROM order_items ${itemWhere.sql}
      GROUP BY menu_group
      ORDER BY revenue DESC`
    )
    .all(...itemWhere.params) as {
      menuGroup: string;
      revenue: number;
      units: number;
      lineItems: number;
    }[];

  const groups: GroupMetric[] = rawGroups.map((g) => ({
    ...g,
    revenueShare: totalRevenue > 0 ? Number(((g.revenue / totalRevenue) * 100).toFixed(2)) : 0,
    avgPrice: g.units > 0 ? Number((g.revenue / g.units).toFixed(2)) : 0,
  }));

  // 5. Top 12 Menu Items
  const topItems = db
    .prepare(
      `SELECT
        item,
        menu_group AS menuGroup,
        ROUND(SUM(line_revenue), 2) AS revenue,
        SUM(quantity) AS units,
        ROUND(SUM(line_revenue) * 1.0 / MAX(SUM(quantity), 1), 2) AS avgPrice
      FROM order_items ${itemWhere.sql}
      GROUP BY item, menu_group
      ORDER BY revenue DESC
      LIMIT 12`
    )
    .all(...itemWhere.params) as unknown as ItemMetric[];

  // 6. Channel x Settlement Matrix
  const channels = db
    .prepare(
      hasGroupFilter
        ? `SELECT
            order_type AS orderType,
            settlement,
            ROUND(SUM(line_revenue), 2) AS revenue,
            COUNT(DISTINCT bill_no) AS orders,
            ROUND(SUM(line_revenue) * 1.0 / MAX(COUNT(DISTINCT bill_no), 1), 2) AS aov
          FROM order_items ${itemWhere.sql}
          GROUP BY order_type, settlement
          ORDER BY revenue DESC`
        : `SELECT
            order_type AS orderType,
            settlement,
            ROUND(SUM(bill_total), 2) AS revenue,
            COUNT(*) AS orders,
            ROUND(SUM(bill_total) * 1.0 / MAX(COUNT(*), 1), 2) AS aov
          FROM orders ${orderWhere.sql}
          GROUP BY order_type, settlement
          ORDER BY revenue DESC`
    )
    .all(...baseWhere.params) as unknown as ChannelMetric[];

  // 7. Day-of-Week x Hour Heatmap
  const heatmap = db
    .prepare(
      hasGroupFilter
        ? `SELECT
            day_of_week AS dayOfWeek,
            order_hour AS hour,
            ROUND(SUM(line_revenue), 2) AS revenue,
            COUNT(DISTINCT bill_no) AS orders
          FROM order_items ${itemWhere.sql}
          GROUP BY day_of_week, order_hour`
        : `SELECT
            day_of_week AS dayOfWeek,
            order_hour AS hour,
            ROUND(SUM(bill_total), 2) AS revenue,
            COUNT(*) AS orders
          FROM orders ${orderWhere.sql}
          GROUP BY day_of_week, order_hour`
    )
    .all(...baseWhere.params) as unknown as HeatmapCell[];

  // 8. Pre-computed Market Basket top pairs
  const marketBasket = db
    .prepare(
      `SELECT item_a AS itemA, item_b AS itemB, group_a AS groupA, group_b AS groupB, pair_count AS pairCount
       FROM item_pairs
       ORDER BY pair_count DESC
       LIMIT 12`
    )
    .all() as unknown as MarketBasketPair[];

  const kpis: KpiSummary = {
    totalRevenue: Number(totalRevenue.toFixed(2)),
    uniqueBills,
    totalLineItems: itemAgg.totalLineItems,
    totalUnitsSold: itemAgg.totalUnitsSold,
    avgOrderValue: Number(avgOrderValue.toFixed(2)),
    avgItemsPerOrder: Number(avgItemsPerOrder.toFixed(2)),
    peakHour: peakHourRow?.peakHour ?? 20,
    topOutlet: outlets[0]?.outletName ?? "—",
    topOutletShare: outlets[0]?.revenueShare ?? 0,
  };

  const insights = generateInsights({ kpis, outlets, groups, channels, heatmap });
  const queryMs = Number((performance.now() - t0).toFixed(2));

  const response: AnalyticsResponse = {
    kpis,
    trends,
    outlets,
    groups,
    topItems,
    channels,
    heatmap,
    marketBasket,
    insights,
    options,
    meta: {
      queryMs,
      cacheHit: false,
      generatedAt: new Date().toISOString(),
    },
  };

  analyticsCache.set(cacheKey, response);
  return response;
}

export function getOrders(params: {
  filters: Omit<DashboardFilters, "granularity">;
  search?: string;
  page?: number;
  pageSize?: number;
}): {
  orders: OrderSummary[];
  totalCount: number;
  page: number;
  pageSize: number;
  queryMs: number;
} {
  const t0 = performance.now();
  const db = getDb();
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 25));
  const offset = (page - 1) * pageSize;

  const where = buildWhere(params.filters, false);
  const clauses = where.sql ? [where.sql.replace(/^WHERE\s+/, "")] : [];
  const sqlParams = [...where.params];

  const search = params.search?.trim();
  if (search) {
    if (/^\d+$/.test(search)) {
      clauses.push("CAST(bill_no AS TEXT) LIKE ?");
      sqlParams.push(`%${search}%`);
    } else {
      clauses.push("(outlet_name LIKE ? OR order_type LIKE ? OR settlement LIKE ?)");
      const pat = `%${search}%`;
      sqlParams.push(pat, pat, pat);
    }
  }

  const finalWhere = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";

  const countRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM orders ${finalWhere}`)
    .get(...sqlParams) as { cnt: number };

  const orders = db
    .prepare(
      `SELECT
        bill_no AS billNo,
        outlet_name AS outletName,
        order_datetime AS orderDatetime,
        order_type AS orderType,
        settlement,
        item_count AS itemCount,
        line_count AS lineCount,
        bill_total AS billTotal
      FROM orders ${finalWhere}
      ORDER BY order_datetime DESC, bill_no DESC
      LIMIT ? OFFSET ?`
    )
    .all(...sqlParams, pageSize, offset) as unknown as OrderSummary[];

  return {
    orders,
    totalCount: countRow.cnt,
    page,
    pageSize,
    queryMs: Number((performance.now() - t0).toFixed(2)),
  };
}

export function getOrderLineItems(billNo: number): OrderLineItem[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT
        id,
        menu_group AS menuGroup,
        item,
        price,
        quantity,
        line_revenue AS lineRevenue
      FROM order_items
      WHERE bill_no = ?
      ORDER BY id ASC`
    )
    .all(billNo) as unknown as OrderLineItem[];
}

export function getExportRows(
  filters: Omit<DashboardFilters, "granularity">,
  limit = 50000
): Record<string, string | number>[] {
  const db = getDb();
  const where = buildWhere(filters, true);
  return db
    .prepare(
      `SELECT
        bill_no AS BillNo,
        outlet_name AS Outlet_Name,
        brand AS Brand,
        order_datetime AS Order_Datetime,
        menu_group AS Group_Name,
        item AS Item,
        price AS Price,
        quantity AS Quantity,
        line_revenue AS Line_Revenue,
        order_type AS Order_Type,
        settlement AS Settlement
      FROM order_items ${where.sql}
      ORDER BY order_datetime DESC
      LIMIT ?`
    )
    .all(...where.params, limit) as Record<string, string | number>[];
}
