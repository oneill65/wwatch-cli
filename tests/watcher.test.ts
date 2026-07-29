import test from "node:test";
import assert from "node:assert/strict";

import { parseQuantity, parseReading } from "../src/rpc.ts";
import { diff, formatWei, watch } from "../src/watcher.ts";

function reading(wei: bigint) {
  return { address: "0xabc", wei, hex: "0x" + wei.toString(16), block: "latest" };
}

test("parseQuantity accepts hex quantities", () => {
  assert.equal(parseQuantity("0x0"), 0n);
  assert.equal(parseQuantity("0xde0b6b3a7640000"), 1000000000000000000n);
});

test("parseQuantity rejects malformed values", () => {
  assert.throws(() => parseQuantity("12"), /invalid quantity/);
  assert.throws(() => parseQuantity(null), /invalid quantity/);
});

test("parseReading surfaces rpc errors", () => {
  assert.throws(() => parseReading({ error: { message: "boom" } }, "0xabc"), /boom/);
  assert.throws(() => parseReading({ result: "0xzz" }, "0xabc"), /invalid balance/);
});

test("diff reports direction and magnitude", () => {
  const up = diff(reading(10n), reading(25n));
  assert.equal(up.direction, "up");
  assert.equal(up.deltaWei, 15n);
  const down = diff(reading(25n), reading(10n));
  assert.equal(down.direction, "down");
  assert.equal(down.deltaWei, -15n);
  assert.equal(diff(reading(5n), reading(5n)).direction, "flat");
});

test("formatWei trims trailing zeros", () => {
  assert.equal(formatWei(1500000000000000000n), "1.5");
  assert.equal(formatWei(0n), "0");
  assert.equal(formatWei(1n), "0");
  assert.equal(formatWei(1000000000000000000n, 18, 2), "1");
});

test("watch emits deltas across samples", async () => {
  const values = [10n, 30n, 20n];
  let index = 0;
  const seen: string[] = [];
  const errors: Error[] = [];
  const count = await watch(
    async () => reading(values[index++]),
    {
      intervalMs: 1,
      samples: 3,
      onReading: (_reading, delta) => {
        seen.push(delta === null ? "first" : delta.direction);
      },
      onError: (error) => {
        errors.push(error);
      },
    },
    async () => {},
  );
  assert.equal(count, 3);
  assert.equal(errors.length, 0);
  assert.deepEqual(seen, ["first", "up", "down"]);
});
