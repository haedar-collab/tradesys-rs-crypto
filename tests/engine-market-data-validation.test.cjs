"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const E = require("./engine-loader.cjs");

const MINUTE = 60_000;
const NOW = 10_000_000;
function candle(openTime, closeTime, values = {}) {
  const open = values.open ?? 10, high = values.high ?? 12, low = values.low ?? 9, close = values.close ?? 11;
  const volume = values.volume ?? 100, quoteVolume = values.quoteVolume ?? 1100;
  return [openTime, String(open), String(high), String(low), String(close), String(volume), closeTime, String(quoteVolume), 0, 0, 0, "0"];
}

test("series validates explicitly supplied interval and preserves valid OHLCV values", () => {
  const rows = [
    candle(NOW - 3 * MINUTE, NOW - 2 * MINUTE - 1),
    candle(NOW - 2 * MINUTE, NOW - MINUTE - 1, { open: 11, high: 14, low: 10, close: 13, volume: 120, quoteVolume: 1560 })
  ];
  const result = E.series(rows, NOW, MINUTE, { symbol: "TESTUSDT", interval: "1m" });
  assert.deepEqual(Array.from(result.t), rows.map(row => row[0]));
  assert.deepEqual(Array.from(result.ct), rows.map(row => row[6]));
  assert.deepEqual(Array.from(result.o), [10, 11]);
  assert.deepEqual(Array.from(result.h), [12, 14]);
  assert.deepEqual(Array.from(result.l), [9, 10]);
  assert.deepEqual(Array.from(result.c), [11, 13]);
  assert.deepEqual(Array.from(result.v), [1100, 1560]);
});

test("series blocks malformed OHLCV with symbol and interval diagnostics", () => {
  const rows = [candle(NOW - MINUTE, NOW - 1, { high: 8 })];
  assert.throws(
    () => E.series(rows, NOW, MINUTE, { symbol: "BROKENUSDT", interval: "1m" }),
    error => error.code === "INVALID_MARKET_DATA" &&
      error.diagnostics.symbol === "BROKENUSDT" &&
      error.diagnostics.interval === "1m" &&
      error.diagnostics.report.errors.some(item => item.code === "HIGH_BELOW_RANGE")
  );
});

test("series blocks duplicate timestamps, out-of-order rows, and interval gaps", () => {
  const first = candle(NOW - 4 * MINUTE, NOW - 3 * MINUTE - 1);
  const duplicate = candle(NOW - 4 * MINUTE, NOW - 3 * MINUTE - 1);
  const outOfOrder = candle(NOW - 5 * MINUTE, NOW - 4 * MINUTE - 1);
  const gap = candle(NOW - MINUTE, NOW - 1);
  for (const rows of [[first, duplicate], [first, outOfOrder], [first, gap]]) {
    assert.throws(() => E.series(rows, NOW, MINUTE, { symbol: "TESTUSDT", interval: "1m" }), error => error.code === "INVALID_MARKET_DATA");
  }
});

test("series keeps legacy behavior when interval validation is not requested", () => {
  const malformed = [candle(NOW - MINUTE, NOW - 1, { high: 8 })];
  assert.equal(E.series(malformed, NOW).c.length, 1);
});

test("series excludes only the final still-forming candle before validation", () => {
  const closed = candle(NOW - 2 * MINUTE, NOW - MINUTE - 1);
  const forming = candle(NOW - MINUTE, NOW + MINUTE - 1);
  const result = E.series([closed, forming], NOW, MINUTE, { symbol: "TESTUSDT", interval: "1m" });
  assert.deepEqual(Array.from(result.t), [closed[0]]);
  assert.deepEqual(Array.from(result.c), [11]);
});

test("series rejects a still-forming candle when it is not the final row", () => {
  const forming = candle(NOW - MINUTE, NOW + MINUTE - 1);
  const closed = candle(NOW - 2 * MINUTE, NOW - MINUTE - 1);
  assert.throws(
    () => E.series([forming, closed], NOW, MINUTE, { symbol: "TESTUSDT", interval: "1m" }),
    error => error.code === "INVALID_MARKET_DATA"
  );
});
