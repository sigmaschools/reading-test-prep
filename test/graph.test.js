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
for (const p of BANK.passages) for (const it of p.items) all.push({ it, band: p.band, genre: p.genre });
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
    if (it.skill === "point-of-view" && !/who tells this story|how this story is told/.test(it.prompt || "")) assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
    if (it.skill === "author-purpose" && it.format === "sentence") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
    // A word with several meanings is worked out from the sentences around it: the context skill.
    if (it.skill === "multiple-meaning") assert.strictEqual(P.graphSkill(BANK, it), "reading.vocabulary.context-clues-in-grade-5-texts", it.id);
    if (it.skill === "word-parts") assert.strictEqual(P.graphSkill(BANK, it), null, `${it.id}: ${it.prompt}`);
    if (/in order/.test(it.prompt || "") && it.area === "literary-key-ideas") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
  }
  assert.ok(named / b4.length > 0.6, `${named} of ${b4.length}`);
});

test("other bands name no graph skill until the graph has their grade", () => {
  for (const { it, band } of all) if (band !== "b4") assert.strictEqual(P.graphSkill(BANK, it), null, it.id);
});

test("a poem's lesson is the poem theme skill; a story's is the theme from how characters respond", () => {
  const theme = (genre) => all.find((x) => x.band === "b4" && x.genre === genre && x.it.skill === "theme").it;
  assert.strictEqual(P.graphSkill(BANK, theme("poem")), "reading.literary-key-ideas.theme-of-a-poem");
  assert.strictEqual(P.graphSkill(BANK, theme("story")), "reading.literary-key-ideas.theme-from-how-characters-respond");
  const told = all.find((x) => x.band === "b4" && /who tells this story/.test(x.it.prompt || "")).it;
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
  assert.strictEqual(skills.length, new Set(all.map(({ it }) => P.graphSkill(BANK, it)).filter(Boolean)).size, "only skills a question names");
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

test("a student in another band sees no grade 5 group until a question names one", () => {
  const r = P.newRecord();
  r.b = "b3";
  assert.ok(P.mastery(r, BANK).groups.every((g) => g.items.every((i) => !i.skill)));
  r.b = "b4";
  assert.ok(P.mastery(r, BANK).groups.some((g) => g.items.some((i) => i.skill)));
});
