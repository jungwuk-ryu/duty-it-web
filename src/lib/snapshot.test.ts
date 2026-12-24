import assert from "node:assert/strict";
import { test } from "node:test";
import { createSnapshot } from "./snapshot";

function source() {
  let clock = 0;
  const loads: { resolve: (value: string) => void; reject: (error: Error) => void }[] = [];
  const snapshot = createSnapshot<string>(
    () => new Promise((resolve, reject) => { loads.push({ resolve, reject }); }),
    { ttl: 100, maxAge: 1_000, retryAfter: 50, now: () => clock },
  );
  return { snapshot, loads, pass: (ms: number) => { clock += ms; } };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));

test("readers share one load, and later ones get the old result while it refreshes", async () => {
  const { snapshot, loads, pass } = source();
  const first = Promise.all([snapshot.get(), snapshot.get()]);
  loads[0].resolve("a");
  assert.deepEqual(await first, ["a", "a"]);
  assert.equal(loads.length, 1);
  pass(99);
  assert.equal(await snapshot.get(), "a");
  assert.equal(loads.length, 1);
  pass(1);
  assert.deepEqual([await snapshot.get(), await snapshot.get()], ["a", "a"]);
  assert.equal(loads.length, 2);
  loads[1].resolve("b");
  await settle();
  assert.equal(await snapshot.get(), "b");
});

test("a failed refresh keeps the old result until it is too old, and is not retried at once", async () => {
  const { snapshot, loads, pass } = source();
  const first = snapshot.get();
  loads[0].resolve("a");
  await first;
  pass(100);
  await snapshot.get();
  loads[1].reject(new Error("down"));
  await settle();
  assert.equal(await snapshot.get(), "a");
  assert.equal(loads.length, 2);
  pass(50);
  await snapshot.get();
  assert.equal(loads.length, 3);
  loads[2].reject(new Error("still down"));
  await settle();
  pass(900);
  const late = snapshot.get();
  loads[3].reject(new Error("gone"));
  await assert.rejects(late, /gone/);
  await assert.rejects(snapshot.get(), /gone/);
  assert.equal(loads.length, 4);
  // With nothing left to show, it does not take as long.
  pass(5);
  const back = snapshot.get();
  loads[4].resolve("b");
  assert.equal(await back, "b");
});

test("a reader who needs a recent result waits for it", async () => {
  const { snapshot, loads, pass } = source();
  const first = snapshot.fresh(50);
  loads[0].resolve("a");
  assert.equal(await first, "a");
  pass(49);
  assert.equal(await snapshot.fresh(50), "a");
  pass(1);
  const next = snapshot.fresh(50);
  // Others are served meanwhile.
  assert.equal(await snapshot.get(), "a");
  loads[1].resolve("b");
  assert.equal(await next, "b");
  pass(50);
  const failed = snapshot.fresh(50);
  loads[2].reject(new Error("down"));
  await assert.rejects(failed, /down/);
  assert.equal(loads.length, 3);
});

test("a page can go on without the first result", async () => {
  const { snapshot, loads } = source();
  assert.equal(await snapshot.within(5), null);
  loads[0].resolve("a");
  await settle();
  assert.equal(await snapshot.within(5), "a");
  const failing = createSnapshot(() => Promise.reject(new Error("down")), { ttl: 1, maxAge: 1 });
  assert.equal(await failing.within(5), null);
});
