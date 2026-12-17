import test from "node:test";
import assert from "node:assert/strict";

import { fetchBalance, parseReading } from "../src/rpc.ts";
import type { FetchLike } from "../src/rpc.ts";

const ADDRESS = "0x" + "a".repeat(40);

function reply(payload: unknown, ok = true, status = 200) {
  return { ok, status, json: async () => payload };
}

test("fetchBalance posts eth_getBalance", async () => {
  const bodies: string[] = [];
  const fetchImpl: FetchLike = async (_url, init) => {
    bodies.push(init.body);
    return reply({ jsonrpc: "2.0", id: 1, result: "0x10" });
  };
  const reading = await fetchBalance({ url: "http://stub", fetchImpl, timeoutMs: 1000 }, ADDRESS);
  assert.equal(reading.wei, 16n);
  assert.match(bodies[0], /eth_getBalance/);
});

test("fetchBalance rejects http failures", async () => {
  const fetchImpl: FetchLike = async () => reply({}, false, 503);
  await assert.rejects(
    fetchBalance({ url: "http://stub", fetchImpl, timeoutMs: 1000 }, ADDRESS),
    /503/,
  );
});

test("parseReading keeps the raw hex", () => {
  const reading = parseReading({ result: "0xff" }, ADDRESS);
  assert.equal(reading.hex, "0xff");
  assert.equal(reading.wei, 255n);
});
