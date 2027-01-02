import { NextResponse } from "next/server";
import { z } from "zod";
import { openDaysOff } from "@/src/lib/api/shared-links";
import { AuthError, authErrorResponse, PRIVATE_HEADERS, requireSameOrigin } from "@/src/lib/auth/server";
import { LINK_TOKEN_PATTERN } from "@/src/lib/shared-links";

export const runtime = "nodejs";

const BodySchema = z.object({ token: z.string().regex(LINK_TOKEN_PATTERN), viewer: z.string().regex(/^[a-f0-9]{32}$/) });

/** Opens somebody's days off for the browser that asks. A link for one person is then closed to all others. */
export async function POST(request: Request) {
    try {
        requireSameOrigin(request);
        const body = BodySchema.safeParse(await request.json().catch(() => null));
        if (!body.success) throw new AuthError("링크를 확인해 주세요.", 400);
        const opened = await openDaysOff(body.data.token, body.data.viewer);
        if (!opened) throw new AuthError("닫혔거나 없는 링크예요.", 404);
        return NextResponse.json(opened, { headers: PRIVATE_HEADERS });
    } catch (error) { return authErrorResponse(error); }
}
