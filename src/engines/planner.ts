import type { AppData, AreaId, AttemptRecord, DailyPlan, Difficulty, Passage, PlanBlock, Question, SkillMastery, Stage, Subject, SubTopicId } from '../types';
import { SUB_TOPICS, WEEKLY_ROTATION, subTopicDef, subTopicLabel, subTopicsFor } from '../curriculum/taxonomy';
import { generateFor, generatorsFor, ALL_GENERATORS } from '../bank';
import { runGenerator } from './generatorTypes';
import { rankWeakSpots } from './mastery';
import { dueVaultItems } from './srs';
import { areaDef } from '../curriculum/areas';
import { suggestTrail } from './routine';
import { clamp, createRng, dateKey, randomSeed, uid, type Rng } from '../lib/util';

export interface PlanContext {
  data: AppData;
  bank: Question[];
  passages: Passage[];
  mastery: Map<SubTopicId, SkillMastery>;
  now?: number;
  seed?: number;
}

export function difficultyFor(stage: Stage, skill?: SkillMastery): Difficulty {
  const score = skill && skill.tier !== 'new' ? skill.score : null;
  if (stage === 1) return score !== null && score >= 85 ? 2 : 1;
  if (stage === 2) return score === null ? 2 : score < 55 ? 1 : score >= 85 ? 3 : 2;
  return score !== null && score < 55 ? 2 : 3;
}

function lastSeenMap(attempts: AttemptRecord[]) {
  const m = new Map<string, AttemptRecord>();
  for (const a of attempts) m.set(a.questionId, a);
  return m;
}

/** Choose questions for a sub-topic: unseen bank items first, then generated items, then the least recently seen. */
export function pickForSubTopic(ctx: PlanContext, subTopic: SubTopicId, n: number, used: Set<string>, rng: Rng, opts: { allowPassages?: boolean } = {}): Question[] {
  const stage = ctx.data.settings.stage;
  const seen = lastSeenMap(ctx.data.attempts);
  const skill = ctx.mastery.get(subTopic);
  const diff = difficultyFor(stage, skill);
  const pool = ctx.bank.filter((q) => q.subTopic === subTopic && q.minStage <= stage && !used.has(q.id) && (opts.allowPassages !== false || !q.passageId));
  const unseen = rng.shuffle(pool.filter((q) => !seen.has(q.id)));
  const seenList = pool.filter((q) => seen.has(q.id)).sort((a, b) => seen.get(a.id)!.timestamp - seen.get(b.id)!.timestamp);

  const out: Question[] = [];
  const take = (q: Question) => {
    if (out.length >= n || used.has(q.id)) return;
    out.push(q);
    used.add(q.id);
  };

  // Keep comprehension questions grouped with their passage.
  const byPassage = new Map<string, Question[]>();
  for (const q of unseen) if (q.passageId) byPassage.set(q.passageId, [...(byPassage.get(q.passageId) ?? []), q]);
  for (const group of byPassage.values()) {
    if (out.length + group.length <= n || out.length === 0) group.slice(0, n - out.length).forEach(take);
  }
  // Prefer items near the target difficulty.
  unseen.filter((q) => !q.passageId).sort((a, b) => Math.abs(a.difficulty - diff) - Math.abs(b.difficulty - diff)).forEach(take);

  const gens = generatorsFor(subTopic, stage);
  let guard = 0;
  while (out.length < n && gens.length && guard++ < n * 3) {
    const def = gens[rng.int(0, gens.length - 1)];
    take(runGenerator(def, rng.int(1, 2 ** 30), diff));
  }
  seenList.forEach(take);
  return out;
}

/**
 * Like pickForSubTopic, but if a topic has too few questions (some VR types only have a handful of
 * hand-written items), top up with related practice from the same subject, weakest topics first.
 */
export function pickWithTopUp(ctx: PlanContext, subTopic: SubTopicId, n: number, used: Set<string>, rng: Rng): { questions: Question[]; toppedUp: boolean } {
  const out = pickForSubTopic(ctx, subTopic, n, used, rng);
  if (out.length >= n) return { questions: out, toppedUp: false };
  const subject = subTopic.split('.')[0] as Subject;
  const stage = ctx.data.settings.stage;
  const related = subTopicsFor(subject, stage)
    .filter((t) => t.id !== subTopic)
    .sort((a, b) => {
      const sa = ctx.mastery.get(a.id);
      const sb = ctx.mastery.get(b.id);
      const ka = (generatorsFor(a.id, stage).length ? 0 : 50) + (sa && sa.tier !== 'new' ? sa.score : 60);
      const kb = (generatorsFor(b.id, stage).length ? 0 : 50) + (sb && sb.tier !== 'new' ? sb.score : 60);
      return ka - kb;
    });
  for (const t of related) {
    if (out.length >= n) break;
    out.push(...pickForSubTopic(ctx, t.id, Math.min(2, n - out.length), used, rng, { allowPassages: false }));
  }
  return { questions: out, toppedUp: true };
}

