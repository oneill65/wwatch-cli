import type { Reading } from "./rpc.ts";

export type Delta = {
  address: string;
  previousWei: bigint;
  currentWei: bigint;
  deltaWei: bigint;
  direction: "up" | "down" | "flat";
};

export type WatchOptions = {
  intervalMs: number;
  samples: number;
  onReading: (reading: Reading, delta: Delta | null) => void;
  onError: (error: Error) => void;
};

export type SleepLike = (ms: number) => Promise<void>;

export const defaultSleep: SleepLike = (ms) =>
  new Promise((resolve) => {
    setTimeout(resolve, ms);
  });

export function diff(previous: Reading, current: Reading): Delta {
  const deltaWei = current.wei - previous.wei;
  let direction: Delta["direction"] = "flat";
  if (deltaWei > 0n) {
    direction = "up";
  } else if (deltaWei < 0n) {
    direction = "down";
  }
  return {
    address: current.address,
    previousWei: previous.wei,
    currentWei: current.wei,
    deltaWei,
    direction,
  };
}

export function formatWei(wei: bigint, decimals = 18, precision = 6): string {
  const negative = wei < 0n;
  const abs = negative ? -wei : wei;
  const base = 10n ** BigInt(decimals);
  const whole = abs / base;
  const fraction = abs % base;
  const padded = fraction.toString().padStart(decimals, "0").slice(0, precision).replace(/0+$/, "");
  const body = padded.length > 0 ? whole.toString() + "." + padded : whole.toString();
  return negative ? "-" + body : body;
}

export async function watch(
  read: () => Promise<Reading>,
  options: WatchOptions,
  sleep: SleepLike = defaultSleep,
): Promise<number> {
  let previous: Reading | null = null;
  let count = 0;
  while (options.samples === 0 || count < options.samples) {
    try {
      const current = await read();
      const delta = previous === null ? null : diff(previous, current);
      options.onReading(current, delta);
      previous = current;
    } catch (error) {
      options.onError(error instanceof Error ? error : new Error(String(error)));
    }
    count += 1;
    if (options.samples !== 0 && count >= options.samples) {
      break;
    }
    await sleep(options.intervalMs);
  }
  return count;
}
