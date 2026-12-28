"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { buildCommand, outputDirectory } = require("../vercel.json");

// The release step writes version.json beside each page Compass opens, so Compass's Lab can say
// which release is running (Compass app contract, section 1.3).
test("the release step says which commit this is and when", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "release-"));
  try {
    const files = ["version.json"];
    for (const f of files) fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    execFileSync("sh", ["-c", buildCommand], { cwd: dir, env: { PATH: process.env.PATH, VERCEL_GIT_COMMIT_SHA: "84683b9c0d1e2f3a4b5c6d7e8f9a0b1c2d3e4f5a" } });
    for (const f of files) {
      const said = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
      assert.equal(said.version, "84683b9");
      assert.match(said.updatedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
      assert.ok(Math.abs(Date.now() - Date.parse(said.updatedAt)) < 60_000);
    }
  } finally {
    fs.rmSync(dir, { recursive: true });
  }
  assert.equal(outputDirectory, "."); // the pages themselves are served as they are
});