function quickGeneratedMix(ctx: PlanContext, n: number, used: Set<string>, rng: Rng): Question[] {
  const stage = ctx.data.settings.stage;
  const eligible = ALL_GENERATORS.filter((g) => g.minStage <= stage);
  const nvr = eligible.filter((g) => g.subject === 'nvr');
  const quick = eligible.filter((g) => g.subject !== 'nvr' && g.targetSeconds <= 45);
  const out: Question[] = [];
  for (let i = 0; i < n; i++) {
    const def = i % 2 === 0 ? rng.pick(nvr) : rng.pick(quick);
    const skill = ctx.mastery.get(def.subTopic);
    const q = runGenerator(def, rng.int(1, 2 ** 30), difficultyFor(stage, skill));
    if (used.has(q.id)) continue;
    used.add(q.id);
    out.push(q);
  }
  return rng.shuffle(out);
}

export interface FocusChoice {
  subTopic: SubTopicId;
  reason: 'assignment' | 'weak-spot' | 'rotation';
  assignmentIds: string[];
}

export function chooseFocus(ctx: PlanContext, date: string): FocusChoice {
  const stage = ctx.data.settings.stage;
  const assignments = ctx.data.assignments.filter((a) => !a.consumed && a.forDate <= date);
  if (assignments.length) {
    return { subTopic: assignments[0].subTopic, reason: 'assignment', assignmentIds: assignments.filter((a) => a.subTopic === assignments[0].subTopic).map((a) => a.id) };
  }
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  const subject: Subject = WEEKLY_ROTATION[weekday];
  // Alternate: weak spot on even days of the month, curriculum rotation otherwise (so new ground keeps opening up).
  const weak = rankWeakSpots(ctx.mastery).filter((s) => (subTopicDef(s.subTopic)?.minStage ?? 1) <= stage);
  const practisedToday = new Set(ctx.data.attempts.filter((a) => dateKey(a.timestamp) === date).map((a) => a.subTopic));
  if (weak.length && (d % 2 === 0 || weak[0].tier === 'focus')) {
    const pick = weak.find((w) => !practisedToday.has(w.subTopic)) ?? weak[0];
    return { subTopic: pick.subTopic, reason: 'weak-spot', assignmentIds: [] };
  }
  const topics = subTopicsFor(subject, stage);
  const ranked = [...topics].sort((a, b) => {
    const ma = ctx.mastery.get(a.id);
    const mb = ctx.mastery.get(b.id);
    const ka = ma?.tier === 'new' ? -1 : ma?.lastPractised ?? 0;
    const kb = mb?.tier === 'new' ? -1 : mb?.lastPractised ?? 0;
    return ka - kb;
  });
  return { subTopic: (ranked[0] ?? SUB_TOPICS[0]).id, reason: 'rotation', assignmentIds: [] };
}

const scaleCount = (base: number, minutes: number, lo: number, hi: number) => clamp(Math.round((base * minutes) / 30), lo, hi);

