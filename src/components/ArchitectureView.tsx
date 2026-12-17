"use client";

import { Cpu, Database, Layers, Shield, Zap } from "lucide-react";

export function ArchitectureView() {
  const sections = [
    {
      icon: Database,
      title: "1. ETL & Storage: Excel → Indexed SQLite",
      points: [
        "Parsing a 13.2 MB .xlsx file (300,000 rows) at request time takes 15–30 seconds and spikes memory.",
        "Instead, scripts/etl.py runs once to normalize timestamps, pre-compute line_revenue = Price × Quantity, and load an indexed SQLite database (data/burgertown.db).",
        "Six composite covering indexes (order_date + outlet_name, menu_group + item, order_type + settlement, bill_no) keep analytical queries under ~30ms.",
      ],
    },
    {
      icon: Layers,
      title: "2. BillNo Deduplication & Materialized Orders",
      points: [
        "Because each row in data.xlsx is a line item, a single order (BillNo) spans multiple rows (~2.72 items/bill).",
        "Naively averaging line totals would severely under-report Average Order Value (AOV).",
        "Our ETL materializes a 110,478-row `orders` summary table grouped by BillNo, AND pre-computes the top 60 Market Basket co-occurrence pairs (`item_pairs`).",
      ],
    },
    {
      icon: Zap,
      title: "3. Caching & Query Execution",
      points: [
        "Uses Node.js built-in `node:sqlite` (DatabaseSync) in read-only mode — zero native C++ build dependencies across Windows and Linux Docker.",
        "An in-memory bounded LRU cache (150 entries, 10-minute TTL) serves repeat filter combinations in <1ms.",
        "Every API response returns `meta.queryMs` and `meta.cacheHit`, surfaced live in the header badge.",
      ],
    },
    {
      icon: Shield,
      title: "4. Security, Export & Infrastructure",
      points: [
        "Parameterized SQL queries prevent SQL injection across all filter dimensions.",
        "Session authentication uses HMAC-SHA256 signed HTTP-only cookies with constant-time signature verification.",
        "Packaged with a multi-stage Dockerfile, Railway config, and GitHub Actions CI (typecheck + lint + build).",
      ],
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5">
        <div className="flex items-center gap-2 mb-2">
          <Cpu className="h-5 w-5 text-emerald-400" />
          <h2 className="text-lg font-semibold text-white">
            System Architecture &amp; Engineering Trade-offs
          </h2>
        </div>
        <p className="text-xs text-slate-400 max-w-3xl">
          Designed for sub-50ms analytical responsiveness over 300,000 POS line-item records with zero external database cold-starts.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {sections.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.title}
              className="rounded-2xl border border-slate-800/80 bg-slate-900/60 p-5 space-y-3"
            >
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-lg bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="text-sm font-semibold text-white">{s.title}</h3>
              </div>
              <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                {s.points.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </div>
  );
}
