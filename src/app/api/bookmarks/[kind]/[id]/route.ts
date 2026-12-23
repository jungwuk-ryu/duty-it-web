import { NextResponse } from "next/server";
import { AuthError, authErrorResponse, PRIVATE_HEADERS, requireSameOrigin, requireSession, upstreamFetch } from "@/src/lib/auth/server";
import { BookmarkIdSchema, BookmarkKindSchema, BookmarkToggleSchema, type BookmarkKind } from "@/src/lib/bookmarks";

export const runtime = "nodejs";
type Context = { params: Promise<{ kind: string; id: string }> };

const PATHS: Record<BookmarkKind, { item: string; toggle: string }> = {
    events: { item: "/v2/events", toggle: "/v1/bookmarks" },
    jobs: { item: "/v1/job-postings", toggle: "/v1/job-bookmarks" },
    volunteers: { item: "/v1/volunteers", toggle: "/v1/volunteer-bookmarks" },
};

async function handle(context: Context, toggle: boolean) {
    const params = await context.params;
    const kind = BookmarkKindSchema.safeParse(params.kind);
    const id = BookmarkIdSchema.safeParse(params.id);
    if (!kind.success || !id.success) throw new AuthError("북마크 정보를 확인해 주세요.", 400);
    const session = await requireSession();
    const response = await upstreamFetch(`${PATHS[kind.data][toggle ? "toggle" : "item"]}/${id.data}`, session.accessToken, toggle ? "POST" : "GET");
    const body = await response.json();
    // A volunteer program carries it in its summary.
    const result = BookmarkToggleSchema.parse(kind.data === "volunteers" && !toggle ? body?.summary : body);
    return NextResponse.json(result, { headers: PRIVATE_HEADERS });
}

export async function GET(_request: Request, context: Context) {
    try { return await handle(context, false); } catch (error) { return authErrorResponse(error); }
}
export async function POST(request: Request, context: Context) {
    try { requireSameOrigin(request); return await handle(context, true); } catch (error) { return authErrorResponse(error); }
}
