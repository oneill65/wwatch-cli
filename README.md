# wwatch-cli

Poll one address balance over json-rpc and log every delta. No keys, no signing, no npm dependencies; it reads `eth_getBalance` and diffs the result.

## Quick start

```
node --experimental-strip-types src/cli.ts 0xabc0000000000000000000000000000000000001 \
  --rpc http://localhost:8545 --interval 5 --count 3
```

Output on a stub node:

```
0xabc...001 1.5 ETH (first sample)
0xabc...001 2.25 ETH (+0.75)
0xabc...001 2.25 ETH (=)
```

## Flags

| flag | default | meaning |
| --- | --- | --- |
| `--rpc <url>` | `http://localhost:8545` | json-rpc endpoint |
| `--interval <sec>` | `12` | pause between polls |
| `--count <n>` | `0` | stop after n samples, 0 polls forever |
| `--timeout <sec>` | `5` | per-request timeout |
| `--json` | off | one json object per line |

Exit codes: `0` at least one sample succeeded, `1` every poll failed, `2` bad usage.

## JSON lines

With `--json` each sample is one object: `address`, `wei` (decimal string), `hex`, `delta` (decimal string or null) and `direction` (`first`, `up`, `down`, `flat`).

## Notes

- balances stay `bigint`; nothing is rounded through a float
- failed polls are logged to stderr and do not stop the loop
- `--count 1` is a cheap smoke test against a fresh stub

## Tests

```
node --experimental-strip-types --test tests/
```
