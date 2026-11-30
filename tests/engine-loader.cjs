"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const match = html.match(/<script>\s*(\/\* Tradesys Edge Crypto engine[\s\S]*?)<\/script>/i);

if (!match) {
  throw new Error("Could not locate the Tradesys Edge Crypto engine script in index.html");
}

const moduleShim = { exports: {} };
const context = vm.createContext({ module: moduleShim, exports: moduleShim.exports });
const validatorSource = fs.readFileSync(path.join(root, "lib", "market-data-validator.cjs"), "utf8");
vm.runInContext(validatorSource, context, { filename: "market-data-validator.browser.js", timeout: 5000 });
vm.runInContext(match[1], context, {
  filename: "tradesys-engine-baseline.js",
  timeout: 5000
});

module.exports = moduleShim.exports;
