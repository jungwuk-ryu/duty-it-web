import assert from "node:assert/strict";
import { test } from "node:test";
import { getLlmsText } from "./llms";
import { VolunteerProgramSchema } from "./schemas/volunteer";
import { SITE_ORIGIN } from "./seo";
import { getAboutStructuredData, SERVICE_FAQS } from "./site-info";

type StructuredQuestion = NonNullable<ReturnType<typeof getAboutStructuredData>["@graph"][number]["mainEntity"]>[number];

test("llms.txt gives dated figures, and tells of a list once it has enough on it", () => {
  const readAt = new Date("2026-12-24T09:00:00+09:00");
  const program = (id: number) => VolunteerProgramSchema.parse({
    id, title: "병원 안내 봉사", organization: { id: 4, name: "듀잇병원" }, category: "MEDICAL_SITE", status: "OPEN", region: "SEOUL", recruitEndDate: "2026-12-31", sources: ["V1365"], openSessionCount: 1,
  });
  const eventTypes = [{ code: "VOLUNTEER", name: "봉사", description: "자원봉사자를 모집하는 활동.", displayOrder: 80 }];
  const read = (volunteers: number) => getLlmsText({ eventTypes, events: null, jobs: null, volunteers: { programs: Array.from({ length: volunteers }, (_, index) => program(index + 1)), readAt } }, readAt);
  const text = read(5);
  assert.match(text, /^# 듀잇/);
  assert.match(text, /^- 봉사활동: 2026년 12월 24일 기준으로 모집 중인 병원·보건 봉사는 5개예요\. /m);
  assert.match(text, /^- \[봉사\]\(https:\/\/www\.dutyit\.net\/events\/types\/volunteer\): 자원봉사자를 모집하는 활동\.$/m);
  assert.ok(text.includes(`(${SITE_ORIGIN}/volunteers/types/hospital)`) && text.includes(`(${SITE_ORIGIN}/volunteers/regions/seoul)`));
  assert.ok(!text.includes("/volunteers/regions/busan"));
  assert.ok(!read(4).includes("/volunteers/types/hospital"));
  // What could not be read gives no figure, and keeps its links.
  assert.ok(!text.includes("- 채용: 2026년") && text.includes(`(${SITE_ORIGIN}/jobs/types/night)`));
  assert.ok(!getLlmsText({ eventTypes: [], events: null, jobs: null, volunteers: null }).includes("## 모집 현황"));
});

test("published FAQ permalinks remain stable and unique", () => {
  // These fragments are public links: editing or reordering copy must not rename them.
  const publishedIds = [
    "faq-browse-without-login",
    "faq-find-events",
    "faq-apply-jobs",
    "faq-save-bookmarks",
    "faq-save-calendar",
    "faq-event-subscriptions",
    "faq-submit-event",
  ];
  const ids = SERVICE_FAQS.map(({ id }) => id);

  assert.equal(new Set(ids).size, ids.length);
  for (const id of publishedIds) assert.ok(ids.includes(id), `Missing published FAQ: ${id}`);
  for (const id of ids) assert.match(id, /^faq-[a-z0-9]+(?:-[a-z0-9]+)*$/);
});

test("FAQ structured data and text index describe the same answers at distinct public anchors", () => {
  const graph = getAboutStructuredData()["@graph"];
  const faqPage = graph.find((entry) => entry["@type"] === "FAQPage");
  const questions = faqPage?.mainEntity;
  const text = getLlmsText({ eventTypes: [], events: null, jobs: null, volunteers: null });

  assert.ok(questions);
  assert.equal(questions.length, SERVICE_FAQS.length);
  const entityIds = new Set<string>();

  for (const { id, question, answer } of SERVICE_FAQS) {
    const questionUrl = `${SITE_ORIGIN}/about#${id}`;
    const answerUrl = `${SITE_ORIGIN}/about#${id}-answer`;
    const entry: StructuredQuestion | undefined = questions.find((item) => item["@id"] === questionUrl);

    assert.ok(entry, `Missing structured question: ${id}`);
    assert.equal(entry.url, questionUrl);
    assert.equal(entry.name, question);
    assert.equal(entry.acceptedAnswer["@id"], answerUrl);
    assert.equal(entry.acceptedAnswer.url, answerUrl);
    assert.equal(entry.acceptedAnswer.text, answer);
    assert.ok(text.includes(`[${question}](${questionUrl})\n${answer}`));

    for (const url of [questionUrl, answerUrl]) {
      assert.equal(entityIds.has(url), false, `Duplicate entity identity: ${url}`);
      entityIds.add(url);
    }
  }
});