export function buildDailyPlan(ctx: PlanContext): DailyPlan {
  const now = ctx.now ?? Date.now();
  const date = dateKey(now);
  const rng = createRng(ctx.seed ?? randomSeed());
  const minutes = ctx.data.settings.dailyMinutes;
  const used = new Set<string>();

  // Block 1: warm-up from the Mistake Vault
  const warmCount = scaleCount(5, minutes, 3, 6);
  const due = dueVaultItems(ctx.data.vault, now).slice(0, warmCount);
  const warm: Question[] = due.map((v) => v.question);
  warm.forEach((q) => used.add(q.id));
  if (warm.length < warmCount) {
    const practised = [...ctx.mastery.values()].filter((m) => m.tier === 'strong' || m.tier === 'developing');
    const pool = practised.length ? practised.map((p) => p.subTopic) : ['maths.arithmetic', 'vr.number-series', 'nvr.sequences', 'maths.fdp', 'vr.letter-series'];
    let guard = 0;
    while (warm.length < warmCount && guard++ < 20) {
      const st = rng.pick(pool);
      const q = generateFor(st, ctx.data.settings.stage, 1, rng.int(1, 2 ** 30)) ?? pickForSubTopic(ctx, st, 1, used, rng, { allowPassages: false })[0];
      if (q && !used.has(q.id)) {
        used.add(q.id);
        warm.push(q);
      }
    }
  }

  // Block 2: core skill focus
  const focus = chooseFocus(ctx, date);
  const focusCount = scaleCount(9, minutes, 5, 14);
  const { questions: focusQs, toppedUp } = pickWithTopUp(ctx, focus.subTopic, focusCount, used, rng);

  // Block 3: mixed GL sprint
  const sprintCount = scaleCount(8, minutes, 4, 12);
  const sprint = quickGeneratedMix(ctx, sprintCount, used, rng);

  const blocks: PlanBlock[] = [
    { kind: 'warmup', title: 'Warm-Up & Spaced Review', minutes: Math.round((minutes * 5) / 30), questions: warm, subtitle: due.length ? `${due.length} from your Mistake Vault` : 'Quick-fire starters' },
    {
      kind: 'focus',
      title: `Core Skill: ${subTopicLabel(focus.subTopic)}`,
      minutes: Math.round((minutes * 15) / 30),
      questions: focusQs,
      focusSubTopic: focus.subTopic,
      subtitle:
        (focus.reason === 'assignment' ? 'Chosen by your parent' : focus.reason === 'weak-spot' ? 'Levelling up a tricky skill' : 'Exploring the next part of the map') +
        (toppedUp ? ', plus related practice' : ''),
    },
    { kind: 'sprint', title: 'Mixed GL Sprint', minutes: Math.round((minutes * 10) / 30), questions: sprint, subtitle: 'Shapes, words and numbers' },
  ];
  return finalise({
    id: uid('plan'),
    date,
    blocks,
    createdAt: now,
    title: "Today's Mission",
    kind: 'daily',
    timed: ctx.data.settings.stage === 3,
    assignmentIds: focus.assignmentIds,
    passages: [],
  }, ctx);
}

function finalise(plan: DailyPlan, ctx: PlanContext): DailyPlan {
  const ids = new Set(plan.blocks.flatMap((b) => b.questions.map((q) => q.passageId).filter(Boolean)) as string[]);
  return { ...plan, passages: ctx.passages.filter((p) => ids.has(p.id)) };
}

export function buildDrill(ctx: PlanContext, subTopic: SubTopicId, count = 5): DailyPlan {
  const rng = createRng(ctx.seed ?? randomSeed());
  const used = new Set<string>();
  const { questions: qs, toppedUp } = pickWithTopUp(ctx, subTopic, count, used, rng);
  return finalise(
    {
      id: uid('drill'),
      date: dateKey(ctx.now ?? Date.now()),
      blocks: [{ kind: 'focus', title: `Mission: ${subTopicLabel(subTopic)}`, minutes: Math.max(3, count * 1.5), questions: qs, focusSubTopic: subTopic, subtitle: toppedUp ? 'Guided drill, plus related practice' : 'Guided drill' }],
      createdAt: Date.now(),
      title: `Mission: ${subTopicLabel(subTopic)}`,
      kind: 'drill',
      timed: false,
      passages: [],
    },
    ctx,
  );
}

export function buildVaultReview(ctx: PlanContext): DailyPlan {
  const now = ctx.now ?? Date.now();
  const due = dueVaultItems(ctx.data.vault, now);
  const items = (due.length ? due : ctx.data.vault.filter((v) => !v.graduated)).slice(0, 10);
  return finalise(
    {
      id: uid('review'),
      date: dateKey(now),
      blocks: [{ kind: 'warmup', title: 'Mistake Vault Review', minutes: 5, questions: items.map((v) => v.question), subtitle: 'Turn mistakes into wins' }],
      createdAt: now,
      title: 'Mistake Vault Review',
      kind: 'review',
      timed: false,
      passages: [],
    },
    ctx,
  );
}

