// Engine checks: weak-spot detection, spaced repetition and assignment-driven planning.
import { STARTER_QUESTIONS, BUILT_IN_PASSAGES } from '../src/bank/index';
import { computeMastery, rankWeakSpots } from '../src/engines/mastery';
import { buildAreaSession, buildDailyPlan, buildWarmup, chooseFocus } from '../src/engines/planner';
import { comebackCount, nextUp, todaySuggestion, welcomeBack, nextDetectivePrompt, staminaLevel } from '../src/engines/routine';
import { BADGES, badgeEarned } from '../src/engines/rewards';
import { AREAS } from '../src/curriculum/areas';
import { newVaultItem, reviewVaultItem, dueVaultItems } from '../src/engines/srs';
import { coachingCards } from '../src/engines/coach';
import type { AppData, AttemptRecord } from '../src/types';

const assert = (c: unknown, m: string) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const DAY = 86400000;
const now = Date.now();
const att = (subTopic: string, isCorrect: boolean, t: number, extra: Partial<AttemptRecord> = {}): AttemptRecord => ({ id: Math.random().toString(), questionId: 'q' + Math.random(), subject: subTopic.split('.')[0] as never, subTopic, questionType: 'x', sourcePaperId: 's', isCorrect, chosenIndex: 0, timeSpentSeconds: 30, targetSeconds: 30, hintsUsed: 0, timed: false, mode: 'daily', timestamp: t, ...extra });

const base: AppData = { settings: { childName: 'T', stage: 1, dailyMinutes: 30, pin: '1234', stretchBreak: true, geminiApiKey: '', geminiModel: 'm', soundOn: true, routineMode: 'alternate', weekPlan: ['free', 'maths', 'booklog', 'reading', 'booklog', 'wordpower', 'explorer'], todayOverride: null }, rewards: { xp: 0, streak: 0, bestStreak: 0, lastActiveDate: null, badges: [], vaultFixes: 0, hardTopicTries: 0, wordsRemembered: 0 }, attempts: [], vault: [], importedQuestions: [], importedPassages: [], papers: [], assignments: [], sessions: [], books: [], bookLogs: [], words: [] };

// 1. weak-spot detection reacts to wrong answers
let attempts = [att('vr.compound-words', true, now - 3000), att('vr.compound-words', true, now - 2000), att('vr.compound-words', true, now - 1000)];
let m = computeMastery(attempts, now);
assert(m.get('vr.compound-words')!.tier === 'strong', 'three clean correct answers → Strong');
attempts = [...attempts, ...[1, 2, 3, 4].map((i) => att('vr.compound-words', false, now + i))];
m = computeMastery(attempts, now + 10);
assert(m.get('vr.compound-words')!.tier === 'focus', 'after four wrong answers → Needs Focus');
assert(rankWeakSpots(m)[0]?.subTopic === 'vr.compound-words', 'it becomes the top weak spot');
const hinted = [1, 2, 3, 4, 5].map((i) => att('maths.fdp', true, now + i, { hintsUsed: 2 }));
assert(computeMastery(hinted, now + 10).get('maths.fdp')!.tier === 'focus', 'correct only with worked answers → still Needs Focus');

// 2. speed diagnosis: accurate untimed, weak timed
const speed = [...[1, 2, 3, 4].map((i) => att('maths.fdp', true, now + i)), ...[5, 6, 7, 8].map((i) => att('maths.fdp', i === 5, now + i, { timed: true }))];
const card = coachingCards(computeMastery(speed, now + 10), speed)[0];
assert(card?.diagnosis === 'speed', `untimed 100% / timed 25% → diagnosis "speed" (got ${card?.diagnosis})`);

// 3. spaced repetition ladder 1/3/7/14
const q = STARTER_QUESTIONS[0];
let v = newVaultItem(q, 'wrong', now);
assert(Math.round((v.dueAt - now) / DAY) <= 1 && v.dueAt > now, 'new mistake due tomorrow');
assert(dueVaultItems([v], now).length === 0 && dueVaultItems([v], now + DAY).length === 1, 'not due today, due tomorrow');
let t = now + DAY;
const gaps: number[] = [];
for (let i = 0; i < 4; i++) { const r = reviewVaultItem(v, true, t); v = r.item; if (!v.graduated) gaps.push(Math.round((v.dueAt - t) / DAY)); t = v.dueAt + 1000; }
assert(v.graduated, 'four clean reviews → graduated');
console.log('      ladder gaps after each fix (days, rounded to midnight):', gaps.join(', '));
v = reviewVaultItem(newVaultItem(q, 'wrong', now), false, now + DAY).item;
assert(v.step === 0 && v.timesWrong === 2, 'wrong review resets to step 0');

// 4. planner: parent assignment drives tomorrow's focus; vault items fill warm-up
const data: AppData = { ...base, attempts, assignments: [{ id: 'a1', subTopic: 'english.cloze', forDate: new Date(now + DAY).toISOString().slice(0, 10), note: '', createdAt: now, consumed: false }], vault: [newVaultItem(q, 'wrong', now - DAY)] };
const ctx = { data, bank: STARTER_QUESTIONS, passages: BUILT_IN_PASSAGES, mastery: computeMastery(attempts, now) };
const focusTomorrow = chooseFocus(ctx, new Date(now + DAY).toISOString().slice(0, 10));
assert(focusTomorrow.subTopic === 'english.cloze' && focusTomorrow.reason === 'assignment', 'assignment for tomorrow becomes the focus block');
const plan = buildDailyPlan({ ...ctx, now, seed: 42 });
const sizes = plan.blocks.map((b) => b.questions.length);
assert(plan.blocks[0].questions[0].id === q.id, 'due vault item leads the warm-up');
assert(sizes[0] === 5 && sizes[1] === 9 && sizes[2] === 8, `30-min plan has 5/9/8 questions (got ${sizes.join('/')})`);
const ids = plan.blocks.flatMap((b) => b.questions.map((x) => x.id));
assert(new Set(ids).size === ids.length, 'no duplicate questions in a plan');
const p15 = buildDailyPlan({ ...ctx, data: { ...data, settings: { ...data.settings, dailyMinutes: 15 } }, now, seed: 1 });
const p45 = buildDailyPlan({ ...ctx, data: { ...data, settings: { ...data.settings, dailyMinutes: 45 } }, now, seed: 1 });
console.log('      15-min plan:', p15.blocks.map((b) => `${b.minutes}m/${b.questions.length}q`).join(' · '), '| 45-min plan:', p45.blocks.map((b) => `${b.minutes}m/${b.questions.length}q`).join(' · '));

