import { NextResponse } from "next/server";
import { analyticsCache } from "@/lib/cache";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM order_items")
      .get() as { count: number };

    return NextResponse.json({
      ok: true,
      status: "healthy",
      lineItems: row.count,
      cacheEntries: analyticsCache.size,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: (error as Error).message },
      { status: 500 }
    );
  }
}
