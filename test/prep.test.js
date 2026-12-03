// Copyright 2026 Sigma
// SPDX-License-Identifier: Apache-2.0
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const P = require("../prep.js");
const B = require("./fixtures/sample-bank.js");

const day = "2026-11-18";
const formatsOf = (s) => s.steps.map((x) => P.findItem(B, x.item).format);

test("a new student starts with the two pick-one formats only, both taught", () => {
  const s = P.plan(P.newRecord(), B, null, day);
  assert.deepStrictEqual(s.teach.sort(), ["single", "vocab"]);
  for (const f of formatsOf(s)) assert.ok(f === "single" || f === "vocab", f);
});

test("a later session teaches at most one new format, with 8 questions on a story and a nonfiction passage", () => {
  const r = Object.assign(P.newRecord(), { b: "b4", f: ["single", "vocab", "sentence", "multi"], n: 4 });
  const s = P.plan(r, B, null, day);
  assert.strictEqual(s.steps.length, 8);
  assert.deepStrictEqual(s.teach, ["two-part"]);
  assert.ok(!formatsOf(s).includes("order"));
  const types = s.passages.map((id) => P.findPassage(B, id).type).sort();
  assert.deepStrictEqual(types, ["informational", "literary"]);
});

test("the band starts from the reading level, then from grade", () => {
  assert.strictEqual(P.startBand(B, { levels: [{ subject: "reading", scale: "lexile", value: 620 }] }), "b2");
  assert.strictEqual(P.startBand(B, { grade: "5", levels: [] }), "b4");
});

test("a reading placement from a test or the diagnostic comes first; one from the grade does not beat a measured level", () => {
  const lexile = [{ subject: "reading", scale: "lexile", value: 620 }];
  const placed = (source, grade) => [{ subject: "reading", grade, source }];
  // An outside test placed this grade 5 student at grade 3: start where the test says.
  assert.strictEqual(P.startBand(B, { grade: "5", levels: lexile, placements: placed("test", "3") }), P.startBand(B, { grade: "3", levels: [] }));
  assert.strictEqual(P.startBand(B, { grade: "5", levels: [], placements: placed("diagnostic", "7") }), P.startBand(B, { grade: "7", levels: [] }));
  // Placed only by the grade an adult gave: the reading app's measured level wins.
  assert.strictEqual(P.startBand(B, { grade: "5", levels: lexile, placements: placed("grade", "5") }), "b2");
  // A math placement says nothing about reading.
  assert.strictEqual(P.startBand(B, { grade: "5", levels: [], placements: [{ subject: "math", grade: "2", source: "test" }] }), "b4");
});

test("a malformed placement or grade never breaks the start, and falls through to the next source", () => {
  for (const placements of [[null], { length: 3 }, "reading", [{ subject: "reading", source: "test", grade: " " }], [{ subject: "reading", source: "test", grade: [] }], [{ subject: "reading", source: "test", grade: "1e3" }]]) {
    assert.strictEqual(P.startBand(B, { grade: "5", levels: [], placements }), "b4", JSON.stringify(placements));
  }
  for (const grade of [" ", [], "1e3", "-1", "HS", {}]) {
    assert.strictEqual(P.startBand(B, { grade, levels: [] }), P.startBand(B, {}), JSON.stringify(grade));
  }
  // A whole number grade reads as that grade; the first reading placement counts.
  assert.strictEqual(P.startBand(B, { grade: 5, levels: [] }), "b4");
  const two = [{ subject: "reading", source: "test", grade: "3" }, { subject: "reading", source: "test", grade: "7" }];
  assert.strictEqual(P.startBand(B, { grade: "8", levels: [], placements: two }), P.startBand(B, { grade: "3", levels: [] }));
});

test("every format checks right and wrong answers", () => {
  const it = (id) => P.findItem(B, id);
  assert.ok(P.check(it("q-0001-1"), 0).correct);
  const miss = P.check(it("q-0001-1"), 1);
  assert.ok(!miss.correct && /detail/.test(miss.why));
  assert.ok(P.check(it("q-0002-2"), [1, 0]).correct);
  assert.ok(!P.check(it("q-0002-2"), [0, 3]).correct);
  assert.ok(P.check(it("q-0001-2"), 7).correct);
  assert.ok(!P.check(it("q-0001-2"), 6).correct);
  assert.ok(P.check(it("q-0001-3"), [0, 0]).correct);
  assert.ok(!P.check(it("q-0001-3"), [0, 1]).correct);
  assert.ok(P.check(it("q-0002-3"), [0, 1, 2, 3]).correct);
  assert.ok(!P.check(it("q-0002-3"), [1, 0, 2, 3]).correct);
});