/** GL-style mock: mixed subjects, strict timing, answer-sheet mode. */
export function buildMock(ctx: PlanContext, size: 'full' | 'mini'): DailyPlan {
  const rng = createRng(ctx.seed ?? randomSeed());
  const used = new Set<string>();
  const stage = ctx.data.settings.stage;
  const perSubject = size === 'full' ? 12 : 4;
  const questions: Question[] = [];
  for (const subject of ['maths', 'english', 'vr', 'nvr'] as Subject[]) {
    const topics = rng.shuffle(subTopicsFor(subject, stage));
    const picked: Question[] = [];
    let i = 0;
    while (picked.length < perSubject && i < topics.length * 3) {
      const t = topics[i % topics.length];
      picked.push(...pickForSubTopic(ctx, t.id, 1, used, rng, { allowPassages: false }));
      i++;
    }
    questions.push(...picked.slice(0, perSubject));
  }
  const minutes = size === 'full' ? 50 : 15;
  return finalise(
    {
      id: uid('mock'),
      date: dateKey(ctx.now ?? Date.now()),
      blocks: [{ kind: 'sprint', title: size === 'full' ? 'Full GL Mock Paper' : 'Mini GL Mock', minutes, questions, subtitle: `${questions.length} questions · ${minutes} minutes` }],
      createdAt: Date.now(),
      title: size === 'full' ? 'Full GL Mock Paper' : 'Mini GL Mock',
      kind: 'mock',
      timed: true,
      timeLimitMinutes: minutes,
      passages: [],
    },
    ctx,
  );
}

/** Practise one source paper in order (e.g. an imported familiarisation pack). */
export function buildPaperPractice(ctx: PlanContext, paperId: string, name: string, timed: boolean): DailyPlan {
  const questions = ctx.bank.filter((q) => q.sourcePaperId === paperId);
  const minutes = Math.max(5, Math.round(questions.reduce((s, q) => s + q.targetSeconds, 0) / 60));
  return finalise(
    {
      id: uid('paper'),
      date: dateKey(ctx.now ?? Date.now()),
      blocks: [{ kind: 'focus', title: name, minutes, questions, subtitle: `${questions.length} questions` }],
      createdAt: Date.now(),
      title: name,
      kind: timed ? 'mock' : 'paper',
      timed,
      timeLimitMinutes: timed ? minutes : undefined,
      passages: [],
    },
    ctx,
  );
}

// =====================================================================================
// Home-screen focus areas (FSCE-style): quick mixed warm-up and one-area adventures.
// =====================================================================================

/** Pick n questions from a list of sub-topics, one topic at a time in rotation. */
function pickAcross(ctx: PlanContext, topics: SubTopicId[], n: number, used: Set<string>, rng: Rng, opts: { allowPassages?: boolean } = {}): Question[] {
  const out: Question[] = [];
  const order = rng.shuffle(topics);
  let guard = 0;
  while (out.length < n && guard++ < n * 4 && order.length) {
    const t = order[guard % order.length];
    out.push(...pickForSubTopic(ctx, t, 1, used, rng, { allowPassages: opts.allowPassages ?? false }));
  }
  return out.slice(0, n);
}

const stageTopics = (ctx: PlanContext, topics: SubTopicId[]) => topics.filter((t) => (subTopicDef(t)?.minStage ?? 1) <= ctx.data.settings.stage);

/** ⚡ 5-Min Mixed Warm-Up: a light blend across topics, Mistake Vault items due, and Word Vault flashbacks. */
export function buildWarmup(ctx: PlanContext): DailyPlan {
  const now = ctx.now ?? Date.now();
  const rng = createRng(ctx.seed ?? randomSeed());
  const used = new Set<string>();
  const questions: Question[] = [];
  const add = (qs: Question[]) => qs.forEach((q) => questions.length < 6 && questions.push(q));

  // Up to 2 Mistake Vault items that are due.
  const due = dueVaultItems(ctx.data.vault, now).slice(0, 2);
  due.forEach((v) => used.add(v.question.id));
  add(due.map((v) => v.question));

  const slots: SubTopicId[][] = [
    ['maths.arithmetic', 'maths.fdp', 'maths.place-value', 'maths.measurement'],
    ['english.spelling', 'english.grammar', 'english.punctuation', 'english.synonyms-antonyms', 'english.comp-vocab'],
    ['explorer.science', 'explorer.geography', 'explorer.history', 'explorer.sources'],
    ['maths.data', 'maths.geometry', 'maths.algebra'],
    ['english.cloze', 'english.synonyms-antonyms', 'english.grammar'],
    ['vr.letter-series', 'vr.number-series', 'nvr.sequences', 'vr.compound-words'],
  ];
  for (const slot of slots) {
    if (questions.length >= 6) break;
    const topics = stageTopics(ctx, slot);
    if (!topics.length) continue;
    add(pickAcross(ctx, topics, 1, used, rng));
  }

  // Word Vault flashbacks: due words first; otherwise occasionally resurface an older word.
  const words = ctx.data.words ?? [];
  let flash = words.filter((w) => w.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt).slice(0, 2);
  if (!flash.length && words.length && rng.chance(0.35)) {
    const older = words.filter((w) => !w.lastSeenAt || now - w.lastSeenAt > 2 * 86400000);
    if (older.length) flash = [rng.pick(older)];
  }

  return finalise(
    {
      id: uid('warm'),
      date: dateKey(now),
      blocks: [{ kind: 'warmup', title: '5-Min Mixed Warm-Up', minutes: 5, questions: rng.shuffle(questions), subtitle: due.length ? `A quick mix, including ${due.length} from your Mistake Vault` : 'A quick mix of numbers, words and discoveries' }],
      createdAt: now,
      title: '⚡ 5-Min Mixed Warm-Up',
      kind: 'warmup',
      area: 'warmup',
      flashbackWordIds: flash.map((w) => w.id),
      timed: false,
      passages: [],
    },
    ctx,
  );
}

