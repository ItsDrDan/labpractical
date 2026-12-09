# Regression check

Checks every question type in `index.html` before a push:

- each question type generates without errors or broken text (NaN, undefined, 1.2e-3)
- the grader accepts the game's own answer and rejects every typed wrong choice
- every wrong choice has feedback
- 300 mock practicals: no student sheet repeats a kind of question

`grading.js` (also run by `npm test`) holds the grading and content rules that were wrong once and must stay fixed: over-rounded answers are wrong (20 for 16, 207 for 207.23), very small answers keep a relative tolerance, negated observations don't count, sig-fig keys for molality and moles of ice, exact-tie rounding of answer keys, real minus signs in worked answers.

```
cd tools/check
npm install
npm test
```

# Equations (OpenStax style)

`node tools/check-mathfmt.js [perKind]` (from the repo folder) generates every kind of question and runs the page's `MATHFMT` block (`mts()` and `mdisp()` in index.html, built on the shared `games/brand/mathfmt.v1.js`) on everything a student sees: prompt, equation chip, data table, hints, Hint 2 setup, worked answer and wrong-choice notes. It fails if the wording changes, a centered line is empty or holds block content, or a unit, phase label, element symbol or ordinary word (dry, why, nm, Mn) comes out italic. Display only: grading and `setupHint()` still read the plain text.

# Which questions students miss

`node tools/item-analysis.js` (from the repo folder) reads the anonymous answer counts from the stats sheet and writes `item-analysis.md` (not committed): correct rate by mode, the most-missed kinds of question, every experiment's kinds with their miss rates, kinds nobody has answered yet, and skills that appear in more than one experiment. Options: `--min 5` (answers before a kind is ranked), `--mode mock|practice|vlab|phet`, `--days 60`, `--file stats.json`. It uses jsdom from this folder, so run `npm install` here once.
