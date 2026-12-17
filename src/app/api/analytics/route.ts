import { NextRequest, NextResponse } from "next/server";
import { getAnalytics } from "@/lib/db";
import { parseFiltersFromUrl } from "@/lib/parseFilters";

export async function GET(request: NextRequest) {
  try {
    const filters = parseFiltersFromUrl(new URL(request.url));
    const data = getAnalytics(filters);
    return NextResponse.json(data);
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
