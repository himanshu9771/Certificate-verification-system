"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

const script = path.join(__dirname, "..", "scripts", "verify-certificate.js");

test("CLI requires an image or an ID", () => {
  const result = spawnSync(process.execPath, [script], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage:/);
});

test("ID lookup matches a supplied record", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cert-skill-"));
  try {
    const records = path.join(dir, "records.json");
    fs.writeFileSync(records, JSON.stringify([
      { certificateId: "CERT-2026-1001", studentName: "Asha Sharma" }
    ]));
    const result = spawnSync(process.execPath, [
      script, "--id", "CERT-2026-1001", "--records", records, "--json"
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.verdict, "record_match");
    assert.equal(output.nameMatch, true);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("Unknown ID is not described as fraud", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cert-skill-"));
  try {
    const records = path.join(dir, "records.json");
    fs.writeFileSync(records, JSON.stringify([
      { certificateId: "CERT-2026-1001", studentName: "Asha Sharma" }
    ]));
    const result = spawnSync(process.execPath, [
      script, "--id", "CERT-2026-9999", "--records", records, "--json"
    ], { encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    const output = JSON.parse(result.stdout);
    assert.equal(output.verdict, "record_not_found");
    assert.match(output.note, /does not establish.*fraudulent/i);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
