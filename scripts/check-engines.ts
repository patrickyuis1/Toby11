// Engine checks: weak-spot detection, spaced repetition and assignment-driven planning.
import { STARTER_QUESTIONS, BUILT_IN_PASSAGES } from '../src/bank/index';
import { computeMastery, rankWeakSpots } from '../src/engines/mastery';
import { buildDailyPlan, chooseFocus } from '../src/engines/planner';
import { newVaultItem, reviewVaultItem, dueVaultItems } from '../src/engines/srs';
import { coachingCards } from '../src/engines/coach';
import type { AppData, AttemptRecord } from '../src/types';

const assert = (c: unknown, m: string) => { if (!c) { console.error('FAIL', m); process.exitCode = 1; } else console.log('ok  ', m); };
const DAY = 86400000;
const now = Date.now();
const att = (subTopic: string, isCorrect: boolean, t: number, extra: Partial<AttemptRecord> = {}): AttemptRecord => ({ id: Math.random().toString(), questionId: 'q' + Math.random(), subject: subTopic.split('.')[0] as never, subTopic, questionType: 'x', sourcePaperId: 's', isCorrect, chosenIndex: 0, timeSpentSeconds: 30, targetSeconds: 30, hintsUsed: 0, timed: false, mode: 'daily', timestamp: t, ...extra });

const base: AppData = { settings: { childName: 'T', stage: 1, dailyMinutes: 30, pin: '1234', stretchBreak: true, geminiApiKey: '', geminiModel: 'm', soundOn: true }, rewards: { xp: 0, streak: 0, bestStreak: 0, lastActiveDate: null, badges: [], vaultFixes: 0, hardTopicTries: 0 }, attempts: [], vault: [], importedQuestions: [], importedPassages: [], papers: [], assignments: [], sessions: [] };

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
