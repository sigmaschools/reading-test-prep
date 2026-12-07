# Reading Test Prep: design

Short, honest practice with the kinds of questions a standardized reading test asks, so a student's score shows how well they read and not how well they handle an unfamiliar format. It runs inside Compass, before the reading app on scheduled days. Pictures of a full session: [one full session](https://claude.ai/artifact/XkkLDSFS4sfR7QBpeBfx4r) (owner-only page).

## What must stay true

- **Separate from the reading app.** No character, no chat, no read-aloud. It wears the Compass design (`ui/`, copied from Compass's `compass/design/`; guidelines in Compass's `compass/docs/design/README.md`), light only: Inter for questions and controls, obsidian for actions, passages in the reading serif on warm paper (`--c-paper`), the evidence highlight in `--c-mark`. It never mentions the reading app and the reading app never mentions it.
- **Short and fixed.** 8 questions that count, about 8 minutes. One path: no menu, no skip, no "I don't know". A longer session is never the answer; more days are, through the Compass schedule.
- **Honest, in few words.** The first screen is the title, "8 questions. There's no timer." and Start. Fewer words and fewer clicks for the student throughout.
- **Go back to the text.** No timer. An answer faster than the passage could be read is checked like any other and marked for guides; a right answer is never held back.
- **Every miss is corrected and acted on.** One plain line names the trap the wrong answer fell into, the wrong answer is crossed out, the student taps the sentence that proves the right answer, then answers again. From the second wrong tap the paragraph that holds the proof is marked and the rest of the passage is set back, so tapping down the passage until one is accepted turns into a search of a few sentences; every wrong tap is counted for guides. Leaving and coming back keeps the step and its count. A second miss shows the right answer with its reason. Only the first try counts toward the student's record.
- **No overall score for the student.** Right or wrong per question, and a progress bar with one mark per question, grouped by part, above "Question 3 of 8". Guides see the detail.
- **Every new text is announced.** Before each part a short card names it ("New article" and its title, or "Word questions") and moves on by itself after 3 seconds. Questions move on by themselves too: a second after a right answer, six seconds after a shown answer. Word questions fill one centred column.

## A session

1. Two passages, one literary (story, fable or poem) and one informational, 3 questions each, then 2 vocabulary questions on one or two sentences. Passages are chosen at the student's level band, preferring the student's interests from the Compass profile, never one already read until the band's passages run out.
2. Questions are chosen so the skills due back come first, formats are mixed, and they follow the order of the text.
3. New formats come in slowly: the first session uses only the two pick-one formats, and after that at most one new format joins per session. There is no worked-example screen (the owner cut it, 18 Nov): the student goes straight to the question, and a format that needs a word of how-to carries one short line on the question itself ("Pick 2.", "Tap a sentence in the passage.", "Use the arrows…").
4. The end screen ("Done. That's it for today.") is the Compass done signal. Its button says "Close" and promises nothing more, because the app can't tell what comes next: on a normal day Compass opens the subject's next step, and from the Tests page it goes back to Today. The test account, which has no once-a-day limit, does not see "That's it for today."

A student who has picked an answer must never have to hunt for the way on, and nothing may cover what they read or tap.

- Only the page scrolls, never a box inside it. Inside the Compass shell on an iPad, a box that scrolled on its own did not move under a finger, and a student was stuck with Check below the bottom of the screen.
- Check sits right under the answers and covers nothing. Picking an option scrolls the page just enough to show Check; after Check, it scrolls just enough to show what Check said. A tap in the passage or on an order arrow never moves the page under the student's finger.
- After a miss, the explanation stays while the student looks for the proof sentence; a wrong tap marks that sentence briefly where the finger is.
- After a second miss, the right answer and why are shown together where they fit; where they don't, the why comes first.
- On a wide screen the question column stays in view as the passage scrolls, while it fits on the screen. When a message makes it taller, it scrolls with the page instead, and the page moves so the column does not jump.
- `test/layout.test.js` checks one session at each level at iPad (inside Compass, and full screen), iPhone and laptop sizes: nothing scrolls inside the page, nothing tappable is covered, taps in the passage and on arrows don't move the page, Check is on screen once an option is picked, and the messages after Check, after a proof tap and after a second miss are on screen. `test/fixtures/sessions.js` puts every format, order included, in the tested session. `SHOTS=dir` saves the iPad screenshots to look at. `test/session.test.js` plays whole sessions: right, right after a miss, wrong twice, leaving and coming back, and exactly one session report.

If a session is interrupted, it resumes where it stopped the same day; it is saved after every question. A session from an earlier day is dropped, so missed days never pile up.

## Formats

| Format | The student | Trains |
| --- | --- | --- |
| Pick one | picks one of four | reading every option |
| What a word means | works out a word from one or two sentences, or from its parts | word meaning in context |
| Find the sentence | taps a sentence in the passage | finding evidence |
| Pick two | picks exactly two; Check stays off until two are picked | not stopping at the first right answer |
| Two-part | Part A an answer, Part B its proof | tying a conclusion to evidence |
| Put in order | moves events with arrows | sequence and structure |

## Difficulty and spacing

