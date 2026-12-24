import assert from "node:assert/strict";
import { test } from "node:test";
import { getEventsListMetadata, getJobsListMetadata, getVolunteersListMetadata } from "./list-seo";

test("default pagination has its own canonical and remains indexable", () => {
  for (const [page, metadata] of [
    ["events?cursor=next%2B%2F%3D", getEventsListMetadata({ cursor: "next+/=" })],
    ["jobs?page=2", getJobsListMetadata({ page: "2" })], ["volunteers?page=2", getVolunteersListMetadata({ page: "2" })],
  ] as const) {
    assert.equal(metadata.alternates?.canonical, `https://www.dutyit.net/${page}`);
    assert.deepEqual(metadata.robots, { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 });
    assert.equal(metadata.openGraph?.url, metadata.alternates?.canonical);
    assert.ok(metadata.description);
    assert.ok(metadata.twitter);
  }
});

test("later pages have a title of their own", () => {
  assert.match(getJobsListMetadata({ page: "2" }).title, / \(2쪽\) \| 듀잇$/);
  assert.equal(getJobsListMetadata({ q: "수원", page: "2" }).title, "수원 채용 공고 (2쪽) | 듀잇");
  assert.equal(getVolunteersListMetadata({ q: "부산", page: "1" }).title, "부산 봉사활동 | 듀잇");
});

test("presentation and default values collapse to the base URL", () => {
  assert.equal(getEventsListMetadata({ view: "list", field: "CREATED_AT", statusGroup: "ACTIVE", types: "invalid" }).alternates?.canonical, "https://www.dutyit.net/events");
  assert.equal(getJobsListMetadata({ region: "invalid", page: "1", sort: "newest" }).alternates?.canonical, "https://www.dutyit.net/jobs");
});

test("filters, searches and alternate sorts are noindex,follow without collapsing different content to page one", () => {
  for (const params of [{ searchKeyword: "간호" }, { hostId: "42" }, { types: "SEMINAR" }, { field: "VIEW_COUNT" }, { statusGroup: "FINISHED" }]) {
    const data = getEventsListMetadata({ ...params, cursor: "next" });
    assert.deepEqual(data.robots, { index: false, follow: true });
    assert.match(String(data.alternates?.canonical), /cursor=next/);
  }
  for (const params of [{ q: "병원" }, { region: "SEOUL" }, { employmentType: "FULL_TIME" }, { closeType: "ONGOING" }, { type: "night" }, { sort: "deadline" }]) {
    const data = getJobsListMetadata({ ...params, page: "2" });
    assert.deepEqual(data.robots, { index: false, follow: true });
    assert.match(String(data.alternates?.canonical), /page=2/);
  }
  assert.equal(getEventsListMetadata({ types: ["SEMINAR", "CONFERENCE", "SEMINAR"] }).alternates?.canonical, "https://www.dutyit.net/events?types=CONFERENCE%2CSEMINAR");
});
