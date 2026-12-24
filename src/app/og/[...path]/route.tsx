import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { ShareCardImage, SIDE, type SharePoster } from "@/src/components/share/ShareCardImage";
import { loadShareCard } from "@/src/lib/api/share-card";
import { getShareImagePath, SHARE_SIZE, type ShareCard } from "@/src/lib/share-card";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** `/og/jobs/9005.jpg?v=…`: the picture that goes with a link to /jobs/9005. */
export async function GET(request: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const [, name] = /^(.+)\.jpg$/.exec((await params).path.join("/")) ?? [];
  const path = name && (name === "home" ? "/" : `/${name}`);
  const card = path ? await loadShareCard(path) : null;
  if (!path || !card) return new Response("Not found", { status: 404 });

  // One address for each picture, whatever is asked for: an old link gets today's, and
  // nobody can have the same one drawn over and over under other names.
  const address = getShareImagePath(path, card);
  const { pathname, search } = new URL(request.url);
  if (pathname + search !== address) return new Response(null, { status: 307, headers: { Location: address, "Cache-Control": "public, max-age=300" } });

  const { picture, isWhole } = await inTurn(() => draw(card));
  return new Response(picture, {
    // The address stands for the poster too. One that could not be read now may be there in a while.
    headers: { "Content-Type": "image/jpeg", "Cache-Control": `public, max-age=${isWhole ? "31536000, immutable" : "300"}`, "X-Content-Type-Options": "nosniff" },
  });
}

// Two at a time: pictures can wait for each other, and pages must not.
const turns: Promise<unknown>[] = [Promise.resolve(), Promise.resolve()];
let turn = 0;
function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
  const mine = turn++ % turns.length;
  const result = turns[mine].then(work);
  turns[mine] = result.catch(() => {});
  return result;
}

let files: Promise<{ fonts: { name: string; data: Buffer; weight: 500 | 700; style: "normal" }[]; logo: string }> | undefined;
async function readFiles() {
  const [medium, bold, logo] = await Promise.all([
    readFile(join(process.cwd(), "assets/fonts/Pretendard-Medium.woff")),
    readFile(join(process.cwd(), "assets/fonts/Pretendard-Bold.woff")),
    readFile(join(process.cwd(), "public/app-icon-transparent.png")),
  ]);
  return {
    fonts: [{ name: "Pretendard", data: medium, weight: 500 as const, style: "normal" as const }, { name: "Pretendard", data: bold, weight: 700 as const, style: "normal" as const }],
    logo: `data:image/png;base64,${logo.toString("base64")}`,
  };
}

async function draw(card: ShareCard): Promise<{ picture: ArrayBuffer; /** Whether nothing of it is missing. */ isWhole: boolean }> {
  files ??= readFiles().catch((error) => { files = undefined; throw error; });
  const [{ fonts, logo }, poster] = await Promise.all([files, card.side?.poster ? readPoster(card.side.poster) : null]);
  // Drawn by sharp, off the thread that answers requests. What it is given is made here:
  // words as outlines, and the poster as sharp itself wrote it.
  const drawn = new ImageResponse(<ShareCardImage card={card} logo={logo} poster={poster} />, { ...SHARE_SIZE, fonts, renderer: "sharp" });
  const picture = await sharp(await drawn.arrayBuffer()).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
  return { picture: new Uint8Array(picture).buffer, isWhole: poster != null || !card.side?.poster };
}

/** An event's poster in the width it has here. Without one that can be read, the card shows the day. */
async function readPoster(url: string): Promise<SharePoster | null> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) return null;
    const poster = sharp(await response.arrayBuffer(), { limitInputPixels: 60_000_000 });
    const { autoOrient: upright } = await poster.metadata();
    // A long one is cut below, as its title stands at the top.
    const height = Math.min(SIDE.height, Math.round(SIDE.width * upright.height / upright.width));
    const data = await poster.autoOrient().resize({ width: SIDE.width * 2, height: height * 2, fit: "cover", position: "top" })
      .flatten({ background: "#fff" }).jpeg({ quality: 85 }).toBuffer();
    return { src: `data:image/jpeg;base64,${data.toString("base64")}`, width: SIDE.width, height };
  } catch (error) {
    console.warn("A poster could not be read for a share card.", { url, error });
    return null;
  }
}
