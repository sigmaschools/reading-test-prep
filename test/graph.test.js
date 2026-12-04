// Copyright 2026 Sigma
// SPDX-License-Identifier: Apache-2.0
"use strict";
// Which skill of Compass's reading skill graph a question practises, and the
// chart group that reports those skills (contract 1.40: a chart item may name
// a graph skill, and its stage is that skill's evidence).
const test = require("node:test");
const assert = require("node:assert");
const P = require("../prep.js");
const BANK = require("../bank/bank.js");

const all = [];
for (const p of BANK.passages) for (const it of p.items) all.push({ it, band: p.band, genre: p.genre, level: p.level });
for (const v of BANK.vocab) all.push({ it: v, band: v.band, genre: "vocab" });

test("each band-4 question names a grade 5 graph skill of its own area, or none", () => {
  const b4 = all.filter((x) => x.band === "b4");
  let named = 0;
  for (const { it } of b4) {
    const id = P.graphSkill(BANK, it);
    if (id === null) continue;
    named++;
    assert.ok(id.startsWith("reading." + it.area + "."), `${it.id} ${it.area} -> ${id}`);
    assert.ok(P.GRAPH_SKILLS.some((g) => g.id === id), `${it.id}: ${id} is not in the list`);
  }
  // Left out, not forced: one character's traits and plot (grade 3 and 4
  // standards), what an article is mostly about (not a summary), everyday
  // prefixes and suffixes (the grade 5 skill is Greek and Latin roots), a
  // tapped setting detail, how a character sees something (not how the
  // narrator's view colors events), a tapped sentence that only finds an
  // image the author uses.
  const left = b4.filter(({ it }) => P.graphSkill(BANK, it) === null).map(({ it }) => it.skill);
  assert.deepStrictEqual([...new Set(left)].sort(), ["author-purpose", "character", "main-idea", "plot", "point-of-view", "setting", "word-parts"]);
  for (const { it } of b4) {
    if (it.skill === "main-idea") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
    if (it.skill === "point-of-view" && !/who tells this story|how this story is told/i.test(it.prompt || "")) assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
    if (it.skill === "author-purpose" && it.format === "sentence") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
    // A word with several meanings is worked out from the sentences around it: the context skill.
    if (it.skill === "multiple-meaning") assert.strictEqual(P.graphSkill(BANK, it), "reading.vocabulary.context-clues-in-grade-5-texts", it.id);
    if (it.skill === "word-parts") assert.strictEqual(P.graphSkill(BANK, it), null, `${it.id}: ${it.prompt}`);
    if (/in order/.test(it.prompt || "") && it.area === "literary-key-ideas") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
  }
  assert.ok(named / b4.length > 0.6, `${named} of ${b4.length}`);
});

test("bands 3 and 5 name skills of grades 4 and 6, each of its own area, or none", () => {
  const grade = { b3: "4", b4: "5", b5: "6" };
  for (const band of ["b3", "b5"]) {
    const qs = all.filter((x) => x.band === band);
    let named = 0;
    for (const { it } of qs) {
      const id = P.graphSkill(BANK, it);
      if (id === null) continue;
      named++;
      assert.ok(id.startsWith("reading." + it.area + "."), `${it.id} ${it.area} -> ${id}`);
      const sk = P.GRAPH_SKILLS.find((g) => g.id === id);
      assert.ok(sk, `${it.id}: ${id} is not in the list`);
      assert.strictEqual(sk.grade, grade[band], `${it.id}: ${id}`);
      // Everyday prefixes name no skill in any band; of the questions that
      // put things in order, only a process's steps do.
      assert.notStrictEqual(it.skill, "word-parts", it.id);
      if (it.format === "order") assert.strictEqual(id, "reading.informational-key-ideas.explain-how-a-process-works", it.id);
    }
    assert.ok(named / qs.length > 0.4, `${band}: ${named} of ${qs.length}`);
  }
  // On grade 4 text (740L and up): a question on an easier passage names none.
  const b3 = (pred) => all.find((x) => x.band === "b3" && x.level >= 740 && pred(x)).it;
  assert.strictEqual(P.graphSkill(BANK, b3((x) => /who tells this story/i.test(x.it.prompt || ""))), "reading.literary-craft.first-and-third-person-narrators");
  assert.strictEqual(P.graphSkill(BANK, b3((x) => x.it.skill === "main-idea")), "reading.informational-key-ideas.main-idea-and-key-details");
  // A tapped setting sentence, and a character question on what someone did
  // or said, find a stated detail.
  for (const { it } of all.filter((x) => x.band === "b3" && x.it.skill === "setting" && x.it.format === "sentence")) assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
  for (const { it, band, level } of all.filter((x) => x.band !== "b4" && x.it.skill === "character")) {
    const inner = /\bwhy\b|\bfeels?\b/i.test(it.prompt || "");
    const want = band === "b3" && level < 740 ? null
      : band === "b3"
      ? inner ? "reading.literary-key-ideas.describe-a-character-in-depth" : "reading.literary-key-ideas.refer-to-details-in-a-story"
      : inner ? "reading.literary-key-ideas.characters-respond-and-change" : null;
    assert.strictEqual(P.graphSkill(BANK, it), want, `${it.id}: ${it.prompt}`);
  }
  const b5 = (pred) => all.find((x) => x.band === "b5" && pred(x)).it;
  assert.strictEqual(P.graphSkill(BANK, b5((x) => /how is the passage organized/i.test(x.it.prompt || ""))), null, "grade 6's structure skill is one part's place");
  assert.strictEqual(P.graphSkill(BANK, b5((x) => /how is the last paragraph organized/i.test(x.it.prompt || ""))), "reading.informational-craft.how-a-section-fits-the-structure");
  assert.strictEqual(P.graphSkill(BANK, b5((x) => /who is telling this story/i.test(x.it.prompt || ""))), null, "naming the narrator is below grade 6");
  assert.strictEqual(P.graphSkill(BANK, b5((x) => x.it.skill === "key-details")), null, "grade 6 has no stated-detail skill");
});