- Six level bands on the approximate Lexile scale. The start band comes from where Compass placed the student in reading by an outside test or its diagnostic (`placements` in the profile), else from the reading level the reading app reports in the profile, else from grade. A placement that only repeats the grade an adult gave does not beat a measured reading level. Only the first session reads it: after that the band moves by results.
- After each session the band moves up at 95% or more right first time and down below 60%, aiming at about 80 to 85% first-try.
- A missed skill comes back next session, then a week later, then three weeks later; a miss starts it over.
- The staging Test Learner, and no one else, gets a small Level switch (Easier, Middle, Harder: the bands that have passages) in a slim row at the top of every screen but the end screen, and no once-a-day limit. A tap drops the unfinished session and starts a fresh one at that level, which stays the learner's level. This lets the owner judge each level's difficulty in one sitting; a real student's level moves only by results. The check is the learner id in the Compass profile (`Prep.canPickLevel`).

## What Compass gets

- One `part` report per finished session (`part: "session"`), with every question as an item: `id`, `skill` (`reading.<area>.<skill>`), `prompt`, the first `answer`, `correct` for the first try, `ms`, and extra fields `format`, `rightAfterCorrection`, `rapid` and, on a question whose miss asked for the proving sentence, `proofTaps` (the wrong taps before it was found: 0 is straight to it, a high number means the student swept the passage). Compass keeps these as the answer's detail in the learner's data download; no adult screen shows them yet. Its `correct` and `wrong` count questions right by the end, after the second chance.
- A `state` report with the record (about 1.5 KB after a session, at most about 3 KB with a year of passages read): band, formats taught, skills due back, the last 120 passages read, today's unfinished session including a missed first try, so leaving after a miss does not erase it. A student who finished today gets the end screen again on reopening.
- A `mastery` report at every save, so a visit stopped partway still updates the chart.
- The `mastery` chart, "Reading test practice": every skill, grouped the way score reports group them. A skill is `mastered` only after right first tries on three different days with no miss since.
- After the five areas, one chart group a grade, "Grade 4 skills", "Grade 5 skills" and "Grade 6 skills", lists the skills of Compass's reading skill graph that the questions of that grade's band practise (band 3 grade 4, band 4 grade 5, band 5 grade 6: the grade whose typical reading level the band holds), each item carrying its graph id in `skill` (Compass contract 1.40), under the same three-day rule; Compass counts each item's stage on the student's skill graph (`GRAPH_SKILLS` and `GRAPH_RULES` in `prep.js`). A group shows for a student in its band, or once one of its skills has been met. A question names a skill of its own area at its band's grade, or none rather than one it does not practise: everyday prefixes and suffixes (grade 3; grades 4 to 6 ask for Greek and Latin roots), putting a story's or a life's events in order (not a summary; a process's steps in order are the process skill), saying what an article is mostly about at band 4 (grade 5 asks for two main ideas), a tapped sentence that only finds a detail, point-of-view questions about how a character sees something (only "who tells this story" names a skill, and not at grade 6, which asks how a narrator's view is developed), at grade 6 any question that only finds a stated detail, cause or step, and a question on how a whole passage is organized (grade 6 asks how one part fits). A character question counts toward describing a character (grade 4) or how characters' responses move the plot (grade 6) only when it asks why they act or how they feel; one that asks what they did or said finds a detail (grade 4) or names none (grade 6). A word with several meanings is worked out from the sentences around it, so it counts as the context skill. A question on a passage below its grade's text names none: the Common Core text measures start grade 4 at 740L, grade 5 at 830L and grade 6 at 925L ("Lexile Measures and Grade Levels", MetaMetrics, citing CCSS Appendix A, read 4 Dec 2026), and practising a skill on easier text does not show the grade's standard (`TEXT_FLOOR` in `prep.js`). Six band 3 passages (680L to 730L) are below grade 4's, so grade 4's "reasons and evidence for a point" waits for a band 3 passage at 740L or above. The rule is a floor, not the lowest grade whose range holds the text (the reading app's rule), because each question here is written to one grade's standard, so the only question is whether the text is that grade's; a rating in the reading app is tied to no grade, so it takes the lowest grade the text may be. The rules map by area, skill, genre and format, so a question whose wording fits a different graph skill of its family is counted under the family's usual one; tagging each question by hand is the next step if a result shows the need.
- XP comes from the registry entry: 8 per finished session, full at 85% right by the end, half at 70%, none below. The app never sends an XP number.

The app has no server, no accounts and no storage of its own, like Spell. It scales with static hosting: the repository is private and the page is served by Vercel from `main` (decided 17 Nov), with no build step.

## Skill names

Shared with the reading app so guides see both in the same terms (compass-lab issue 403). Areas: `literary-key-ideas`, `literary-craft`, `informational-key-ideas`, `informational-craft`, `vocabulary`. The names shown for areas live in one table in `prep.js` and can be renamed to match a school's score report without changing ids.

## Not yet decided or built

- The rest of the question bank (docs/ITEM-BANK.md). Built so far: the grades 4 to 5 band (b4), 26 passages (16 stories, fables and poems, 10 nonfiction) and 40 vocabulary questions, every one through all the checks. Next: the rest of b4, then b3 and b5, after the owner has played sessions.
- A guide view of first-try accuracy by area with at least 10 answers per area; today guides get the mastery chart and the session record.
- Two levels of the test exist (grades 2 to 5, and 6 and up). The first bank targets grades 2 to 5.
