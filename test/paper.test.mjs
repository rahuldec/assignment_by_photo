import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Packer } from "docx";
import { buildDocx } from "../lib/docx.ts";
import { Paper, countWarnings, fileName, optionColumns, sectionMarks, totalMarks } from "../lib/paper.ts";

const sample = () => Paper.parse(JSON.parse(readFileSync(new URL("sample.json", import.meta.url), "utf8")));

test("a correct 40-mark paper has no warnings", () => {
  assert.equal(totalMarks(sample()), 40);
  assert.deepEqual(countWarnings(sample()), []);
});

test("a missing question, wrong sum and missing marks are reported", () => {
  const p = sample();
  p.sections[0].questions.pop();
  p.sections[1].marks = "4×1=5";
  p.sections[2].marks = "";
  assert.equal(countWarnings(p).length, 3);
});

test("marks can be a plain number", () => assert.equal(sectionMarks({ ...sample().sections[4], marks: "5" }), 5));

test("long options get fewer columns", () => {
  assert.deepEqual([["90°"], ["Always inverted"], ["It moved in a circle around the town."]].map(optionColumns), [4, 2, 1]);
});

test("file names have no forbidden characters", () => assert.ok(!/[\\/:]/.test(fileName({ ...sample(), exam: "PT/2" }))));

test("the Word file is built", async () => assert.ok((await Packer.toBuffer(buildDocx(sample()))).length > 5000));