/** 📖 / 🔤 / 🔢 / 🌍 One-area adventure: a focus trail (weakest or newest first) plus a mixed trail from the same area. */
export function buildAreaSession(ctx: PlanContext, area: AreaId, focusOverride?: SubTopicId): DailyPlan {
  const now = ctx.now ?? Date.now();
  const rng = createRng(ctx.seed ?? randomSeed());
  const used = new Set<string>();
  const def = areaDef(area);
  const topics = stageTopics(ctx, def.subTopics);
  const blocks: PlanBlock[] = [];

  if (area === 'reading') {
    // Read one or two passages and answer their questions together.
    const seen = new Set(ctx.data.attempts.map((a) => a.questionId));
    const stage = ctx.data.settings.stage;
    const groups = ctx.passages
      .map((p) => ({ p, qs: ctx.bank.filter((q) => q.passageId === p.id && q.minStage <= stage && topics.includes(q.subTopic)) }))
      .filter((g) => g.qs.length >= 3)
      .map((g) => ({ ...g, fresh: g.qs.filter((q) => !seen.has(q.id)).length, r: rng.next() }))
      .sort((a, b) => b.fresh - a.fresh || a.r - b.r);
    const passageQs: Question[] = [];
    for (const g of groups) {
      if (passageQs.length >= 6) break;
      const ordered = [...g.qs].sort((a, b) => a.id.localeCompare(b.id)).slice(0, 8);
      ordered.forEach((q) => used.add(q.id));
      passageQs.push(...ordered);
    }
    if (passageQs.length) blocks.push({ kind: 'focus', title: 'Read & Detect', minutes: 9, questions: passageQs, subtitle: 'Read the story, then hunt for evidence, feelings and clues about what comes next' });
    const extra = pickAcross(ctx, topics, 3, used, rng);
    if (extra.length) blocks.push({ kind: 'sprint', title: 'Quick Clue Hunt', minutes: 3, questions: extra, subtitle: 'A few short reading-detective questions' });
  } else {
    const focus = focusOverride ?? suggestTrail(area, ctx.mastery, ctx.data.settings.stage) ?? topics[0];
    const focusQs = pickForSubTopic(ctx, focus, 5, used, rng, { allowPassages: false });
    if (focusQs.length < 5) focusQs.push(...pickAcross(ctx, topics.filter((t) => t !== focus), 5 - focusQs.length, used, rng));
    const m = ctx.mastery.get(focus);
    blocks.push({
      kind: 'focus',
      title: `Focus Trail: ${subTopicLabel(focus)}`,
      minutes: Math.round(def.minutes * 0.55),
      questions: focusQs,
      focusSubTopic: focus,
      subtitle: !m || m.tier === 'new' ? 'A brand-new trail to explore' : m.tier === 'focus' ? 'Levelling up a tricky trail, with clues to help' : 'Making a good skill even stronger',
    });
    const mix = pickAcross(ctx, topics.filter((t) => t !== focus), 4, used, rng);
    if (mix.length) blocks.push({ kind: 'sprint', title: `${def.emoji} Trail Mix`, minutes: Math.round(def.minutes * 0.45), questions: mix, subtitle: 'One question from each of the other trails' });
  }

  return finalise(
    {
      id: uid('area'),
      date: dateKey(now),
      blocks,
      createdAt: now,
      title: `${def.emoji} ${def.name}`,
      kind: 'topic',
      area,
      timed: false,
      passages: [],
    },
    ctx,
  );
}