test("the graph list only grows: grade 5 skills keep their places", () => {
  assert.strictEqual(P.GRAPH_SKILLS[0].id, "reading.informational-key-ideas.find-the-detail-that-answers");
  assert.strictEqual(P.GRAPH_SKILLS[12].id, "reading.vocabulary.context-clues-in-grade-5-texts");
  assert.ok(P.GRAPH_SKILLS.slice(0, 13).every((g) => g.grade === "5"));
  assert.strictEqual(new Set(P.GRAPH_SKILLS.map((g) => g.id)).size, P.GRAPH_SKILLS.length);
});

test("a poem's lesson is the poem theme skill; a story's is the theme from how characters respond", () => {
  const theme = (genre) => all.find((x) => x.band === "b4" && x.genre === genre && x.it.skill === "theme").it;
  assert.strictEqual(P.graphSkill(BANK, theme("poem")), "reading.literary-key-ideas.theme-of-a-poem");
  assert.strictEqual(P.graphSkill(BANK, theme("story")), "reading.literary-key-ideas.theme-from-how-characters-respond");
  const told = all.find((x) => x.band === "b4" && /who tells this story/i.test(x.it.prompt || "")).it;
  assert.strictEqual(P.graphSkill(BANK, told), "reading.literary-craft.first-or-third-person");
});

test("the graph group: mastered after right first tries on three days, a miss starts it again", () => {
  const r = P.newRecord();
  r.b = "b4";
  const it = all.find((x) => x.band === "b4" && x.it.skill === "key-details").it;
  const id = P.graphSkill(BANK, it);
  const item = () => {
    const g = P.mastery(r, BANK).groups.find((g) => g.items.some((i) => i.skill));
    return g.items.find((i) => i.skill === id);
  };
  assert.strictEqual(item().stage, "unseen");
  P.recordAnswer(r, it, true, "2026-12-01", BANK);
  P.recordAnswer(r, it, true, "2026-12-01", BANK);
  assert.strictEqual(item().stage, "fluent", "one day is never mastered");
  P.recordAnswer(r, it, true, "2026-12-02", BANK);
  P.recordAnswer(r, it, false, "2026-12-03", BANK);
  assert.strictEqual(item().stage, "learning");
  for (const d of ["2026-12-04", "2026-12-05", "2026-12-06"]) P.recordAnswer(r, it, true, d, BANK);
  assert.strictEqual(item().stage, "mastered");
  // The record keeps the skill by its place in the list, to stay short.
  assert.deepStrictEqual(Object.keys(r.g), [String(P.GRAPH_SKILLS.findIndex((g) => g.id === id))]);
});

