// Copyright 2026 Sigma
// SPDX-License-Identifier: Apache-2.0

// prep.js: the learning logic of Reading Test Prep, with no page and no clock.
// The page (app.js) calls it; the tests (test/) call it directly.
//
// A session is 8 questions that count: two passages (one story or poem, one
// nonfiction) with 3 questions each, and 2 vocabulary questions. Only the
// first try counts toward the student's record; a miss gets a correction and
// a second chance, which counts toward finishing the session well.

(function (global) {
  "use strict";

  /** The six question formats, in the order a new student meets them: the first two together, then one new format per session at most. */
  var FORMATS = ["single", "vocab", "sentence", "multi", "two-part", "order"];

  /** Names a person reads for each format. */
  var FORMAT_NAMES = {
    single: "Pick one answer",
    vocab: "What a word means",
    sentence: "Find the sentence",
    multi: "Pick two answers",
    "two-part": "Two-part question",
    order: "Put in order",
  };

  /**
   * The areas a reading test reports, and the skills under each. Skill ids are
   * shared with the reading app so both report in the same terms
   * (`reading.<area>.<skill>`). Areas are worded the way score reports group them.
   */
  var AREAS = [
    { id: "literary-key-ideas", name: "Stories and poems: key ideas", skills: ["theme", "character", "plot", "setting"] },
    { id: "literary-craft", name: "Stories and poems: craft and structure", skills: ["point-of-view", "structure", "figurative-language"] },
    { id: "informational-key-ideas", name: "Nonfiction: key ideas", skills: ["main-idea", "key-details", "sequence", "cause-effect"] },
    { id: "informational-craft", name: "Nonfiction: craft and structure", skills: ["author-purpose", "text-structure", "evidence"] },
    { id: "vocabulary", name: "Vocabulary", skills: ["context-clues", "word-parts", "multiple-meaning"] },
  ];

  /**
   * The skills of Compass's reading skill graph these questions practise, in a
   * fixed order: the record keeps each by its place here, so only ever add to
   * the end, and keep a skill no rule names any more, so the places hold.
   * Labels are the graph's own names, shortened to the chart's 60 characters.
   * Each band names skills of the grade whose typical reading level it holds
   * (`gradeLexile`): band 3 grade 4, band 4 grade 5, band 5 grade 6.
   */
  var GRAPH_SKILLS = [
    { id: "reading.informational-key-ideas.find-the-detail-that-answers", grade: "5", label: "Find the detail in a nonfiction text that answers a question" },
    { id: "reading.informational-key-ideas.cause-and-effect-chains", grade: "5", label: "Explain a chain of causes and effects" },
    { id: "reading.informational-key-ideas.steps-and-order-in-a-process", grade: "5", label: "Follow the steps and order in a process" },
    { id: "reading.informational-craft.which-evidence-supports-which-point", grade: "5", label: "Match an author's reasons and evidence to each point" },
    { id: "reading.informational-craft.author-purpose-and-message", grade: "5", label: "Explain an author's purpose and message" },
    { id: "reading.informational-craft.name-the-text-structure", grade: "5", label: "Name how a nonfiction text is organized" },
    { id: "reading.literary-key-ideas.theme-from-how-characters-respond", grade: "5", label: "Find a theme from how characters face a challenge" },
    { id: "reading.literary-key-ideas.theme-of-a-poem", grade: "5", label: "Find the theme of a poem" },
    { id: "reading.literary-key-ideas.setting-shapes-the-plot", grade: "5", label: "Explain how the setting shapes the plot" },
    { id: "reading.literary-craft.first-or-third-person", grade: "5", label: "Tell first-person from third-person narration" },
    { id: "reading.literary-craft.how-chapters-and-stanzas-fit", grade: "5", label: "Explain how chapters, scenes or stanzas fit together" },
    { id: "reading.literary-craft.simile-and-metaphor-in-context", grade: "5", label: "Interpret similes and metaphors in context" },
    { id: "reading.vocabulary.context-clues-in-grade-5-texts", grade: "5", label: "Use context to find a word's meaning" },
    { id: "reading.informational-key-ideas.refer-to-details-in-nonfiction", grade: "4", label: "Point to the details in nonfiction that answer a question" },
    { id: "reading.informational-key-ideas.main-idea-and-key-details", grade: "4", label: "Find the main idea and the details that support it" },
    { id: "reading.informational-key-ideas.explain-what-happened-and-why", grade: "4", label: "Explain what happened and why in a history or science text" },
    { id: "reading.informational-key-ideas.explain-how-a-process-works", grade: "4", label: "Explain the steps of a process in order" },
    { id: "reading.informational-craft.reasons-and-evidence-for-a-point", grade: "4", label: "Explain how reasons and evidence support an author's point" },
    { id: "reading.informational-craft.purpose-and-message", grade: "4", label: "Explain why an author wrote a text and its message" },
    { id: "reading.informational-craft.describe-the-overall-structure", grade: "4", label: "Describe how a nonfiction text is organized" },
    { id: "reading.literary-key-ideas.theme-from-story-details", grade: "4", label: "Find a story's theme from its details" },
    { id: "reading.literary-key-ideas.describe-a-character-in-depth", grade: "4", label: "Describe a character by thoughts, words and actions" },
    { id: "reading.literary-key-ideas.refer-to-details-in-a-story", grade: "4", label: "Point to the details in a story that answer a question" },
    { id: "reading.literary-key-ideas.describe-a-setting-in-depth", grade: "4", label: "Describe a story's setting using details" },
    { id: "reading.literary-craft.first-and-third-person-narrators", grade: "4", label: "Tell first-person and third-person narration apart" },
    { id: "reading.literary-craft.simile-metaphor-and-personification", grade: "4", label: "Explain similes, metaphors and personification" },
    { id: "reading.vocabulary.context-clues-definitions-and-examples", grade: "4", label: "Use definitions, examples and restatements as word clues" },
    { id: "reading.informational-key-ideas.central-idea-and-its-support", grade: "6", label: "Find a central idea and how details convey it" },
    { id: "reading.informational-craft.author-point-of-view-and-purpose", grade: "6", label: "Find an author's point of view or purpose and how it shows" },
    { id: "reading.informational-craft.how-a-section-fits-the-structure", grade: "6", label: "Analyze how a part of a nonfiction text fits its structure" },
    { id: "reading.literary-key-ideas.theme-conveyed-through-details", grade: "6", label: "Explain how particular details convey a theme" },
    { id: "reading.literary-key-ideas.characters-respond-and-change", grade: "6", label: "Explain how characters' responses move the plot" },
    { id: "reading.literary-craft.how-a-part-fits-the-whole", grade: "6", label: "Analyze how a sentence, scene or stanza fits the whole" },
    { id: "reading.literary-craft.figurative-and-connotative-language", grade: "6", label: "Interpret figurative and connotative language" },
    { id: "reading.vocabulary.context-clues-grade-6", grade: "6", label: "Use context, analogy and examples to find a word's meaning" },
  ];

  /**
   * Band 4's questions by area and skill, then by the passage's genre or the
   * question's format where that decides it. A key with no entry names no
   * graph skill: questions on one character's traits, and plot questions
   * that ask why, practise grade 3 and 4 standards the graph does not hold yet;
   * word parts here are everyday prefixes and suffixes, not the Greek and
   * Latin roots of the grade 5 skill; putting a story's events in order is
   * not summarizing it, and nor is saying what an article is mostly about;
   * point-of-view questions here ask how a character sees something, not
   * how the narrator's view colors events (only "who tells this story" names
   * a skill); a tapped sentence that only finds a setting detail or an
   * image the author uses does not practise its family's grade 5 skill. A
   * word with several meanings is worked out from the sentences around it,
   * which is the context skill (no question compares synonyms or antonyms).
   */
  var GRAPH_RULES = {
    b4: {
      "informational-key-ideas.key-details": "reading.informational-key-ideas.find-the-detail-that-answers",
      "informational-key-ideas.cause-effect": "reading.informational-key-ideas.cause-and-effect-chains",
      "informational-key-ideas.sequence": "reading.informational-key-ideas.steps-and-order-in-a-process",
      "informational-craft.evidence": "reading.informational-craft.which-evidence-supports-which-point",
      "informational-craft.author-purpose": "reading.informational-craft.author-purpose-and-message",
      "informational-craft.author-purpose/sentence": null,
      "informational-craft.text-structure": "reading.informational-craft.name-the-text-structure",
      "literary-key-ideas.theme": "reading.literary-key-ideas.theme-from-how-characters-respond",
      "literary-key-ideas.theme/poem": "reading.literary-key-ideas.theme-of-a-poem",
      "literary-key-ideas.setting": "reading.literary-key-ideas.setting-shapes-the-plot",
      "literary-key-ideas.setting/sentence": null,
      "literary-craft.point-of-view/narrator": "reading.literary-craft.first-or-third-person",
      "literary-craft.structure": "reading.literary-craft.how-chapters-and-stanzas-fit",
      "literary-craft.figurative-language": "reading.literary-craft.simile-and-metaphor-in-context",
      "vocabulary.context-clues": "reading.vocabulary.context-clues-in-grade-5-texts",
      "vocabulary.multiple-meaning": "reading.vocabulary.context-clues-in-grade-5-texts",
    },
    // Band 3, grade 4. As in band 4: everyday prefixes and suffixes are grade
    // 3 (the grade 4 skill is Greek and Latin roots and affixes); putting
    // a life's events in order is not summarizing them nor explaining why
    // they happened (a process's steps in order are its skill); only "who tells this story" is a
    // narration question. A "which detail" evidence question finds a detail,
    // a key ideas skill, not its craft family's grade 4 skill (reasons and
    // evidence for a point), and the structure questions ask about a plot's
    // turn, a key ideas skill, or a stanza's events: those name none. A
    // character question names describing a character in depth only when it
    // asks why they act or how they feel; one that asks what they did or
    // said finds a stated detail. A tapped sentence that only finds a
    // setting detail, or the reason an author gives, names none.
    b3: {
      "informational-key-ideas.key-details": "reading.informational-key-ideas.refer-to-details-in-nonfiction",
      "informational-key-ideas.main-idea": "reading.informational-key-ideas.main-idea-and-key-details",
      "informational-key-ideas.cause-effect": "reading.informational-key-ideas.explain-what-happened-and-why",
      "informational-key-ideas.sequence": "reading.informational-key-ideas.explain-how-a-process-works",
      "informational-key-ideas.sequence/biography": null,
      "informational-craft.author-purpose": "reading.informational-craft.purpose-and-message",
      "informational-craft.author-purpose/multi": "reading.informational-craft.reasons-and-evidence-for-a-point",
      "informational-craft.author-purpose/sentence": null,
      "informational-craft.text-structure": "reading.informational-craft.describe-the-overall-structure",
      "literary-key-ideas.theme": "reading.literary-key-ideas.theme-from-story-details",
      "literary-key-ideas.character": "reading.literary-key-ideas.refer-to-details-in-a-story",
      "literary-key-ideas.character/inner": "reading.literary-key-ideas.describe-a-character-in-depth",
      "literary-key-ideas.plot": "reading.literary-key-ideas.refer-to-details-in-a-story",
      "literary-key-ideas.plot/order": null,
      "literary-key-ideas.setting": "reading.literary-key-ideas.describe-a-setting-in-depth",
      "literary-key-ideas.setting/sentence": null,
      "literary-craft.point-of-view/narrator": "reading.literary-craft.first-and-third-person-narrators",
      "literary-craft.figurative-language": "reading.literary-craft.simile-metaphor-and-personification",
      "vocabulary.context-clues": "reading.vocabulary.context-clues-definitions-and-examples",
      "vocabulary.multiple-meaning": "reading.vocabulary.context-clues-definitions-and-examples",
    },
    // Band 5, grade 6. Grade 6 has no skill for finding a stated detail, a
    // cause or a step: those questions, events in order, the setting, and
    // character questions that ask what someone did or said name none; one
    // that asks why they act or how they feel is how their responses move
    // the plot. Grade 6's structure skill is how one part fits, so a
    // question on how the whole passage is organized names none. Telling who narrates
    // is grades 4 and 5; grade 6 asks how the narrator's view is developed.
    // Greek and Latin roots, not prefixes like il- and re-, are grade 6's
    // word parts. A "which detail shows" evidence question is grade 6's
    // citing evidence, a key ideas skill, so it names none in craft.
    b5: {
      "informational-key-ideas.main-idea": "reading.informational-key-ideas.central-idea-and-its-support",
      "informational-craft.author-purpose": "reading.informational-craft.author-point-of-view-and-purpose",
      "informational-craft.author-purpose/sentence": null,
      "informational-craft.text-structure": "reading.informational-craft.how-a-section-fits-the-structure",
      "informational-craft.text-structure/whole": null,
      "literary-key-ideas.theme": "reading.literary-key-ideas.theme-conveyed-through-details",
      "literary-key-ideas.character/inner": "reading.literary-key-ideas.characters-respond-and-change",
      "literary-craft.structure": "reading.literary-craft.how-a-part-fits-the-whole",
      "literary-craft.figurative-language": "reading.literary-craft.figurative-and-connotative-language",
      "vocabulary.context-clues": "reading.vocabulary.context-clues-grade-6",
      "vocabulary.multiple-meaning": "reading.vocabulary.context-clues-grade-6",
    },
  };

  /** The band whose questions name a grade's graph skills. */
  var GRADE_BANDS = { 4: "b3", 5: "b4", 6: "b5" };

  /**
   * The lowest Lexile measure of each grade's text: the Common Core text
   * measures ("Lexile Measures and Grade Levels", MetaMetrics, Table 1, row
   * "2012 CCSS Text Measures", citing CCSS for ELA Appendix A; read 4 Dec
   * 2026). A question on a passage below its skill's grade practises the
   * skill on easier text than the standard asks, so it names none. Harder
   * text still counts.
   */
  var TEXT_FLOOR = { 4: 740, 5: 830, 6: 925 };

  /** The passage a question belongs to, or null for a word question. */
  function passageOf(bank, item) {
    for (var i = 0; i < bank.passages.length; i++) {
      if (bank.passages[i].items.indexOf(item) >= 0) return bank.passages[i];
    }
    return null;
  }

  /** The graph skill a question practises, or null. */
  function graphSkill(bank, item) {
    if (!bank || !item) return null;
    var passage = passageOf(bank, item);
    var rules = GRAPH_RULES[passage ? passage.band : item.band];
    if (!rules) return null;
    var key = item.area + "." + item.skill;
    var prompt = item.prompt || "";
    var narrator = /who tells this story|how this story is told/i.test(prompt);
    // Why a character acts or how they feel, not what they did or said.
    var inner = /\bwhy\b|\bfeels?\b/i.test(prompt);
    // How a whole text is organized, not how one part of it fits.
    var whole = /how is (the|this) passage organized|organize the passage/i.test(prompt);
    var tries = [
      narrator ? key + "/narrator" : null,
      inner ? key + "/inner" : null,
      whole ? key + "/whole" : null,
      passage ? key + "/" + passage.genre : null,
      key + "/" + item.format,
      key,
    ];
    // A rule of null says the questions of that kind name no graph skill.
    var id = null;
    for (var i = 0; i < tries.length; i++) {
      if (tries[i] && tries[i] in rules) { id = rules[tries[i]]; break; }
    }
    if (id && passage && typeof passage.level === "number") {
      for (var j = 0; j < GRAPH_SKILLS.length; j++) {
        if (GRAPH_SKILLS[j].id === id && passage.level < TEXT_FLOOR[GRAPH_SKILLS[j].grade]) return null;
      }
    }
    return id;
  }

  /** Days until a missed skill comes back, after each miss: next session, then a week, then three weeks. */
  var RETURN_DAYS = [1, 7, 21];

  /** Reading speed used to tell a too-quick answer: faster than this is not reading. */
  var SKIM_WORDS_PER_MINUTE = 400;

  function words(text) {
    return String(text).split(/\s+/).filter(Boolean).length;
  }

  function addDays(day, n) {
    var p = day.split("-");
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.toISOString().slice(0, 10);
  }

  /** The full skill id the record and the reports use. */
  function skillId(item) {
    return "reading." + item.area + "." + item.skill;
  }

  /** A new student's record. */
  function newRecord() {
    // v: record version; b: level band; f: formats taught; s: skills due back
    // (skill id -> [due day, misses]); p: passages seen; n: sessions finished;
    // m: formats missed last session; t: today's unfinished session.
    // h: skill id -> [days with a right first try since the last miss, last such day].
    // d: the last day a session was finished.
    // g: as h, for graph skills, keyed by their place in GRAPH_SKILLS.
    return { v: 1, b: null, f: [], s: {}, p: [], n: 0, m: [], t: null, h: {}, d: null, g: {} };
  }

  /** The record from `compass_state`, or a new one when it is missing or unreadable. */
  function readRecord(text) {
    if (!text) return newRecord();
    try {
      var r = JSON.parse(text);
      if (!r || r.v !== 1) return newRecord();
      var base = newRecord();
      for (var k in base) if (!(k in r)) r[k] = base[k];
      if (!r.g || typeof r.g !== "object" || Array.isArray(r.g)) r.g = {};
      return r;
    } catch (e) {
      return newRecord();
    }
  }

  /** A typical reading level for a grade ("K" to "12"), or null. */
  function gradeLexile(grade) {
    if (typeof grade === "number" && grade % 1 === 0) grade = String(grade);
    if (typeof grade !== "string") return null;
    var t = grade.trim();
    if (t === "K") return 300;
    return /^[0-9]{1,2}$/.test(t) ? 300 + 120 * Number(t) : null;
  }

  /**
   * The band a student starts in: from where Compass placed them in reading
   * by an outside test or its diagnostic (profile.placements), else from the
   * reading level the reading app reported, else from their grade, else the
   * middle band. A placement that only repeats the grade an adult gave does
   * not beat a measured reading level.
   */
  function startBand(bank, profile) {
    var bands = bank.bands;
    var lexile = null;
    // Compass sends one placement a subject; the first reading one counts.
    var placements = profile && Array.isArray(profile.placements) ? profile.placements : [];
    for (var p = 0; p < placements.length; p++) {
      var pl = placements[p];
      if (pl && pl.subject === "reading" && (pl.source === "test" || pl.source === "diagnostic")) {
        lexile = gradeLexile(pl.grade);
        break;
      }
    }
    var levels = (profile && profile.levels) || [];
    var measured = null;
    for (var i = 0; i < levels.length; i++) {
      if (levels[i].scale === "lexile" && levels[i].subject === "reading") measured = levels[i].value;
    }
    if (lexile === null) lexile = measured;
    if (lexile === null && profile && profile.grade) lexile = gradeLexile(profile.grade);
    if (lexile === null) return bands[Math.floor(bands.length / 2)].id;
    for (var j = 0; j < bands.length; j++) {
      if (lexile < bands[j].to) return bands[j].id;
    }
    return bands[bands.length - 1].id;
  }

  /** Which formats this session may use, and the one it teaches, if any. */
  function formatsFor(record) {
    var taught = record.f.slice();
    // The first session teaches the two plain pick-one formats together.
    if (!taught.length) return { allowed: ["single", "vocab"], teach: ["single", "vocab"] };
    var next = null;
    for (var i = 0; i < FORMATS.length; i++) {
      if (taught.indexOf(FORMATS[i]) < 0) {
        next = FORMATS[i];
        break;
      }
    }
    // A format missed last session gets its worked example again.
    var again = record.m.filter(function (f) { return taught.indexOf(f) >= 0; });
    return { allowed: next ? taught.concat([next]) : taught, teach: next ? [next] : again.slice(0, 1) };
  }

  /** How much a skill is owed today: 2 when due back after a miss, 0 otherwise. */
  function owed(record, item, today) {
    var s = record.s[skillId(item)];
    return s && s[0] <= today ? 2 : 0;
  }

  function interestScore(passage, profile) {
    var ints = (profile && profile.interests) || [];
    for (var i = 0; i < ints.length; i++) {
      if ((passage.topics || []).indexOf(ints[i].topic) >= 0) return ints.length - i;
    }
    return 0;
  }

  /**
   * Choose `n` questions from a list: questions on skills that are due first,
   * then mixed formats, never two of the same format when another will do.
   */
  function pick(items, n, record, today, allowed, teach) {
    var ok = items.filter(function (q) { return allowed.indexOf(q.format) >= 0; });
    ok.sort(function (a, b) {
      var t = (teach.indexOf(b.format) >= 0) - (teach.indexOf(a.format) >= 0);
      return t || owed(record, b, today) - owed(record, a, today) || a.order - b.order;
    });
    var out = [];
    var formats = {};
    for (var pass = 0; pass < 2 && out.length < n; pass++) {
      for (var i = 0; i < ok.length && out.length < n; i++) {
        if (out.indexOf(ok[i]) >= 0) continue;
        if (pass === 0 && formats[ok[i].format]) continue;
        out.push(ok[i]);
        formats[ok[i].format] = true;
      }
    }
    // Keep the passage's own order, so questions follow the text.
    return out.sort(function (a, b) { return a.order - b.order; });
  }

  /**
   * Plan today's session: the passages, the questions and which worked
   * examples come first. Returns null when the bank has nothing left to give.
   */
  /** The band with passages nearest to `band` (the band itself when it has them), or null. */
  function nearestBand(bank, band) {
    var ids = bank.bands.map(function (b) { return b.id; });
    var at = Math.max(0, ids.indexOf(band));
    for (var d = 0; d < ids.length; d++) {
      var tries = d === 0 ? [at] : [at - d, at + d];
      for (var i = 0; i < tries.length; i++) {
        var id = ids[tries[i]];
        if (id && bank.passages.some(function (p) { return p.band === id; })) return id;
      }
    }
    return null;
  }

  /**
   * Learners who may pick their level by hand: the staging Test Learner only,
   * so the owner can try each level for difficulty. A real student never sees
   * the picker; their level moves only by their results.
   */
  var LEVEL_PICKERS = ["bb41aac7-6d24-4dcf-aae0-30203739a8fe"];

  function canPickLevel(profile) {
    return !!(profile && profile.id && LEVEL_PICKERS.indexOf(profile.id) >= 0);
  }

  /** The bands with passages, easiest first, named Easier, Middle and Harder. */
  function levels(bank) {
    var out = bank.bands.filter(function (b) {
      return bank.passages.some(function (p) { return p.band === b.id; });
    });
    return out.map(function (b, i) {
      var label = i === 0 && out.length > 1 ? "Easier" : i === out.length - 1 && out.length > 1 ? "Harder" : "Middle";
      return { band: b.id, label: label };
    });
  }

  /** Move to `band` at once: today's unfinished session goes, a fresh one starts there. */
  function pickLevel(record, bank, profile, today, band) {
    record.b = nearestBand(bank, band);
    record.t = null;
    return plan(record, bank, profile, today);
  }

  /** Whether a saved session still matches the bank (a new bank can drop questions). */
  function sessionValid(bank, session) {
    if (!session || !session.steps || !session.steps.length) return false;
    return session.steps.every(function (s) {
      return findItem(bank, s.item) && (!s.passage || findPassage(bank, s.passage));
    });
  }

  function plan(record, bank, profile, today) {
    var band = nearestBand(bank, record.b || startBand(bank, profile));
    if (band === null) return null;
    var f = formatsFor(record);
    var steps = [];
    var used = [];
    ["literary", "informational"].forEach(function (type) {
      var choices = bank.passages.filter(function (p) {
        return p.type === type && p.band === band && record.p.indexOf(p.id) < 0;
      });
      if (!choices.length) {
        // Every passage at this band has been read: reuse the one read longest ago.
        choices = bank.passages.filter(function (p) { return p.type === type && p.band === band; });
        choices.sort(function (a, b) { return record.p.indexOf(a.id) - record.p.indexOf(b.id); });
        choices = choices.slice(0, 1);
      }
      choices.sort(function (a, b) {
        return interestScore(b, profile) - interestScore(a, profile) || (a.id < b.id ? -1 : 1);
      });
      var p = choices[0];
      if (!p) return;
      used.push(p.id);
      pick(p.items, 3, record, today, f.allowed, f.teach).forEach(function (q) {
        steps.push({ passage: p.id, item: q.id });
      });
    });
    var vocab = bank.vocab.filter(function (q) { return q.band === band; });
    pick(vocab, 2, record, today, f.allowed, f.teach).forEach(function (q) {
      steps.push({ passage: null, item: q.id });
    });
    if (!steps.length) return null;
    var formatsUsed = steps.map(function (s) { return findItem(bank, s.item).format; });
    return {
      day: today,
      band: band,
      passages: used,
      steps: steps,
      teach: f.teach.filter(function (x) { return formatsUsed.indexOf(x) >= 0; }),
      at: 0,
      results: [],
    };
  }

  function findItem(bank, id) {
    for (var i = 0; i < bank.passages.length; i++) {
      var p = bank.passages[i];
      for (var j = 0; j < p.items.length; j++) if (p.items[j].id === id) return p.items[j];
    }
    for (var k = 0; k < bank.vocab.length; k++) if (bank.vocab[k].id === id) return bank.vocab[k];
    return null;
  }

  /** A passage's sentences in order; a sentence's index is its id in questions. */
  function sentences(passage) {
    var out = [];
    for (var i = 0; i < passage.paragraphs.length; i++) out = out.concat(passage.paragraphs[i]);
    return out;
  }

  /** The paragraph (from 0) a sentence index falls in, or -1. */
  function paragraphOf(passage, i) {
    var at = 0;
    for (var p = 0; p < passage.paragraphs.length; p++) {
      at += passage.paragraphs[p].length;
      if (i >= 0 && i < at) return p;
    }
    return -1;
  }

  // After a miss the student taps the sentence that proves the right answer.
  // Tapping down the passage until one is accepted would teach guessing, so
  // from the second wrong tap the paragraph holding the proof is marked, and
  // every wrong tap is reported to guides (issue 15).
  var HINT_AFTER = 2;

  /** The paragraph to mark: the one holding most proving sentences, the first on a tie. */
  function proofParagraph(item, passage) {
    var count = {};
    var best = -1;
    (item.evidence || []).forEach(function (i) {
      var p = paragraphOf(passage, i);
      if (p < 0) return;
      count[p] = (count[p] || 0) + 1;
      if (best < 0 || count[p] > count[best] || (count[p] === count[best] && p < best)) best = p;
    });
    return best < 0 ? null : best;
  }

  /** The marked paragraph after `wrong` wrong taps, or null while there is none. */
  function proofHint(item, passage, wrong) {
    return wrong >= HINT_AFTER ? proofParagraph(item, passage) : null;
  }

  /**
   * One tap on sentence `i` in the proof step, after `wrong` wrong taps.
   * Returns { right, wrong (the new count), hint (paragraph or null), say }.
   */
  function proofTap(item, passage, wrong, i) {
    if ((item.evidence || []).indexOf(i) >= 0) {
      return { right: true, wrong: wrong, hint: proofHint(item, passage, wrong), say: "Yes, that's the one. Now answer again." };
    }
    var n = wrong + 1;
    var hint = proofHint(item, passage, n);
    return {
      right: false,
      wrong: n,
      hint: hint,
      say: hint === null
        ? "Not that one. Look for the sentence that proves the right answer."
        : "Not that one. The proof is in the marked paragraph. Read it again.",
    };
  }

  function findPassage(bank, id) {
    for (var i = 0; i < bank.passages.length; i++) if (bank.passages[i].id === id) return bank.passages[i];
    return null;
  }

  function sameSet(a, b) {
    if (a.length !== b.length) return false;
    var x = a.slice().sort();
    var y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  /**
   * Check an answer. `answer` is an option index (single, vocab), a list of
   * option indexes (multi), a sentence index (sentence), [partA, partB]
   * (two-part), or a list of step indexes in the order given (order).
   * Returns { correct, why }: why is the one plain line for a miss.
   */
  function check(item, answer) {
    var right;
    var why = item.why || "";
    if (item.format === "single" || item.format === "vocab") {
      right = answer === item.key;
      if (!right && item.options[answer]) why = item.options[answer].why || why;
    } else if (item.format === "multi") {
      right = sameSet(answer, item.keys);
      if (!right) {
        for (var i = 0; i < answer.length; i++) {
          if (item.keys.indexOf(answer[i]) < 0 && item.options[answer[i]].why) {
            why = item.options[answer[i]].why;
            break;
          }
        }
      }
    } else if (item.format === "sentence") {
      right = item.keys.indexOf(answer) >= 0;
    } else if (item.format === "two-part") {
      var a = answer[0] === item.a.key;
      var b = answer[1] === item.b.key;
      right = a && b;
      if (!a && item.a.options[answer[0]]) why = item.a.options[answer[0]].why || why;
      else if (!b && item.b.options[answer[1]]) why = item.b.options[answer[1]].why || why;
    } else if (item.format === "order") {
      right = answer.every(function (s, i) { return s === i; }) && answer.length === item.steps.length;
    }
    return { correct: right, why: why };
  }

  /**
   * The fewest seconds a careful answer takes. The first question on a
   * passage includes reading it; every question includes reading itself.
   */
  function minSeconds(item, passage, first) {
    var text = item.prompt || (item.a && item.a.prompt) || "";
    var n = words(text);
    var opts = item.options || (item.a && item.a.options) || [];
    for (var i = 0; i < opts.length; i++) n += words(opts[i].text);
    if (first && passage) n += words(sentences(passage).join(" "));
    if (!passage && item.context) n += words(item.context);
    return Math.max(3, Math.round((n / SKIM_WORDS_PER_MINUTE) * 60));
  }

  /**
   * Record one finished question in the student's record. `first` is whether
   * the first try was right; `rapid` whether it came faster than reading allows.
   */
  function recordAnswer(record, item, first, today, bank) {
    var gi = GRAPH_SKILLS.map(function (g) { return g.id; }).indexOf(graphSkill(bank, item));
    if (gi >= 0) {
      if (!record.g || typeof record.g !== "object" || Array.isArray(record.g)) record.g = {};
      var g = record.g[gi];
      if (!Array.isArray(g) || typeof g[0] !== "number" || typeof g[1] !== "string") g = [0, ""];
      if (!first) record.g[gi] = [0, today];
      else if (g[1] !== today) record.g[gi] = [g[0] + 1, today];
    }
    var id = skillId(item);
    var s = record.s[id];
    var h = record.h[id] || [0, ""];
    if (first) {
      if (h[1] !== today) record.h[id] = [h[0] + 1, today];
      // Right on the day it was due: the skill moves to its next gap, or is clear.
      if (s && s[0] <= today) {
        var nextGap = RETURN_DAYS[Math.min(s[1], RETURN_DAYS.length - 1)];
        if (s[1] >= RETURN_DAYS.length) delete record.s[id];
        else record.s[id] = [addDays(today, nextGap), s[1] + 1];
      }
    } else {
      record.s[id] = [addDays(today, RETURN_DAYS[0]), 1];
      record.h[id] = [0, today];
    }
  }

  /**
   * Finish today's session: mark passages seen, formats taught, move the
   * band toward about 80 to 85 percent right on the first try.
   */
  function finishSession(record, bank, session) {
    var firsts = session.results.filter(function (r) { return r.first; }).length;
    var total = session.results.length || 1;
    var pct = (100 * firsts) / total;
    session.passages.forEach(function (id) {
      record.p = record.p.filter(function (x) { return x !== id; });
      record.p.push(id);
    });
    // Enough to avoid repeats for a year at four sessions a week, and short
    // enough that the record stays well inside the launch address limit.
    if (record.p.length > 120) record.p = record.p.slice(-120);
    var formats = session.steps.map(function (s) { return findItem(bank, s.item).format; });
    formats.forEach(function (f) { if (record.f.indexOf(f) < 0) record.f.push(f); });
    record.m = [];
    session.results.forEach(function (r, i) {
      var f = formats[i];
      if (!r.first && record.m.indexOf(f) < 0) record.m.push(f);
    });
    var ids = bank.bands.map(function (b) { return b.id; });
    var at = ids.indexOf(session.band);
    // Move only to a band that has passages, so a student is never left with nothing.
    var hasPassages = function (i) { return bank.passages.some(function (p) { return p.band === ids[i]; }); };
    if (pct >= 95 && at < ids.length - 1 && hasPassages(at + 1)) at += 1;
    else if (pct < 60 && at > 0 && hasPassages(at - 1)) at -= 1;
    record.b = ids[at];
    record.d = session.day;
    record.n += 1;
    record.t = null;
    return { firstTry: firsts, total: session.results.length, percent: Math.round(pct) };
  }

  /**
   * The mastery chart for guides: one square per skill, grouped by area.
   * A skill is "mastered" only after first-try right answers on three
   * different days with no miss since; one session never proves it.
   */
  function mastery(record, bank) {
    var groups = AREAS.map(function (a) {
        return {
          name: a.name,
          items: a.skills.map(function (s) {
            var id = "reading." + a.id + "." + s;
            var h = record.h[id];
            var stage = "unseen";
            if (h) {
              if (record.s[id] || h[0] === 0) stage = "learning";
              else if (h[0] >= 3) stage = "mastered";
              else stage = "fluent";
            }
            return { label: s.replace(/-/g, " "), stage: stage };
          }),
        };
    });
    // The graph skills, each named by its id so Compass counts its stage on
    // the student's skill graph. The same rule as above: three days with a
    // right first try and no miss since.
    // One group a grade, shown for a student in that grade's band or once
    // one of its skills has been met.
    var g = record.g && typeof record.g === "object" && !Array.isArray(record.g) ? record.g : {};
    if (bank) {
      ["4", "5", "6"].forEach(function (grade) {
        var mine = [];
        GRAPH_SKILLS.forEach(function (sk, i) { if (sk.grade === grade) mine.push(i); });
        var met = mine.some(function (i) { return i in g; });
        if (!met && record.b !== GRADE_BANDS[grade]) return;
        groups.push({
          name: "Grade " + grade + " skills",
          items: mine.map(function (i) {
            var h = g[i];
            if (h && (!Array.isArray(h) || typeof h[0] !== "number")) h = null;
            var stage = !h ? "unseen" : h[0] === 0 ? "learning" : h[0] >= 3 ? "mastered" : "fluent";
            return { label: GRAPH_SKILLS[i].label, skill: GRAPH_SKILLS[i].id, stage: stage };
          }),
        });
      });
    }
    return { title: "Reading test practice", subject: "reading", groups: groups };
  }

  /**
   * The session in parts: each passage, then the word questions. Each part has
   * its passage id (null for words), the first and last step, and its number.
   */
  function parts(session) {
    var out = [];
    session.steps.forEach(function (st, i) {
      var key = st.passage || null;
      var last = out[out.length - 1];
      if (last && last.passage === key) last.to = i;
      else out.push({ passage: key, from: i, to: i, n: out.length + 1 });
    });
    return out;
  }

  var api = {
    parts: parts,
    FORMATS: FORMATS,
    FORMAT_NAMES: FORMAT_NAMES,
    AREAS: AREAS,
    newRecord: newRecord,
    readRecord: readRecord,
    startBand: startBand,
    plan: plan,
    findItem: findItem,
    findPassage: findPassage,
    sentences: sentences,
    paragraphOf: paragraphOf,
    proofParagraph: proofParagraph,
    proofHint: proofHint,
    proofTap: proofTap,
    nearestBand: nearestBand,
    canPickLevel: canPickLevel,
    levels: levels,
    pickLevel: pickLevel,
    sessionValid: sessionValid,
    check: check,
    minSeconds: minSeconds,
    recordAnswer: recordAnswer,
    graphSkill: graphSkill,
    GRAPH_SKILLS: GRAPH_SKILLS,
    finishSession: finishSession,
    mastery: mastery,
    skillId: skillId,
    addDays: addDays,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else global.Prep = api;
})(this);