// 5. Home-screen focus areas
const ctx5 = { data: base, bank: STARTER_QUESTIONS, passages: BUILT_IN_PASSAGES, mastery: computeMastery([], now), now, seed: 7 };
for (const a of AREAS.filter((x) => x.subTopics.length)) {
  const p = buildAreaSession(ctx5, a.id);
  const qs = p.blocks.flatMap((b) => b.questions);
  const inArea = qs.filter((q) => a.subTopics.includes(q.subTopic)).length;
  assert(qs.length >= 6 && inArea === qs.length && new Set(qs.map((q) => q.id)).size === qs.length, `${a.name}: ${qs.length} questions, all from its own trails, no duplicates`);
}
const readPlan = buildAreaSession(ctx5, 'reading');
assert(readPlan.passages.length >= 1 && readPlan.blocks[0].questions.every((q) => q.passageId), 'Reading & Inference starts with a passage and its questions');
const word = { id: 'w1', word: 'peculiar', bookId: 'b1', how: 'clues' as const, addedAt: now - 3 * DAY, dueAt: now - 1000, step: 0, remembered: 0 };
const warm = buildWarmup({ ...ctx5, data: { ...base, words: [word], vault: [newVaultItem(q, 'wrong', now - 2 * DAY)] } });
const wq = warm.blocks[0].questions;
assert(wq.length === 6 && new Set(wq.map((x) => x.subject)).size >= 3, `warm-up has 6 questions across ${new Set(wq.map((x) => x.subject)).size} subjects`);
assert(warm.flashbackWordIds?.[0] === 'w1', 'a due Word Vault word resurfaces in the warm-up');
assert(wq.some((x) => x.id === q.id), 'a due Mistake Vault item is included in the warm-up');

// 6. Alternating routine and positive Next Up
const day = (d: number) => new Date(now - d * DAY);
const key = (d: number) => { const x = day(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const sess = (d: number, area?: string) => ({ id: 's' + d, date: key(d), kind: 'topic' as const, startedAt: day(d).getTime(), finishedAt: day(d).getTime(), minutes: 10, questions: 8, correct: 6, xpEarned: 50, vaultFixed: 0, title: 't', area: area as never });
const blog = (d: number) => ({ id: 'l' + d, date: key(d), timestamp: day(d).getTime(), bookId: 'b1', minutes: 15, discussed: true, promptKind: 'prediction' as const, promptId: 'p1' });
assert(todaySuggestion({ ...base, sessions: [sess(1, 'maths')] }, key(0)).type === 'booklog', 'after an app day, today is a Book Day');
const afterBook = todaySuggestion({ ...base, sessions: [sess(2, 'maths')], bookLogs: [blog(1)] }, key(0)).type;
assert(afterBook !== 'booklog' && afterBook !== 'maths', `after a Book Day, today is an app day in an area that has waited longer (got ${afterBook})`);
assert(todaySuggestion({ ...base, sessions: [sess(9, 'maths')] }, key(0)).type === 'booklog', 'a long break does not reset or skip the routine');
const nu = nextUp({ ...base, sessions: [sess(0, 'maths'), sess(5, 'reading')] }, new Map(), key(0));
assert(nu[nu.length - 1].area === 'maths' && nu.every((x) => !/overdue|behind|missed/i.test(x.note)), 'Next Up puts just-explored areas last and never says overdue/behind/missed');
assert(welcomeBack({ ...base, sessions: [sess(4, 'maths')] }, key(0))?.daysAway === 4, 'welcome-back banner after 4 days away');
assert(comebackCount({ ...base, sessions: [sess(10, 'maths'), sess(5, 'maths'), sess(4, 'maths')], bookLogs: [blog(0)] }) === 2, 'two comebacks counted (gaps of 5 and 4 days)');
assert(nextDetectivePrompt([blog(1)]).kind === 'inference' && nextDetectivePrompt([]).kind === 'prediction', 'detective prompt alternates prediction / inference');
assert(staminaLevel(0).level === 1 && staminaLevel(95).name === 'Chapter Chaser', 'stamina levels climb with minutes read');
const badgeIds = BADGES.map((b) => b.id);
assert(new Set(badgeIds).size === badgeIds.length && BADGES.length >= 45, `${BADGES.length} unique badges`);
const reader = { ...base, sessions: [sess(10, 'maths'), sess(2, 'reading')], bookLogs: [blog(1), { ...blog(0), minutes: 20, outcome: 'came-true' as const }], words: [word], books: [{ id: 'b1', title: 'x', startedAt: 0, finishedAt: now }] };
const got = BADGES.filter((b) => badgeEarned(b, reader)).map((b) => b.id);
for (const id of ['book-1', 'deep-dive', 'word-1', 'predict-1', 'check-1', 'comeback-1', 'book-done', 'two-worlds']) assert(got.includes(id), `badge ${id} earned by a sample reader`);
