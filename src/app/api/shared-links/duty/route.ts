import { NextResponse } from "next/server";
import { z } from "zod";
import { fetchDutyLink } from "@/src/lib/api/shared-links";
import { AuthError, authErrorResponse, PRIVATE_HEADERS, requireSameOrigin } from "@/src/lib/auth/server";
import { LINK_TOKEN_PATTERN } from "@/src/lib/shared-links";

export const runtime = "nodejs";

const BodySchema = z.object({ token: z.string().regex(LINK_TOKEN_PATTERN) });

/** The roster behind a link as it is now, for a page that was left open. The address is in the body, which no log keeps. */
export async function POST(request: Request) {
    try {
        requireSameOrigin(request);
        const body = BodySchema.safeParse(await request.json().catch(() => null));
        if (!body.success) throw new AuthError("링크를 확인해 주세요.", 400);
        const link = await fetchDutyLink(body.data.token);
        if (!link) throw new AuthError("닫혔거나 없는 링크예요.", 404);
        return NextResponse.json(link, { headers: PRIVATE_HEADERS });
    } catch (error) { return authErrorResponse(error); }
}
