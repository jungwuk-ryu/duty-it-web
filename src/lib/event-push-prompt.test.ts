import assert from "node:assert/strict";
import { test } from "node:test";
import { isEventPushPage, newEventSubscriptionInputs, parseEventPushPromptRecord } from "./event-push-prompt.ts";
import { SubscriptionsSchema, type Subscription } from "./notifications.ts";

const createdAt = "2026-10-05T10:00:00";
// DuIt's list at the time of the opt-in, including a type added after the app's eleven.
const typeCodes = ["CONFERENCE", "VOLUNTEER", "INTERNSHIP", "ETC"];
const typeSubscription = (id: number, eventTypeCode: string): Subscription =>
    SubscriptionsSchema.parse([{ id, createdAt, type: "EVENT_TYPE", eventType: "TRAINING", eventTypeCode, eventTypeName: eventTypeCode }])[0];

test("first event opt-in subscribes to every type DuIt lists, keeping job subscriptions apart", () => {
    const jobs: Subscription[] = [{ id: 4, createdAt, type: "JOB_KEYWORD", keyword: "간호사" }];
    const inputs = newEventSubscriptionInputs(jobs, typeCodes);
    assert.deepEqual(inputs, typeCodes.map((eventTypeCode) => ({ type: "EVENT_TYPE", eventTypeCode })));
    assert.equal(jobs.length, 1);
});
test("existing keyword, host, or type choices are preserved by the desktop opt-in", () => {
    const subscriptions: Subscription[] = [
        typeSubscription(1, "VOLUNTEER"),
        { id: 2, createdAt, type: "EVENT_KEYWORD", keyword: "연구" },
        { id: 3, createdAt, type: "EVENT_HOST", host: { id: 6, name: "간호협회" } },
    ];
    for (const subscription of subscriptions) assert.deepEqual(newEventSubscriptionInputs([subscription], typeCodes), []);
});
test("retrying a partial all-type opt-in creates only missing subscriptions, by exact type code", () => {
    // INTERNSHIP's legacy value is TRAINING; it still counts as INTERNSHIP.
    const subscriptions = [typeSubscription(1, "VOLUNTEER"), typeSubscription(2, "INTERNSHIP")];
    const remaining = newEventSubscriptionInputs(subscriptions, typeCodes, true);
    assert.deepEqual(remaining.map((item) => item.type === "EVENT_TYPE" && item.eventTypeCode), ["CONFERENCE", "ETC"]);
    const complete = typeCodes.map((code, index) => typeSubscription(index + 1, code));
    assert.deepEqual(newEventSubscriptionInputs(complete, typeCodes, true), []);
});
test("reminder preferences reject malformed account IDs and preserve the seven-day snooze", () => {
    const record = { version: 1, dismissedUntil: Date.now() + 604_800_000, pendingAllUserId: 7, pendingSetupUserId: 7 };
    assert.deepEqual(parseEventPushPromptRecord(JSON.stringify(record)), record);
    for (const value of ["bad JSON", JSON.stringify({ ...record, version: 2 }), JSON.stringify({ ...record, pendingAllUserId: -1 })]) {
        assert.equal(parseEventPushPromptRecord(value).pendingAllUserId, null);
        assert.equal(parseEventPushPromptRecord(value).dismissedUntil, 0);
    }
    assert.ok(isEventPushPage("/events"));
    assert.ok(isEventPushPage("/events/901"));
    for (const path of ["/", "/jobs", "/notifications", "/events/new", "/events/901/edit"]) assert.equal(isEventPushPage(path), false);
});
