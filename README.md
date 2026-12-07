# Toby 11+ — GL Assessment Explorer

An offline-first Progressive Web App that helps a Year 4 child prepare calmly for the
**Trafford Grammar Schools Consortium 11+ (GL Assessment)**, aiming at AGSB.

## Home-screen adventures (December 2026 update)

Six big buttons match the Trafford consortium focus areas, so a parent can point Toby at whatever he should work on:

| Button | What it runs | Where |
| --- | --- | --- |
| ⚡ 5-Min Mixed Warm-Up | ~6 light questions across maths, words, Explorer and VR, any Mistake Vault items due, plus Word Vault flashbacks | `buildWarmup` in `src/engines/planner.ts` |
| 📖 Reading & Inference | A passage with evidence, inference and **prediction** questions, then a quick clue hunt | `buildAreaSession(ctx, 'reading')` |
| 🔤 Word Power & Grammar | Vocabulary in context, spelling (KS2 statutory lists), punctuation and Year 5 grammar | `src/engines/english/generators.ts` |
| 🔢 Maths Skills & Puzzles | Focus trail (weakest or newest first) plus a mixed trail | `buildAreaSession(ctx, 'maths')` |
| 🌍 Explorer Challenge (KS2) | Science, geography and history applied to unfamiliar maps, tables, timelines and sources | `src/engines/explorer/generators.ts`, `src/bank/starterExtra.ts` |
| 📚 Book Log | Under-2-minute debrief of a physical book session | `src/ui/kid/BookLog.tsx` |

- **App days and book days**: `todaySuggestion` in `src/engines/routine.ts` alternates automatically (or follows a weekly plan / free choice set in Parent Hub → Reading & Routine). Missed days never show as overdue: the **Next Up** list simply puts areas that are "Ready to explore" first, and a "Welcome back" banner appears after a break.
- **Book Log**: stamina check-in (10 / 15 / 20+ mins → Reading Stamina meter), Word Detective (one word + how he worked it out → Word Vault, which resurfaces in the warm-up on a 1/3/7/14/30-day ladder), one rotating Prediction/Inference prompt with "Discussed with Parent ✅" and a short text box, and a "did your prediction come true?" check next time.
- **Badges**: 50 badges in six groups (adventure, trails, reading stamina, Word Detective, story detective, comebacks), each with a visible progress bar. Earlier earned badges keep their ids.
- All of it is stored locally (IndexedDB v2 adds `books`, `bookLogs` and `words`; backups include them).

## Quick start

```bash
npm install
npm run dev            # local development
npm run build          # type-check + production PWA build in dist/ (installable, works offline)
npm run build:preview  # single self-contained HTML file in dist-preview/ (easy to share)
npm test               # generator + engine checks (no browser)
npm run e2e            # Playwright end-to-end runs (core + adventures) against `npx vite preview` on :4173
```

Parent PIN defaults to **1234** (change it in Parent Hub → Settings). "Forgot PIN?" on the PIN pad
resets it after a grown-up maths question.

## What's inside

| Area | Where |
| --- | --- |
| Domain types (`Question`, `PaperSource`, `AttemptRecord`, `SkillMastery`, `DailyPlan`, …) | `src/types` |
| GL curriculum tree: 4 pillars, 8 maths, 8 English, all 21 VR types, 8 NVR types, Stage 1–3 | `src/curriculum/taxonomy.ts` |
| Persistence behind a `Repository` interface (IndexedDB → localStorage → memory) | `src/data/repository.ts` |
| App store (attempts, Mistake Vault, XP, streaks, imports, backup/restore) | `src/data/store.ts` |
| Parametric SVG NVR engine (shapes, fills/hatching, rotation, reflection, cubes & nets) | `src/engines/nvr/` |
| Procedural generators: Maths (8), VR (6), NVR (11), deterministic from a seed | `src/engines/*/generators.ts` |
| 108 original GL-style starter questions incl. 2 reading passages and 16 NVR puzzles | `src/bank/starter.ts` |
| 30-minute daily burst planner, drills, Vault review, GL mocks, paper practice | `src/engines/planner.ts` |
| Mastery scoring (accuracy + clue use + hesitation), trends, weak-spot ranking | `src/engines/mastery.ts` |
| Spaced repetition (1, 3, 7, 14 days) | `src/engines/srs.ts` |
| Coaching engine: child missions + parent diagnosis cards | `src/engines/coach.ts` |
| Importers: JSON/CSV with templates, pasted text / PDF (pdf.js, on-device), optional Gemini | `src/importer/` |
| Kid Mode and Parent Hub UI | `src/ui/` |

### NVR correctness

Every NVR item is built from a rule, and the same rule produces the worked explanation. Distractors are
de-duplicated by a canonical figure key (rotation symmetry, mirror symmetry and hatch direction are
taken into account). Cube questions fold the net in 3D and check every option: the correct cube is a
real corner view, every distractor is provably impossible (opposite faces together, or mirror-image
order). `npm test` runs every generator over 900 seeds and re-verifies the cube logic.

### Importing papers

- **JSON / CSV**: download the template from Parent Hub → Import Papers.
- **PDF / pasted text**: questions must be numbered, options lettered A–E. Text before question 1 is kept
  as the reading passage; paste the answer page (e.g. `1. B  2. C …`) to fill answers. The GL English
  familiarisation booklet imports its 28 comprehension questions cleanly; the spelling/punctuation
  "find the section with the mistake" items rely on page layout and need fixing by hand (or unticking).
- **AI extraction (optional)**: add your own Gemini API key in Settings. Output still goes through the preview.

### Cloud sync later

Implement the `Repository` interface (load / put / remove / replaceAll / saveSettings / saveRewards)
against Firebase or Supabase and pass it to `store.init(repo)`. No UI changes are needed.

## Hosting (GitHub Pages)

Every push to `main` runs `.github/workflows/deploy.yml`, which runs the checks, builds `dist/` and publishes it to
https://patrickyuis1.github.io/toby11/. The build uses relative paths (`base: './'`), so it works under the `/toby11/` sub-path.

To install on a tablet, open the URL once while online, then:
- iPad: Safari → Share → Add to Home Screen.
- Android: Chrome → ⋮ → Install app.

After that first visit the app works fully offline. New versions download in the background and apply on the next launch.
