import assert from "node:assert/strict";
import { test } from "node:test";
import { z } from "zod";
import { JobPostingPageSchema } from "./job";
import { listOfReadable } from "./list";

test("an item that cannot be read is left out, a list of such items is refused", (t) => {
  const log = t.mock.method(console, "error", () => {});
  const list = listOfReadable(z.object({ id: z.number(), name: z.string().trim() }));
  assert.deepEqual(list.parse([]), []);
  assert.deepEqual(list.parse([{ id: 1, name: " 가 " }, { id: 2, name: "나" }]), [{ id: 1, name: "가" }, { id: 2, name: "나" }]);
  assert.equal(log.mock.callCount(), 0);
  assert.deepEqual(list.parse([{ id: 1, name: "가" }, { id: 2, name: null }, null]), [{ id: 1, name: "가" }]);
  // The last page of a list can have one item.
  assert.deepEqual(list.parse([{ id: 2 }]), []);
  assert.equal(log.mock.callCount(), 2);
  assert.match(String(log.mock.calls[0].arguments[1]), /"id":2/);
  assert.equal(list.safeParse([{ id: 1 }, { id: 2 }]).success, false);
  assert.equal(list.safeParse(null).success, false);
});

test("a posting without its employer does not take the others along", (t) => {
  t.mock.method(console, "error", () => {});
  const posting = { id: 1, isActive: true, company: { id: 1 } };
  const page = JobPostingPageSchema.parse({ content: [posting, { ...posting, id: 2, company: null }, { ...posting, id: 3 }], pageInfo: { hasNext: false, nextCursor: null, pageSize: 3 } });
  assert.deepEqual(page.content.map(({ id }) => id), [1, 3]);
});
