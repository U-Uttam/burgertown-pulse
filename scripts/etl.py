"""
ETL Pipeline: Ingests data.xlsx (~300,000 POS line-item records) into an
indexed SQLite analytical database (data/burgertown.db).

Design decisions:
1. Pre-computes `line_revenue = price * quantity` and extracts `order_date`,
   `order_hour`, and `day_of_week` at ingest time to avoid runtime date parsing.
2. Materializes a bill-level `orders` table (grouped by BillNo) so Average Order
   Value (AOV) and items-per-order are never distorted by line-item granularity.
3. Pre-computes top Market Basket (`item_pairs`) co-occurrences across bills.
4. Creates composite indexes on common filter dimensions for sub-30ms queries.
"""

import os
import sqlite3
import time
from collections import Counter
from itertools import combinations
import openpyxl

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
XLSX_PATH = os.path.join(ROOT_DIR, "data.xlsx")
DB_DIR = os.path.join(ROOT_DIR, "data")
DB_PATH = os.path.join(DB_DIR, "burgertown.db")


def run_etl() -> None:
    t0 = time.perf_counter()
    os.makedirs(DB_DIR, exist_ok=True)
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)

    print(f"[ETL] Reading {XLSX_PATH} ...")
    wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)
    ws = wb.active

    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    cur.execute("PRAGMA journal_mode = WAL;")
    cur.execute("PRAGMA synchronous = OFF;")
    cur.execute("PRAGMA temp_store = MEMORY;")
    cur.execute("PRAGMA cache_size = -64000;")

    cur.execute("""
        CREATE TABLE order_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            bill_no INTEGER NOT NULL,
            outlet_name TEXT NOT NULL,
            brand TEXT NOT NULL,
            order_datetime TEXT NOT NULL,
            order_date TEXT NOT NULL,
            order_hour INTEGER NOT NULL,
            day_of_week INTEGER NOT NULL,
            menu_group TEXT NOT NULL,
            item TEXT NOT NULL,
            price REAL NOT NULL,
            quantity INTEGER NOT NULL,
            line_revenue REAL NOT NULL,
            order_type TEXT NOT NULL,
            settlement TEXT NOT NULL
        );
    """)

    cur.execute("""
        CREATE TABLE orders (
            bill_no INTEGER PRIMARY KEY,
            outlet_name TEXT NOT NULL,
            order_datetime TEXT NOT NULL,
            order_date TEXT NOT NULL,
            order_hour INTEGER NOT NULL,
            day_of_week INTEGER NOT NULL,
            order_type TEXT NOT NULL,
            settlement TEXT NOT NULL,
            item_count INTEGER NOT NULL,
            line_count INTEGER NOT NULL,
            bill_total REAL NOT NULL
        );
    """)

    cur.execute("""
        CREATE TABLE item_pairs (
            item_a TEXT NOT NULL,
            item_b TEXT NOT NULL,
            group_a TEXT NOT NULL,
            group_b TEXT NOT NULL,
            pair_count INTEGER NOT NULL
        );
    """)

    batch = []
    bill_items: dict[int, set[tuple[str, str]]] = {}
    row_count = 0

    for idx, row in enumerate(ws.iter_rows(values_only=True)):
        if idx == 0:
            continue  # header
        bill_raw, outlet, dt, grp, otype, item, price, qty, sett, brand = row
        if bill_raw is None or dt is None:
            continue

        bill_no = int(bill_raw)
        price_f = float(price or 0.0)
        qty_i = int(qty or 0)
        line_rev = round(price_f * qty_i, 2)

        dt_str = dt.strftime("%Y-%m-%d %H:%M:%S")
        date_str = dt.strftime("%Y-%m-%d")
        hour_i = dt.hour
        dow_i = dt.weekday()  # 0=Monday .. 6=Sunday

        outlet_s = str(outlet).strip()
        brand_s = str(brand).strip()
        grp_s = str(grp).strip()
        item_s = str(item).strip()
        otype_s = str(otype).strip()
        sett_s = str(sett).strip()

        batch.append((
            bill_no, outlet_s, brand_s, dt_str, date_str, hour_i, dow_i,
            grp_s, item_s, price_f, qty_i, line_rev, otype_s, sett_s
        ))

        if bill_no not in bill_items:
            bill_items[bill_no] = set()
        bill_items[bill_no].add((item_s, grp_s))

        row_count += 1
        if len(batch) >= 10000:
            cur.executemany("""
                INSERT INTO order_items (
                    bill_no, outlet_name, brand, order_datetime, order_date,
                    order_hour, day_of_week, menu_group, item, price,
                    quantity, line_revenue, order_type, settlement
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, batch)
            batch.clear()
            if row_count % 50000 == 0:
                print(f"[ETL] Inserted {row_count:,} rows...")

    if batch:
        cur.executemany("""
            INSERT INTO order_items (
                bill_no, outlet_name, brand, order_datetime, order_date,
                order_hour, day_of_week, menu_group, item, price,
                quantity, line_revenue, order_type, settlement
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, batch)
        batch.clear()

    print(f"[ETL] Materializing bill-level orders table...")
    cur.execute("""
        INSERT INTO orders (
            bill_no, outlet_name, order_datetime, order_date, order_hour,
            day_of_week, order_type, settlement, item_count, line_count, bill_total
        )
        SELECT
            bill_no,
            MIN(outlet_name),
            MIN(order_datetime),
            MIN(order_date),
            MIN(order_hour),
            MIN(day_of_week),
            MIN(order_type),
            MIN(settlement),
            SUM(quantity),
            COUNT(*),
            ROUND(SUM(line_revenue), 2)
        FROM order_items
        GROUP BY bill_no;
    """)

    print("[ETL] Computing Market Basket item pairs...")
    pair_counts: Counter[tuple[tuple[str, str], tuple[str, str]]] = Counter()
    for items in bill_items.values():
        if len(items) < 2:
            continue
        sorted_items = sorted(items, key=lambda x: x[0])
        for a, b in combinations(sorted_items, 2):
            if a[0] != b[0]:
                pair_counts[(a, b)] += 1

    top_pairs = [
        (a[0], b[0], a[1], b[1], cnt)
        for (a, b), cnt in pair_counts.most_common(60)
    ]
    cur.executemany("""
        INSERT INTO item_pairs (item_a, item_b, group_a, group_b, pair_count)
        VALUES (?, ?, ?, ?, ?)
    """, top_pairs)

    print("[ETL] Creating analytical indexes...")
    cur.execute("CREATE INDEX idx_items_date_outlet ON order_items(order_date, outlet_name);")
    cur.execute("CREATE INDEX idx_items_bill ON order_items(bill_no);")
    cur.execute("CREATE INDEX idx_items_group_item ON order_items(menu_group, item);")
    cur.execute("CREATE INDEX idx_items_type_sett ON order_items(order_type, settlement);")
    cur.execute("CREATE INDEX idx_orders_date_outlet ON orders(order_date, outlet_name);")
    cur.execute("CREATE INDEX idx_orders_type_sett ON orders(order_type, settlement);")

    cur.execute("ANALYZE;")
    conn.commit()
    cur.execute("PRAGMA journal_mode = DELETE;")
    conn.close()
    wb.close()

    elapsed = time.perf_counter() - t0
    size_mb = os.path.getsize(DB_PATH) / (1024 * 1024)
    print(f"[ETL] Done in {elapsed:.2f}s! Rows: {row_count:,} | DB Size: {size_mb:.2f} MB ({DB_PATH})")


if __name__ == "__main__":
    run_etl()
