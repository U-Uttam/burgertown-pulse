# Burger Town Pulse — Business Analytics Dashboard

A high-performance, full-stack **Restaurant Operations & Revenue Intelligence** dashboard built on **300,000 POS line-item records** (`110,478` unique orders, **₹6.95 Cr** total revenue) across 6 Bengaluru outlets.

- **Live URL** — [https://u-uttam.github.io/burgertown-pulse/](https://u-uttam.github.io/burgertown-pulse/)
- **GitHub Repo** — [U-Uttam/burgertown-pulse](https://github.com/U-Uttam/burgertown-pulse)

The public GitHub Pages demo opens directly without sign-in. Try the **30D** filter, then open **Operations & Heatmap** or **Order Explorer**. The first interactive query downloads about 17 MB of compressed data.

---

## Key Features

- **Executive KPIs & True `BillNo` Unit Economics**: Total Revenue, Unique Orders (`BillNo`), Line Items, True Average Order Value (`₹628.91`), Average Items/Bill (`2.72`), Peak Rush Hour, and Top Outlet.
- **Multi-Dimensional Cross-Filtering**: Filter simultaneously by Date Range (with `All 12M / 90D / 30D / 7D` presets), Outlets, Menu Groups, Order Types (`Dine-In`, `Takeaway`, `Delivery`), and Settlement Channels (`Cash/Card/Coupon`, `ZomatoPay`, `SwiggyPay`, `Dineout`).
- **5 Interactive Visualizations**:
  1. **Revenue & Order Volume Trend** (Dual-axis Daily / Weekly / Monthly toggle)
  2. **Outlet Performance & Unit Economics Leaderboard**
  3. **Order Type × Settlement Channel Matrix**
  4. **7×24 Peak Hour × Day-of-Week Demand Heatmap**
  5. **Menu Category Mix, Top 12 SKUs & Market Basket Analysis** (frequently bought-together item pairs via `BillNo` co-occurrence)
- **Automated Operational Insights**: Dynamically computes top-outlet concentration, weekend vs. weekday demand lift, category anchors, and channel splits for any active filter slice.
- **Bill-Level Order Explorer & CSV Export**: Searchable, paginated explorer across all `110,478` bills with expandable line-item drill-downs and one-click CSV export (`/api/export`).
- **Authentication & Performance Telemetry (server version)**: HMAC-SHA256 HTTP-only cookie sessions + live query execution latency badge (`ms` + `LRU Cache` vs. `SQLite`) in the header.

---

## Architecture & Engineering Decisions

### 1. Data Ingestion: Excel → Indexed SQLite (`scripts/etl.py`)
- **Problem**: Parsing a 13.2 MB `.xlsx` file (300,000 rows) on every request or server boot takes 15–30 seconds and consumes hundreds of MB of RAM.
- **Solution**: A one-time Python ETL pipeline (`scripts/etl.py`) streams `data.xlsx` with `openpyxl` (`read_only=True`), pre-computes `line_revenue = Price * Quantity`, extracts `order_date`, `order_hour`, and `day_of_week`, and writes to an indexed SQLite database (`data/burgertown.db`).
- **Trade-off**: Using embedded SQLite (`node:sqlite` built into Node.js 24+) instead of an external managed PostgreSQL instance eliminates network round-trips and cold-start latency for a read-heavy analytical dataset, while remaining trivially portable in a single Docker container.

### 2. Preventing the `BillNo` AOV Trap (Materialized `orders` Table)
- **Problem**: Each row in `data.xlsx` represents a *line item*, so a single `BillNo` spans ~2.72 rows on average. Averaging row totals would severely under-report Average Order Value.
- **Solution**: The ETL materializes a 110,478-row `orders` summary table grouped by `BillNo`, and pre-computes the top 60 Market Basket co-occurrence pairs (`item_pairs`). When no `menu_group` filter is active, `/api/analytics` queries `orders` directly; when a `menu_group` filter is active, it falls back to `order_items` with `COUNT(DISTINCT bill_no)`.

### 3. Indexing & Bounded LRU Caching
- **Composite Indexes**: Six covering indexes (`order_date + outlet_name`, `menu_group + item`, `order_type + settlement`, `bill_no`) keep cold SQLite queries under ~30ms.
- **In-Memory LRU Cache**: `src/lib/cache.ts` caches up to 150 filter combinations (10-minute TTL), serving repeat queries in `< 1ms`.

---

## Local Setup & Run Instructions

The `main` branch contains the full Next.js application. Use one-click reviewer access on the local sign-in screen.

### Prerequisites
- **Node.js 24+** (uses built-in `node:sqlite`)
- **Python 3.11+** with `openpyxl` (`pip install openpyxl`)

### 1. Install Dependencies & Build Database
```bash
npm install
pip install openpyxl
npm run etl
```

### 2. Run Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 3. Run Verification Checks
```bash
npm run typecheck
npm run lint
npm run build
```

---

## Deployment

GitHub Pages serves the static dashboard from the `gh-pages` branch. The overview uses precomputed results. A web worker runs SQLite queries in the browser using SQL.js for interactive filters, order details and CSV exports. The demo works independently of the Next.js server.

### Optional Docker server
The included `Dockerfile` uses a 3-stage build:
1. **`etl` stage**: Runs `scripts/etl.py` against `data.xlsx` to build `data/burgertown.db`.
2. **`builder` stage**: Builds the Next.js standalone bundle.
3. **`runner` stage**: Runs `node server.js` on port `3000` with `/api/health` configured in `railway.json`.
