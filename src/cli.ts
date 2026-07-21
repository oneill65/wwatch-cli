import { pathToFileURL } from "node:url";

import { fetchBalance } from "./rpc.ts";
import type { FetchLike, Reading } from "./rpc.ts";
import { formatWei, watch } from "./watcher.ts";
import type { Delta } from "./watcher.ts";

export type CliOptions = {
  address: string;
  rpc: string;
  intervalMs: number;
  samples: number;
  timeoutMs: number;
  json: boolean;
};

export type CliDeps = {
  fetchImpl: FetchLike;
  write: (line: string) => void;
  writeError: (line: string) => void;
};

export const USAGE = [
  "usage: wwatch <address> [options]",
  "",
  "  --rpc <url>       json-rpc endpoint (default http://localhost:8545)",
  "  --interval <sec>  poll interval in seconds (default 12)",
  "  --count <n>       stop after n samples, 0 means forever (default 0)",
  "  --timeout <sec>   per-request timeout (default 5)",
  "  --json            emit one json object per sample",
  "  --help            print this text",
].join("\n");

export class UsageError extends Error {}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    address: "",
    rpc: "http://localhost:8545",
    intervalMs: 12000,
    samples: 0,
    timeoutMs: 5000,
    json: false,
  };
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--rpc") {
      options.rpc = argv[i + 1] ?? "";
      i += 1;
    } else if (arg === "--interval") {
      options.intervalMs = Number(argv[i + 1] ?? "0") * 1000;
      i += 1;
    } else if (arg === "--count") {
      options.samples = Number(argv[i + 1] ?? "0");
      i += 1;
    } else if (arg === "--timeout") {
      options.timeoutMs = Number(argv[i + 1] ?? "0") * 1000;
      i += 1;
    } else if (arg === "--json") {
      options.json = true;
    } else if (arg === "--help" || arg === "-h") {
      throw new UsageError(USAGE);
    } else if (arg.startsWith("-")) {
      throw new UsageError("unknown flag " + arg);
    } else {
      positional.push(arg);
    }
  }
  if (positional.length !== 1) {
    throw new UsageError("expected exactly one address\n" + USAGE);
  }
  if (!ADDRESS.test(positional[0])) {
    throw new UsageError("address must be 20 bytes of hex: " + positional[0]);
  }
  if (!(options.intervalMs > 0)) {
    throw new UsageError("interval must be positive");
  }
  if (!Number.isInteger(options.samples) || options.samples < 0) {
    throw new UsageError("count must be a non-negative integer");
  }
  options.address = positional[0];
  return options;
}

export function renderLine(reading: Reading, delta: Delta | null, json: boolean): string {
  if (json) {
    return JSON.stringify({
      address: reading.address,
      wei: reading.wei.toString(),
      hex: reading.hex,
      delta: delta ? delta.deltaWei.toString() : null,
      direction: delta ? delta.direction : "first",
    });
  }
  const balance = formatWei(reading.wei) + " ETH";
  if (delta === null) {
    return reading.address + " " + balance + " (first sample)";
  }
  const magnitude = delta.deltaWei < 0n ? -delta.deltaWei : delta.deltaWei;
  const sign = delta.direction === "flat" ? "=" : delta.direction === "up" ? "+" : "-";
  return reading.address + " " + balance + " (" + sign + formatWei(magnitude) + ")";
}

export async function main(argv: string[], deps: Partial<CliDeps> = {}): Promise<number> {
  const fetchImpl = deps.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  const write = deps.write ?? ((line: string) => {
    process.stdout.write(line + "\n");
  });
  const writeError = deps.writeError ?? ((line: string) => {
    process.stderr.write(line + "\n");
  });
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    writeError(error instanceof Error ? error.message : String(error));
    return 2;
  }
  let successes = 0;
  const read = () =>
    fetchBalance({ url: options.rpc, fetchImpl, timeoutMs: options.timeoutMs }, options.address);
  await watch(read, {
    intervalMs: options.intervalMs,
    samples: options.samples,
    onReading: (reading, delta) => {
      successes += 1;
      write(renderLine(reading, delta, options.json));
    },
    onError: (error) => {
      writeError("rpc failure: " + error.message);
    },
  });
  return successes > 0 ? 0 : 1;
}

const entry = process.argv[1] ? pathToFileURL(process.argv[1]).href : "";
if (import.meta.url === entry) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
