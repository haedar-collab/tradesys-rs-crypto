"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const nodeApi = require("../lib/market-data-validator.cjs");

test("market data validator exposes the same API in browser and CommonJS", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../lib/market-data-validator.cjs"), "utf8");
  const browserContext = vm.createContext({});
  vm.runInContext(source, browserContext, { filename: "market-data-validator.browser.js" });

  assert.equal(typeof browserContext.TradesysMarketDataValidator.validateKlines, "function");
  assert.deepEqual(
    Object.keys(browserContext.TradesysMarketDataValidator.CODES).sort(),
    Object.keys(nodeApi.CODES).sort()
  );
});

test("browser and CommonJS validators return equivalent diagnostics", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../lib/market-data-validator.cjs"), "utf8");
  const browserContext = vm.createContext({});
  vm.runInContext(source, browserContext, { filename: "market-data-validator.browser.js" });

  const now = 100_000_000;
  const hour = 60 * 60 * 1000;
  const rows = [
    [now - 3 * hour, "10", "12", "9", "11", "100", now - 2 * hour - 1, "1100"],
    [now - 2 * hour, "11", "13", "10", "12", "120", now - hour - 1, "1440"]
  ];
  const options = { now, intervalMs: hour, minCandles: 2 };
  const nodeResult = nodeApi.validateKlines(rows, options);
  const browserResult = browserContext.TradesysMarketDataValidator.validateKlines(rows, options);

  assert.deepEqual(JSON.parse(JSON.stringify(browserResult)), nodeResult);
});

test("browser validator rejects malformed market data without repairing source rows", () => {
  const source = fs.readFileSync(path.resolve(__dirname, "../lib/market-data-validator.cjs"), "utf8");
  const browserContext = vm.createContext({});
  vm.runInContext(source, browserContext, { filename: "market-data-validator.browser.js" });

  const now = 100_000_000;
  const rows = [[now - 60_000, "10", "8", "9", "11", "-5", now - 1, "NaN"]];
  const before = JSON.stringify(rows);
  const result = browserContext.TradesysMarketDataValidator.validateKlines(rows, { now, intervalMs: 60_000 });

  assert.equal(result.status, "INVALID");
  assert.equal(result.valid, false);
  assert.equal(JSON.stringify(rows), before);
});
