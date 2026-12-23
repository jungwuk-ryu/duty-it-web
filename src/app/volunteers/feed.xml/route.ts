import { getFeedResponse } from "@/src/lib/api/feeds";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export const GET = () => getFeedResponse("volunteers");
