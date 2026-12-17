import { NextRequest, NextResponse } from "next/server";
import { getExportRows } from "@/lib/db";
import { parseFiltersFromUrl } from "@/lib/parseFilters";

function escapeCsvCell(val: string | number): string {
  const s = String(val);
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(request: NextRequest) {
  try {
    const filters = parseFiltersFromUrl(new URL(request.url));
    const rows = getExportRows(filters, 50000);

    if (rows.length === 0) {
      return new NextResponse("No matching records\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="burgertown-export.csv"',
        },
      });
    }

    const headers = Object.keys(rows[0]);
    const lines = [headers.join(",")];
    for (const row of rows) {
      lines.push(headers.map((h) => escapeCsvCell(row[h])).join(","));
    }

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="burgertown-export.csv"',
        "X-Export-Row-Count": String(rows.length),
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: (error as Error).message },
      { status: 500 }
    );
  }
}