test("a missed skill comes back next session, then after a week and three weeks", () => {
  const r = P.newRecord();
  const item = P.findItem(B, "q-0001-1");
  P.recordAnswer(r, item, false, day);
  const id = P.skillId(item);
  assert.deepStrictEqual(r.s[id], ["2026-11-19", 1]);
  P.recordAnswer(r, item, true, "2026-11-19");
  assert.deepStrictEqual(r.s[id], ["2026-11-26", 2]);
  P.recordAnswer(r, item, true, "2026-11-26");
  assert.deepStrictEqual(r.s[id], ["2026-12-17", 3]);
  P.recordAnswer(r, item, true, "2026-12-17");
  assert.strictEqual(r.s[id], undefined);
});

test("mastered needs right first tries on three different days", () => {
  const r = P.newRecord();
  const item = P.findItem(B, "q-0002-1");
  const stage = () => P.mastery(r).groups[2].items[0].stage;
  assert.strictEqual(stage(), "unseen");
  P.recordAnswer(r, item, true, day);
  P.recordAnswer(r, item, true, day);
  assert.strictEqual(stage(), "fluent");
  P.recordAnswer(r, item, true, "2026-11-20");
  P.recordAnswer(r, item, true, "2026-11-25");
  assert.strictEqual(stage(), "mastered");
  P.recordAnswer(r, item, false, "2026-11-26");
  assert.strictEqual(stage(), "learning");
});

test("the band moves toward about 80 to 85 percent first-try", () => {
  // A bank with passages in the bands either side of b4.
  const wide = Object.assign({}, B, {
    passages: B.passages.concat(
      B.passages.map((p) => Object.assign({}, p, { id: p.id + "-up", band: "b5" })),
      B.passages.map((p) => Object.assign({}, p, { id: p.id + "-down", band: "b3" }))
    ),
  });
  const r = Object.assign(P.newRecord(), { b: "b4", f: ["single", "vocab"] });
  const s = P.plan(r, wide, null, day);
  s.results = s.steps.map(() => ({ first: true, final: true }));
  P.finishSession(r, wide, s);
  assert.strictEqual(r.b, "b5");
  const r2 = Object.assign(P.newRecord(), { b: "b4" });
  const s2 = P.plan(r2, wide, null, day);
  s2.results = s2.steps.map(() => ({ first: false, final: true }));
  P.finishSession(r2, wide, s2);
  assert.strictEqual(r2.b, "b3");
});

test("an unreadable record is a new student", () => {
  assert.deepStrictEqual(P.readRecord("not json"), P.newRecord());
  assert.deepStrictEqual(P.readRecord(null), P.newRecord());
});

test("a too-quick answer is under the reading time of the passage", () => {
  const p = P.findPassage(B, "p-0001");
  const first = P.minSeconds(P.findItem(B, "q-0001-1"), p, true);
  const later = P.minSeconds(P.findItem(B, "q-0001-5"), p, false);
  assert.ok(first > 30 && later < 10, first + " " + later);
});

test("every bank question points at real sentences and options", () => {
  for (const p of B.passages) {
    const n = P.sentences(p).length;
    for (const q of p.items) {
      for (const e of q.evidence || []) assert.ok(e < n, q.id);
      for (const k of q.keys || []) assert.ok(q.format !== "sentence" || k < n, q.id);
      const opts = q.options || [];
      opts.forEach((o, i) => { if (i !== q.key && !(q.keys || []).includes(i)) assert.ok(o.why, q.id + " option " + i + " needs a why"); });
    }
  }
});

test("a band with no passages falls back to the nearest one that has them", () => {
  for (const b of ["b1", "b2", "b3", "b5", "b6"]) {
    const s = P.plan(Object.assign(P.newRecord(), { b }), B, null, day);
    assert.ok(s && s.steps.length, b);
    assert.strictEqual(s.band, "b4");
  }
});

test("a perfect session never moves the band to one with no passages", () => {
  const r = Object.assign(P.newRecord(), { b: "b4", f: ["single", "vocab"] });
  const s = P.plan(r, B, null, day);
  s.results = s.steps.map(() => ({ first: true, final: true }));
  P.finishSession(r, B, s);
  assert.strictEqual(r.b, "b4");
  assert.strictEqual(r.d, day);
});

test("a saved session that names a question the bank no longer has is not valid", () => {
  const s = P.plan(P.newRecord(), B, null, day);
  assert.ok(P.sessionValid(B, s));
  s.steps[0].item = "q-gone";
  assert.ok(!P.sessionValid(B, s));
  assert.ok(!P.sessionValid(B, null));
});

