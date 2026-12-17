import { NextRequest, NextResponse } from "next/server";
import { getOrderLineItems, getOrders } from "@/lib/db";
import { parseFiltersFromUrl } from "@/lib/parseFilters";

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url);
    const billNoParam = url.searchParams.get("billNo");

    if (billNoParam) {
      const billNo = Number(billNoParam);
      if (!Number.isFinite(billNo)) {
        return NextResponse.json({ error: "Invalid billNo" }, { status: 400 });
      }
      const items = getOrderLineItems(billNo);
      return NextResponse.json({ billNo, items });
    }

    const filters = parseFiltersFromUrl(url);
    const search = url.searchParams.get("search") ?? "";
    const page = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "25");

    const result = getOrders({ filters, search, page, pageSize });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
