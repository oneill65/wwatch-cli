export type RpcReply = {
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
};

export type FetchLike = (
  url: string,
  init: {
    method: string;
    headers: Record<string, string>;
    body: string;
    signal?: AbortSignal;
  },
) => Promise<RpcReply>;

export type Reading = {
  address: string;
  wei: bigint;
  hex: string;
  block: string;
};

export type ClientOptions = {
  url: string;
  fetchImpl: FetchLike;
  timeoutMs: number;
};

const QUANTITY = /^0x[0-9a-fA-F]+$/;

export function parseQuantity(value: unknown): bigint {
  if (typeof value !== "string" || !QUANTITY.test(value)) {
    throw new Error("invalid quantity: " + String(value));
  }
  return BigInt(value);
}

export function parseReading(payload: unknown, address: string): Reading {
  const body = payload as { result?: unknown; error?: { message?: string } } | null;
  if (body === null || typeof body !== "object") {
    throw new Error("rpc reply is not an object");
  }
  if (body.error) {
    throw new Error("rpc error: " + (body.error.message ?? "unknown"));
  }
  const hex = body.result;
  if (typeof hex !== "string" || !QUANTITY.test(hex)) {
    throw new Error("invalid balance payload");
  }
  return { address, wei: BigInt(hex), hex, block: "latest" };
}

export async function fetchBalance(options: ClientOptions, address: string): Promise<Reading> {
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, options.timeoutMs);
  try {
    const reply = await options.fetchImpl(options.url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "eth_getBalance",
        params: [address, "latest"],
      }),
      signal: controller.signal,
    });
    if (!reply.ok) {
      throw new Error("rpc http status " + reply.status);
    }
    return parseReading(await reply.json(), address);
  } finally {
    clearTimeout(timer);
  }
}