test("the chart stays inside the report's limits and names each graph skill once", () => {
  const rep = P.mastery({ ...P.newRecord(), b: "b4" }, BANK);
  assert.ok(rep.groups.length <= 12);
  const skills = rep.groups.flatMap((g) => g.items.filter((i) => i.skill).map((i) => i.skill));
  assert.strictEqual(new Set(skills).size, skills.length);
  const b4 = all.filter((x) => x.band === "b4");
  assert.strictEqual(skills.length, new Set(b4.map(({ it }) => P.graphSkill(BANK, it)).filter(Boolean)).size, "only skills a question names");
  // Every grade's group at once still fits, and every listed skill is named by some question.
  const every = P.mastery({ ...P.newRecord(), b: "b4", g: Object.fromEntries(P.GRAPH_SKILLS.map((_, i) => [i, [1, "2026-12-01"]])) }, BANK);
  assert.ok(every.groups.length <= 12);
  const named = new Set(all.map(({ it }) => P.graphSkill(BANK, it)).filter(Boolean));
  // Only on band 3 passages below grade 4 text so far, so no question names it
  // until the bank has one at 740L or above (its chart item stays unseen).
  const waiting = ["reading.informational-craft.reasons-and-evidence-for-a-point"];
  for (const g of P.GRAPH_SKILLS) assert.ok(named.has(g.id) !== waiting.includes(g.id), `${g.id}: named by a question, or waiting, not both`);
  for (const g of rep.groups) {
    assert.ok(g.name.length <= 60);
    for (const i of g.items) assert.ok(i.label.length > 0 && i.label.length <= 60, i.label);
  }
  // Without the bank the chart is the areas alone, as before.
  assert.ok(P.mastery(P.newRecord()).groups.every((g) => g.items.every((i) => !i.skill)));
});

test("an old record without graph skills, or a broken one, never stops a session", () => {
  const it = all.find((x) => x.band === "b4" && x.it.skill === "key-details").it;
  const old = { v: 1, b: "b4", f: [], s: {}, p: [], n: 3, m: [], t: null, h: {}, d: null };
  for (const g of [undefined, null, "x", [1, 2], 7, { 0: ["a", null] }]) {
    const text = JSON.stringify(g === undefined ? old : { ...old, g });
    const r = P.readRecord(text);
    P.recordAnswer(r, it, true, "2026-12-01", BANK);
    P.recordAnswer(r, it, true, "2026-12-02", BANK);
    const items = P.mastery(r, BANK).groups.at(-1).items;
    assert.strictEqual(items.find((i) => i.skill === P.graphSkill(BANK, it)).stage, "fluent", JSON.stringify(g));
  }
});

test("a student sees their band's grade group, and another grade's once a question names one", () => {
  const names = (r) => P.mastery(r, BANK).groups.filter((g) => g.items.some((i) => i.skill)).map((g) => g.name);
  const r = P.newRecord();
  r.b = "b1";
  assert.deepStrictEqual(names(r), []);
  r.b = "b3";
  assert.deepStrictEqual(names(r), ["Grade 4 skills"]);
  r.b = "b4";
  assert.deepStrictEqual(names(r), ["Grade 5 skills"]);
  const b5 = all.find((x) => x.band === "b5" && x.it.skill === "theme").it;
  P.recordAnswer(r, b5, true, "2026-12-01", BANK);
  assert.deepStrictEqual(names(r), ["Grade 5 skills", "Grade 6 skills"]);
  const items = P.mastery(r, BANK).groups.find((g) => g.name === "Grade 6 skills").items;
  assert.strictEqual(items.find((i) => i.skill === "reading.literary-key-ideas.theme-conveyed-through-details").stage, "fluent");
  assert.ok(items.every((i) => P.GRAPH_SKILLS.find((g) => g.id === i.skill).grade === "6"));
});

test("a question names a graph skill only when its passage is at least that grade's text", () => {
  // Common Core text measures, lowest Lexile of grades 4 to 6 (prep.js, TEXT_FLOOR).
  const floor = { 4: 740, 5: 830, 6: 925 };
  let below = 0;
  for (const p of BANK.passages) {
    for (const it of p.items) {
      const id = P.graphSkill(BANK, it);
      const band = { b3: "4", b4: "5", b5: "6" }[p.band];
      if (p.level < floor[band]) {
        below++;
        assert.strictEqual(id, null, `${p.id} (${p.level}L) is below grade ${band} text: ${it.id}`);
      }
      if (id) assert.ok(p.level >= floor[P.GRAPH_SKILLS.find((g) => g.id === id).grade], `${it.id}: ${id}`);
    }
  }
  assert.ok(below > 0, "the bank has passages below their band's grade, so the check is not empty");
});
