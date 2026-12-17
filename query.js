"use strict";
(() => {
  // src/lib/parseFilters.ts
  function splitCsv(val) {
    if (!val) return [];
    return val.split(",").map((s) => s.trim()).filter(Boolean);
  }
  function parseFiltersFromUrl(url) {
    const sp = url.searchParams;
    const gran = sp.get("granularity");
    const granularity = gran === "daily" || gran === "weekly" || gran === "monthly" ? gran : "monthly";
    return {
      startDate: sp.get("startDate") ?? "",
      endDate: sp.get("endDate") ?? "",
      outlets: splitCsv(sp.get("outlets")),
      groups: splitCsv(sp.get("groups")),
      orderTypes: splitCsv(sp.get("orderTypes")),
      settlements: splitCsv(sp.get("settlements")),
      granularity
    };
  }

  // src/lib/cache.ts
  var LRUCache = class {
    maxEntries;
    ttlMs;
    store = /* @__PURE__ */ new Map();
    constructor(maxEntries = 120, ttlMs = 5 * 60 * 1e3) {
      this.maxEntries = maxEntries;
      this.ttlMs = ttlMs;
    }
    get(key) {
      const entry = this.store.get(key);
      if (!entry) return null;
      if (Date.now() > entry.expiresAt) {
        this.store.delete(key);
        return null;
      }
      this.store.delete(key);
      this.store.set(key, entry);
      return entry.value;
    }
    set(key, value) {
      if (this.store.has(key)) {
        this.store.delete(key);
      } else if (this.store.size >= this.maxEntries) {
        const oldestKey = this.store.keys().next().value;
        if (oldestKey !== void 0) {
          this.store.delete(oldestKey);
        }
      }
      this.store.set(key, { value, expiresAt: Date.now() + this.ttlMs });
    }
    get size() {
      return this.store.size;
    }
  };
  var analyticsCache = new LRUCache(150, 10 * 60 * 1e3);

  // src/lib/insights.ts
  function formatINR(value) {
    if (value >= 1e7) return `\u20B9${(value / 1e7).toFixed(2)} Cr`;
    if (value >= 1e5) return `\u20B9${(value / 1e5).toFixed(2)} L`;
    return `\u20B9${Math.round(value).toLocaleString("en-IN")}`;
  }
  function formatHour(hour) {
    const suffix = hour >= 12 ? "PM" : "AM";
    const h12 = hour % 12 === 0 ? 12 : hour % 12;
    return `${h12}:00 ${suffix}`;
  }
  function generateInsights(params) {
    const { kpis, outlets, groups, channels, heatmap } = params;
    const insights = [];
    if (kpis.uniqueBills === 0) {
      return [
        {
          id: "empty",
          category: "operations",
          title: "No Matching Orders",
          metric: "0 Bills",
          description: "Adjust your active filters to view operational insights.",
          tone: "neutral"
        }
      ];
    }
    if (outlets.length > 0) {
      const leader = outlets[0];
      const highestAov = [...outlets].sort((a, b) => b.aov - a.aov)[0];
      insights.push({
        id: "outlet-leader",
        category: "revenue",
        title: "Top Revenue & Ticket Leader",
        metric: `${leader.outletName} (${leader.revenueShare.toFixed(1)}%)`,
        description: `${leader.outletName} drives ${formatINR(leader.revenue)} across ${leader.orders.toLocaleString("en-IN")} bills. ${highestAov.outletName} posts the highest AOV at \u20B9${highestAov.aov.toFixed(0)}.`,
        tone: "highlight"
      });
    }
    let weekendRev = 0;
    let weekendDays = 0;
    let weekdayRev = 0;
    let weekdayDays = 0;
    const dowTotals = /* @__PURE__ */ new Map();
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
      const liftPct = (avgWeekend - avgWeekday) / avgWeekday * 100;
      insights.push({
        id: "weekend-lift",
        category: "operations",
        title: liftPct >= 0 ? "Weekend Demand Surge" : "Weekday Demand Dominance",
        metric: `${liftPct >= 0 ? "+" : ""}${liftPct.toFixed(1)}% / day`,
        description: `Weekend days average ${formatINR(avgWeekend)}/day vs ${formatINR(avgWeekday)}/day on weekdays. Peak rush hits around ${formatHour(kpis.peakHour)}.`,
        tone: liftPct > 10 ? "positive" : "neutral"
      });
    }
    if (groups.length > 0) {
      const topGroup = groups[0];
      const combos = groups.find((g) => g.menuGroup === "Combos");
      insights.push({
        id: "menu-anchor",
        category: "menu",
        title: "Category Revenue Anchor",
        metric: `${topGroup.menuGroup} (${topGroup.revenueShare.toFixed(1)}%)`,
        description: `${topGroup.menuGroup} leads with ${topGroup.units.toLocaleString("en-IN")} units sold (${formatINR(topGroup.revenue)}).${combos ? ` Combos contribute ${combos.revenueShare.toFixed(1)}% of revenue.` : ""}`,
        tone: "positive"
      });
    }
    if (channels.length > 0) {
      const totalRev = channels.reduce((acc, c) => acc + c.revenue, 0);
      const deliveryRev = channels.filter((c) => c.orderType === "Delivery").reduce((acc, c) => acc + c.revenue, 0);
      const dineInRev = channels.filter((c) => c.orderType === "Dine-In").reduce((acc, c) => acc + c.revenue, 0);
      const deliveryShare = totalRev > 0 ? deliveryRev / totalRev * 100 : 0;
      const dineInShare = totalRev > 0 ? dineInRev / totalRev * 100 : 0;
      insights.push({
        id: "channel-mix",
        category: "channel",
        title: "Dine-In vs. Delivery Split",
        metric: `${dineInShare.toFixed(1)}% Dine-In \xB7 ${deliveryShare.toFixed(1)}% Delivery`,
        description: `Average basket size is \u20B9${kpis.avgOrderValue.toFixed(0)} with ${kpis.avgItemsPerOrder.toFixed(2)} items per bill across ${kpis.uniqueBills.toLocaleString("en-IN")} orders.`,
        tone: "neutral"
      });
    }
    return insights;
  }

  // src/lib/worker.ts
  importScripts("sql-wasm.js");
  var db;
  var ready = Promise.all([initSqlJs(), fetch("records.bin").then((r) => new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())]).then(([SQL, b]) => {
    const conn = new SQL.Database(new Uint8Array(b));
    conn.run("PRAGMA temp_store=MEMORY");
    db = { prepare(sql) {
      function all(...params) {
        const s = conn.prepare(sql), rows = [];
        try {
          s.bind(params);
          while (s.step()) rows.push(s.getAsObject());
          return rows;
        } finally {
          s.free();
        }
      }
      return { all, get: (...args) => all(...args)[0] };
    } };
  });
  function getDb() {
    return db;
  }
  self.onmessage = async ({ data: { id, path } }) => {
    try {
      await ready;
      const url = new URL(path, self.location.href), p = url.searchParams, filters = parseFiltersFromUrl(url);
      const result = url.pathname.endsWith("analytics") ? getAnalytics(filters) : url.pathname.endsWith("export") ? getExportRows(filters) : p.has("billNo") ? { items: getOrderLineItems(+p.get("billNo")) } : getOrders({ filters, search: p.get("search") || "", page: +p.get("page") || 1, pageSize: +p.get("pageSize") || 20 });
      postMessage({ id, result });
    } catch (e) {
      postMessage({ id, error: String(e) });
    }
  };
  function buildWhere(filters, includeGroups) {
    const clauses = [];
    const params = [];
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
      params
    };
  }
  function getFilterOptions() {
    const cacheKey = "filter_options";
    const cached = analyticsCache.get(cacheKey);
    if (cached) return cached;
    const db2 = getDb();
    const range = db2.prepare("SELECT MIN(order_date) AS minDate, MAX(order_date) AS maxDate FROM orders").get();
    const outlets = db2.prepare("SELECT DISTINCT outlet_name AS v FROM orders ORDER BY v").all().map((r) => r.v);
    const groups = db2.prepare("SELECT DISTINCT menu_group AS v FROM order_items ORDER BY v").all().map((r) => r.v);
    const orderTypes = db2.prepare("SELECT DISTINCT order_type AS v FROM orders ORDER BY v").all().map((r) => r.v);
    const settlements = db2.prepare("SELECT DISTINCT settlement AS v FROM orders ORDER BY v").all().map((r) => r.v);
    const result = {
      minDate: range.minDate,
      maxDate: range.maxDate,
      outlets,
      groups,
      orderTypes,
      settlements
    };
    analyticsCache.set(cacheKey, result);
    return result;
  }
  function getAnalytics(filters) {
    const t0 = performance.now();
    const cacheKey = `analytics:${JSON.stringify(filters)}`;
    const cached = analyticsCache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        meta: {
          ...cached.meta,
          queryMs: Number((performance.now() - t0).toFixed(2)),
          cacheHit: true
        }
      };
    }
    const db2 = getDb();
    const options = getFilterOptions();
    const hasGroupFilter = filters.groups.length > 0;
    const itemWhere = buildWhere(filters, true);
    const orderWhere = buildWhere(filters, false);
    const baseTable = hasGroupFilter ? "order_items" : "orders";
    const baseWhere = hasGroupFilter ? itemWhere : orderWhere;
    const itemAgg = db2.prepare(
      `SELECT
        COALESCE(SUM(line_revenue), 0) AS totalRevenue,
        COUNT(*) AS totalLineItems,
        COALESCE(SUM(quantity), 0) AS totalUnitsSold,
        COUNT(DISTINCT bill_no) AS uniqueBills
      FROM order_items ${itemWhere.sql}`
    ).get(...itemWhere.params);
    const uniqueBills = itemAgg.uniqueBills;
    const totalRevenue = Number(itemAgg.totalRevenue);
    const avgOrderValue = uniqueBills > 0 ? totalRevenue / uniqueBills : 0;
    const avgItemsPerOrder = uniqueBills > 0 ? itemAgg.totalUnitsSold / uniqueBills : 0;
    const peakHourRow = db2.prepare(
      `SELECT order_hour AS peakHour, SUM(${hasGroupFilter ? "line_revenue" : "bill_total"}) AS rev
       FROM ${baseTable} ${baseWhere.sql}
       GROUP BY order_hour
       ORDER BY rev DESC
       LIMIT 1`
    ).get(...baseWhere.params);
    let periodExpr = "order_date";
    if (filters.granularity === "monthly") {
      periodExpr = "substr(order_date, 1, 7)";
    } else if (filters.granularity === "weekly") {
      periodExpr = "strftime('%Y-W%W', order_date)";
    }
    const trends = db2.prepare(
      hasGroupFilter ? `SELECT
              ${periodExpr} AS period,
              ROUND(SUM(line_revenue), 2) AS revenue,
              COUNT(DISTINCT bill_no) AS orders,
              SUM(quantity) AS units,
              ROUND(SUM(line_revenue) * 1.0 / MAX(COUNT(DISTINCT bill_no), 1), 2) AS aov
            FROM order_items ${itemWhere.sql}
            GROUP BY period
            ORDER BY period ASC` : `SELECT
              ${periodExpr} AS period,
              ROUND(SUM(bill_total), 2) AS revenue,
              COUNT(*) AS orders,
              SUM(item_count) AS units,
              ROUND(SUM(bill_total) * 1.0 / MAX(COUNT(*), 1), 2) AS aov
            FROM orders ${orderWhere.sql}
            GROUP BY period
            ORDER BY period ASC`
    ).all(...baseWhere.params).map((r) => ({ ...r }));
    const rawOutlets = db2.prepare(
      hasGroupFilter ? `SELECT
            outlet_name AS outletName,
            ROUND(SUM(line_revenue), 2) AS revenue,
            COUNT(DISTINCT bill_no) AS orders,
            SUM(quantity) AS units
          FROM order_items ${itemWhere.sql}
          GROUP BY outlet_name
          ORDER BY revenue DESC` : `SELECT
            outlet_name AS outletName,
            ROUND(SUM(bill_total), 2) AS revenue,
            COUNT(*) AS orders,
            SUM(item_count) AS units
          FROM orders ${orderWhere.sql}
          GROUP BY outlet_name
          ORDER BY revenue DESC`
    ).all(...baseWhere.params);
    const outlets = rawOutlets.map((o) => ({
      ...o,
      aov: o.orders > 0 ? Number((o.revenue / o.orders).toFixed(2)) : 0,
      revenueShare: totalRevenue > 0 ? Number((o.revenue / totalRevenue * 100).toFixed(2)) : 0,
      avgItemsPerOrder: o.orders > 0 ? Number((o.units / o.orders).toFixed(2)) : 0
    }));
    const rawGroups = db2.prepare(
      `SELECT
        menu_group AS menuGroup,
        ROUND(SUM(line_revenue), 2) AS revenue,
        SUM(quantity) AS units,
        COUNT(*) AS lineItems
      FROM order_items ${itemWhere.sql}
      GROUP BY menu_group
      ORDER BY revenue DESC`
    ).all(...itemWhere.params);
    const groups = rawGroups.map((g) => ({
      ...g,
      revenueShare: totalRevenue > 0 ? Number((g.revenue / totalRevenue * 100).toFixed(2)) : 0,
      avgPrice: g.units > 0 ? Number((g.revenue / g.units).toFixed(2)) : 0
    }));
    const topItems = db2.prepare(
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
    ).all(...itemWhere.params).map((r) => ({ ...r }));
    const channels = db2.prepare(
      hasGroupFilter ? `SELECT
              order_type AS orderType,
              settlement,
              ROUND(SUM(line_revenue), 2) AS revenue,
              COUNT(DISTINCT bill_no) AS orders,
              ROUND(SUM(line_revenue) * 1.0 / MAX(COUNT(DISTINCT bill_no), 1), 2) AS aov
            FROM order_items ${itemWhere.sql}
            GROUP BY order_type, settlement
            ORDER BY revenue DESC` : `SELECT
              order_type AS orderType,
              settlement,
              ROUND(SUM(bill_total), 2) AS revenue,
              COUNT(*) AS orders,
              ROUND(SUM(bill_total) * 1.0 / MAX(COUNT(*), 1), 2) AS aov
            FROM orders ${orderWhere.sql}
            GROUP BY order_type, settlement
            ORDER BY revenue DESC`
    ).all(...baseWhere.params).map((r) => ({ ...r }));
    const heatmap = db2.prepare(
      hasGroupFilter ? `SELECT
              day_of_week AS dayOfWeek,
              order_hour AS hour,
              ROUND(SUM(line_revenue), 2) AS revenue,
              COUNT(DISTINCT bill_no) AS orders
            FROM order_items ${itemWhere.sql}
            GROUP BY day_of_week, order_hour` : `SELECT
              day_of_week AS dayOfWeek,
              order_hour AS hour,
              ROUND(SUM(bill_total), 2) AS revenue,
              COUNT(*) AS orders
            FROM orders ${orderWhere.sql}
            GROUP BY day_of_week, order_hour`
    ).all(...baseWhere.params).map((r) => ({ ...r }));
    const marketBasket = db2.prepare(
      `SELECT item_a AS itemA, item_b AS itemB, group_a AS groupA, group_b AS groupB, pair_count AS pairCount
         FROM item_pairs
         ORDER BY pair_count DESC
         LIMIT 12`
    ).all().map((r) => ({ ...r }));
    const kpis = {
      totalRevenue: Number(totalRevenue.toFixed(2)),
      uniqueBills,
      totalLineItems: itemAgg.totalLineItems,
      totalUnitsSold: itemAgg.totalUnitsSold,
      avgOrderValue: Number(avgOrderValue.toFixed(2)),
      avgItemsPerOrder: Number(avgItemsPerOrder.toFixed(2)),
      peakHour: peakHourRow?.peakHour ?? 20,
      topOutlet: outlets[0]?.outletName ?? "\u2014",
      topOutletShare: outlets[0]?.revenueShare ?? 0
    };
    const insights = generateInsights({ kpis, outlets, groups, channels, heatmap });
    const queryMs = Number((performance.now() - t0).toFixed(2));
    const response = {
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
        generatedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    };
    analyticsCache.set(cacheKey, response);
    return response;
  }
  function getOrders(params) {
    const t0 = performance.now();
    const db2 = getDb();
    const page = Math.max(1, params.page ?? 1);
    const pageSize = Math.min(100, Math.max(10, params.pageSize ?? 25));
    const offset = (page - 1) * pageSize;
    const where = buildWhere(params.filters, false);
    const clauses = where.sql ? [where.sql.replace(/^WHERE\s+/, "")] : [];
    const sqlParams = [...where.params];
    if (params.filters.groups.length > 0) {
      const placeholders = params.filters.groups.map(() => "?").join(",");
      clauses.push(
        `EXISTS (SELECT 1 FROM order_items oi WHERE oi.bill_no = orders.bill_no AND oi.menu_group IN (${placeholders}))`
      );
      sqlParams.push(...params.filters.groups);
    }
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
    const countRow = db2.prepare(`SELECT COUNT(*) AS cnt FROM orders ${finalWhere}`).get(...sqlParams);
    const orders = db2.prepare(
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
    ).all(...sqlParams, pageSize, offset);
    return {
      orders,
      totalCount: countRow.cnt,
      page,
      pageSize,
      queryMs: Number((performance.now() - t0).toFixed(2))
    };
  }
  function getOrderLineItems(billNo) {
    const db2 = getDb();
    return db2.prepare(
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
    ).all(billNo);
  }
  function getExportRows(filters, limit = 5e4) {
    const db2 = getDb();
    const where = buildWhere(filters, true);
    return db2.prepare(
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
    ).all(...where.params, limit);
  }
})();