test("a session falls into parts: each passage, then the word questions", () => {
  const s = P.plan(P.newRecord(), B, null, day);
  const parts = P.parts(s);
  assert.strictEqual(parts.length, 3);
  parts.forEach((p, i) => {
    assert.strictEqual(p.n, i + 1);
    assert.strictEqual(p.from, i ? parts[i - 1].to + 1 : 0);
  });
  assert.strictEqual(parts[2].to, s.steps.length - 1);
  assert.strictEqual(parts[parts.length - 1].passage, null);
  assert.ok(parts[0].passage && parts[1].passage && parts[0].passage !== parts[1].passage);
});

test("only the Test Learner may pick a level", () => {
  assert.strictEqual(P.canPickLevel({ id: "bb41aac7-6d24-4dcf-aae0-30203739a8fe" }), true);
  assert.strictEqual(P.canPickLevel({ id: "someone-else" }), false);
  assert.strictEqual(P.canPickLevel(null), false);
  assert.strictEqual(P.canPickLevel({}), false);
});

// The sample bank's passages copied to an easier and a harder band, so there are three levels.
const B3 = Object.assign({}, B, {
  passages: B.passages.concat(
    B.passages.map((p) => Object.assign({}, p, { id: p.id + "-e", band: "b3" })),
    B.passages.map((p) => Object.assign({}, p, { id: p.id + "-h", band: "b5" }))
  ),
});

test("the levels on offer are the bands with passages, easiest first", () => {
  assert.deepStrictEqual(P.levels(B3), [
    { band: "b3", label: "Easier" },
    { band: "b4", label: "Middle" },
    { band: "b5", label: "Harder" },
  ]);
});

test("picking a level drops today's unfinished session and plans a fresh one at that level", () => {
  const r = Object.assign(P.newRecord(), { b: "b4", d: day, t: { day, steps: [] } });
  const s = P.pickLevel(r, B3, null, day, "b3");
  assert.strictEqual(s.band, "b3");
  assert.strictEqual(r.b, "b3");
  assert.strictEqual(r.t, null);
  assert.strictEqual(s.at, 0);
});

// ---------- the proof step after a miss (issue 15) ----------

test("a sentence's paragraph counts paragraphs from 0", () => {
  const p = P.findPassage(B, "p-0001");
  assert.strictEqual(P.paragraphOf(p, 0), 0);
  assert.strictEqual(P.paragraphOf(p, 2), 1);
  assert.strictEqual(P.paragraphOf(p, 16), 4);
  assert.strictEqual(P.paragraphOf(p, 99), -1);
});

test("the hint marks the paragraph holding most of the proof, the earlier one on a tie", () => {
  const p = P.findPassage(B, "p-0001");
  // Proof sentences 7 and 8 are in paragraph 2, sentence 16 in paragraph 4.
  assert.strictEqual(P.proofParagraph(P.findItem(B, "q-0001-1"), p), 2);
  assert.strictEqual(P.proofParagraph({ evidence: [16, 2] }, p), 1);
});

test("a wrong proof tap counts, and the second one marks the paragraph", () => {
  const item = P.findItem(B, "q-0001-1");
  const p = P.findPassage(B, "p-0001");
  let t = P.proofTap(item, p, 0, 0);
  assert.deepStrictEqual([t.right, t.wrong, t.hint], [false, 1, null]);
  assert.match(t.say, /Not that one/);
  t = P.proofTap(item, p, t.wrong, 1);
  assert.deepStrictEqual([t.right, t.wrong, t.hint], [false, 2, 2]);
  assert.match(t.say, /marked paragraph/);
  // Taps after the hint, inside or outside the marked paragraph, still count.
  t = P.proofTap(item, p, t.wrong, 3);
  assert.deepStrictEqual([t.right, t.wrong, t.hint], [false, 3, 2]);
  t = P.proofTap(item, p, t.wrong, 6);
  assert.deepStrictEqual([t.right, t.wrong, t.hint], [false, 4, 2]);
  // A proving sentence ends the step, whichever paragraph it is in, and keeps the count.
  t = P.proofTap(item, p, t.wrong, 16);
  assert.deepStrictEqual([t.right, t.wrong], [true, 4]);
  assert.match(t.say, /answer again/);
});

test("tapping every sentence from the top is no longer a quiet way through", () => {
  const item = P.findItem(B, "q-0001-1");
  const p = P.findPassage(B, "p-0001");
  let wrong = 0;
  let t;
  for (let i = 0; ; i++) {
    t = P.proofTap(item, p, wrong, i);
    wrong = t.wrong;
    if (t.right) break;
  }
  // The sweep reached the proof, but every wrong tap is on the record, and
  // from the second one on the marked paragraph showed where to look.
  assert.strictEqual(wrong, 7);
  assert.strictEqual(P.proofHint(item, p, wrong), 2);
  assert.strictEqual(P.proofHint(item, p, 1), null);
});
