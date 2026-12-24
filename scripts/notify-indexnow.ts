import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { assertOwnPages, planNotifications, publishToIndexNow, readSitemap, type KnownPages } from "../src/lib/indexnow";
import { SITE_ORIGIN } from "../src/lib/seo";

const read = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`사이트맵을 읽지 못했습니다: ${url} (${response.status})`);
  return readSitemap(await response.text());
};

/** Every page the deployed site lists. One file that cannot be read stops it all: its pages would look gone. */
async function readPages(): Promise<KnownPages> {
  const files = Object.keys(await read(`${SITE_ORIGIN}/sitemap.xml`));
  assertOwnPages(files);
  const pages = Object.assign({}, ...await Promise.all(files.map(read))) as KnownPages;
  if (Object.keys(pages).length === 0) throw new Error("사이트맵이 비어 있습니다.");
  return pages;
}

async function main() {
  const { values } = parseArgs({ options: {
    url: { type: "string", multiple: true },
    state: { type: "string" },
    publish: { type: "boolean", default: false },
  } });
  if (Boolean(values.url) === Boolean(values.state)) throw new Error("--state <파일> 또는 --url <주소> 가운데 하나를 지정하세요.");

  const { state } = values;
  const pages = state ? await readPages() : null;
  const known = state ? await readFile(state, "utf8").then((text) => JSON.parse(text) as KnownPages, (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return null;
    throw error;
  }) : null;
  const urls = pages ? planNotifications(pages, known) : [...new Set(values.url)];
  assertOwnPages(urls);

  if (!values.publish) {
    console.info(JSON.stringify({ mode: "미리보기: 외부 전송 없음", firstRun: state ? known == null : undefined, count: urls.length, urls }, null, 2));
    return;
  }
  await publishToIndexNow(urls);
  if (state) await writeFile(state, JSON.stringify(pages));
  console.info(JSON.stringify({ sent: urls.length }));
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "IndexNow 알림에 실패했습니다.");
  process.exitCode = 1;
});
