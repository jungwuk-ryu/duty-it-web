import { NextResponse } from "next/server";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";

export const runtime = "nodejs";

// DuIt's event types for browser code that is not rendered with a page's data.
export async function GET() {
    const catalog = await getEventTypeCatalog();
    return NextResponse.json(
        { types: catalog.types.map(({ code, name }) => ({ code, name })) },
        {
            headers: {
                // As long as DuIt's own answer, so an added or deleted type
                // reaches browsers within minutes. A fallback list is not kept.
                "Cache-Control": catalog.live
                    ? "public, max-age=300, s-maxage=300, stale-while-revalidate=300"
                    : "no-store",
            },
        },
    );
}
