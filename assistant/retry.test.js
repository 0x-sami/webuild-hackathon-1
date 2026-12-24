import test from "node:test";
import assert from "node:assert/strict";
import { withRetry } from "../src/lib/retry.js";

const failure = (temporary, connection = false) => Object.assign(new Error("failed"), { temporary, connection });
// Fails with each error in turn, then answers.
const failing = (...errors) => {
  const attempt = async () => {
    attempt.calls += 1;
    if (errors.length) throw errors.shift();
    return "answer";
  };
  attempt.calls = 0;
  return attempt;
};
const delays = [1, 1];

test("tries again after temporary failures, and says so", async () => {
  const attempt = failing(failure(true), failure(true));
  let retries = 0;
  assert.equal(await withRetry(attempt, { delays, onRetry: () => { retries += 1; } }), "answer");
  assert.deepEqual([attempt.calls, retries], [3, 2]);
});

test("gives up after three tries, at once when trying again is no use, and when it took too long", async () => {
  const always = failing(failure(true), failure(true), failure(true), failure(true));
  await assert.rejects(withRetry(always, { delays }), /failed/);
  assert.equal(always.calls, 3);
  const lasting = failing(failure(false));
  await assert.rejects(withRetry(lasting, { delays }), /failed/);
  assert.equal(lasting.calls, 1);
  const slow = failing(failure(true));
  let clock = 0;
  await assert.rejects(withRetry(slow, { delays, now: () => (clock += 60_000) }), /failed/);
  assert.equal(slow.calls, 1);
});

test("stopping during the wait means no more tries", async () => {
  const controller = new AbortController();
  const attempt = failing(failure(true));
  await assert.rejects(withRetry(attempt, { delays: [60_000], signal: controller.signal, onRetry: () => setTimeout(() => controller.abort(), 5) }));
  assert.equal(attempt.calls, 1);
});

test("without a connection it keeps trying, then gives the service all its tries", async () => {
  const lost = Array.from({ length: 20 }, () => failure(true, true));
  const attempt = failing(...lost, failure(true), failure(true));
  const reasons = [];
  assert.equal(await withRetry(attempt, { delays, longest: 1, onRetry: (reason) => reasons.push(reason) }), "answer");
  assert.equal(attempt.calls, 23);
  assert.deepEqual([reasons[0], reasons.at(-1)], ["connection", "service"]);
});

test("coming back online ends the wait, and stopping ends it for good", async () => {
  const network = new EventTarget();
  const attempt = failing(failure(true, true));
  const startedAt = Date.now();
  assert.equal(await withRetry(attempt, { network, onRetry: () => setTimeout(() => network.dispatchEvent(new Event("online")), 5) }), "answer");
  assert.ok(Date.now() - startedAt < 500);
  const controller = new AbortController();
  const offline = failing(failure(true, true));
  await assert.rejects(withRetry(offline, { signal: controller.signal, onRetry: () => setTimeout(() => controller.abort(), 5) }));
  assert.equal(offline.calls, 1);
});
