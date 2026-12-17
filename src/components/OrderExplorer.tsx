"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ChevronRight, ChevronLeft, Search } from "lucide-react";
import { formatINR, formatNumber } from "@/lib/format";
import type {
  DashboardFilters,
  OrderLineItem,
  OrderSummary,
} from "@/lib/types";

export function OrderExplorer({ filters }: { filters: DashboardFilters }) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [orders, setOrders] = useState<OrderSummary[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [queryMs, setQueryMs] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  const [expandedBill, setExpandedBill] = useState<number | null>(null);
  const [lineItems, setLineItems] = useState<Record<number, OrderLineItem[]>>({});

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 250);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [filters]);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (filters.startDate) sp.set("startDate", filters.startDate);
    if (filters.endDate) sp.set("endDate", filters.endDate);
    if (filters.outlets.length) sp.set("outlets", filters.outlets.join(","));
    if (filters.orderTypes.length)
      sp.set("orderTypes", filters.orderTypes.join(","));
    if (filters.settlements.length)
      sp.set("settlements", filters.settlements.join(","));
    if (debouncedSearch) sp.set("search", debouncedSearch);
    sp.set("page", String(page));
    sp.set("pageSize", "20");

    let cancelled = false;
    setLoading(true);
    fetch(`/api/orders?${sp.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setOrders(data.orders ?? []);
        setTotalCount(data.totalCount ?? 0);
        setQueryMs(data.queryMs ?? null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filters, debouncedSearch, page]);

  async function toggleBill(billNo: number) {
    if (expandedBill === billNo) {
      setExpandedBill(null);
      return;
    }
    setExpandedBill(billNo);
    if (!lineItems[billNo]) {
      const res = await fetch(`/api/orders?billNo=${billNo}`);
      const data = await res.json();
      setLineItems((prev) => ({ ...prev, [billNo]: data.items ?? [] }));
    }
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / 20));

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            Bill-Level Order Explorer
          </h3>
          <p className="text-xs text-slate-400">
            Paginated drill-down across {formatNumber(totalCount)} matching bills
            {queryMs !== null ? ` · ${queryMs}ms` : ""}
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search BillNo (e.g. 700001) or outlet..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 pl-9 pr-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="py-2.5 px-3 w-8" />
              <th className="py-2.5 px-3">BillNo</th>
              <th className="py-2.5 px-3">Outlet</th>
              <th className="py-2.5 px-3">Order Datetime</th>
              <th className="py-2.5 px-3">Order Type</th>
              <th className="py-2.5 px-3">Settlement</th>
              <th className="py-2.5 px-3 text-right">Units</th>
              <th className="py-2.5 px-3 text-right">Bill Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 tabular-nums">
            {loading && orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  Loading orders...
                </td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  No orders match your search or filters.
                </td>
              </tr>
            ) : (
              orders.map((o) => {
                const isOpen = expandedBill === o.billNo;
                const items = lineItems[o.billNo];
                return (
                  <>
                    <tr
                      key={o.billNo}
                      onClick={() => toggleBill(o.billNo)}
                      className="hover:bg-slate-800/40 cursor-pointer transition-colors"
                    >
                      <td className="py-2.5 px-3 text-slate-400">
                        {isOpen ? (
                          <ChevronDown className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronRight className="h-3.5 w-3.5" />
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-emerald-400">
                        #{o.billNo}
                      </td>
                      <td className="py-2.5 px-3 text-slate-200">
                        {o.outletName}
                      </td>
                      <td className="py-2.5 px-3 text-slate-400">
                        {o.orderDatetime}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-md bg-slate-800 text-slate-300">
                          {o.orderType}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-300">
                        {o.settlement}
                      </td>
                      <td className="py-2.5 px-3 text-right text-slate-300">
                        {o.itemCount} ({o.lineCount} lines)
                      </td>
                      <td className="py-2.5 px-3 text-right font-semibold text-white">
                        {formatINR(o.billTotal)}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr key={`${o.billNo}-detail`} className="bg-slate-950/60">
                        <td colSpan={8} className="px-8 py-3">
                          {!items ? (
                            <span className="text-slate-500">
                              Loading line items...
                            </span>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                                Line Items for Bill #{o.billNo}
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                {items.map((li) => (
                                  <div
                                    key={li.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5"
                                  >
                                    <div>
                                      <div className="text-slate-200 font-medium">
                                        {li.item}
                                      </div>
                                      <div className="text-[10px] text-slate-500">
                                        {li.menuGroup} · ₹{li.price} × {li.quantity}
                                      </div>
                                    </div>
                                    <div className="text-emerald-400 font-semibold">
                                      {formatINR(li.lineRevenue)}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-800/70 text-xs text-slate-400">
        <span>
          Page {page} of {formatNumber(totalPages)}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950/60 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-950/60 hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
