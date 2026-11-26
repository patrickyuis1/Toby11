import type { AttemptRecord, MasteryTier, SkillMastery, SubTopicId, Trend } from '../types';
import { SUB_TOPICS } from '../curriculum/taxonomy';
import { DAY_MS } from '../lib/util';

export const TIER_LABEL: Record<MasteryTier, string> = {
  strong: 'Strong',
  developing: 'Developing',
  focus: 'Needs Focus',
  new: 'Not Yet Practised',
};

export const tierFromScore = (score: number): MasteryTier => (score >= 85 ? 'strong' : score >= 65 ? 'developing' : 'focus');

/**
 * Credit for one attempt, 0..1. A correct answer earns full credit only when it was
 * reached without the worked answer and without long hesitation.
 */
export function attemptCredit(a: AttemptRecord): number {
  if (!a.isCorrect) return 0;
  const hintFactor = a.hintsUsed === 0 ? 1 : a.hintsUsed === 1 ? 0.8 : 0.4;
  const ratio = a.targetSeconds > 0 ? a.timeSpentSeconds / a.targetSeconds : 1;
  const hesitation = ratio > 3 ? 0.8 : ratio > 2 ? 0.9 : 1;
  return hintFactor * hesitation;
}

const RECENT = 20;

function accuracy(list: AttemptRecord[]): number | null {
  if (list.length < 3) return null;
  return list.filter((a) => a.isCorrect).length / list.length;
}

export function computeSkill(subTopic: SubTopicId, all: AttemptRecord[], now = Date.now()): SkillMastery {
  const def = SUB_TOPICS.find((t) => t.id === subTopic);
  const subject = def?.subject ?? (subTopic.split('.')[0] as SkillMastery['subject']);
  const list = all.filter((a) => a.subTopic === subTopic);
  if (!list.length) {
    return { subTopic, subject, attempts: 0, correct: 0, accuracy: 0, score: 0, tier: 'new', trend: 'none', avgTimeRatio: 0, hintRate: 0, timedAccuracy: null, untimedAccuracy: null, lastPractised: null };
  }
  const recent = list.slice(-RECENT);
  let wSum = 0;
  let cSum = 0;
  recent.forEach((a, i) => {
    const w = Math.pow(0.9, recent.length - 1 - i);
    wSum += w;
    cSum += w * attemptCredit(a);
  });
  const score = Math.round((cSum / wSum) * 100);
  const correct = recent.filter((a) => a.isCorrect).length;
  const lastWeek = list.filter((a) => now - a.timestamp <= 7 * DAY_MS);
  const before = list.filter((a) => now - a.timestamp > 7 * DAY_MS && now - a.timestamp <= 28 * DAY_MS);
  const accNow = accuracy(lastWeek);
  const accBefore = accuracy(before);
  let trend: Trend = 'none';
  if (accNow !== null && accBefore !== null) trend = accNow - accBefore > 0.1 ? 'up' : accBefore - accNow > 0.1 ? 'down' : 'flat';
  else if (recent.length >= 6) {
    // fall back to first half vs second half of recent attempts
    const half = Math.floor(recent.length / 2);
    const a1 = recent.slice(0, half).filter((a) => a.isCorrect).length / half;
    const a2 = recent.slice(half).filter((a) => a.isCorrect).length / (recent.length - half);
    trend = a2 - a1 > 0.15 ? 'up' : a1 - a2 > 0.15 ? 'down' : 'flat';
  }
  const ratios = recent.map((a) => (a.targetSeconds ? a.timeSpentSeconds / a.targetSeconds : 1));
  return {
    subTopic,
    subject,
    attempts: list.length,
    correct: list.filter((a) => a.isCorrect).length,
    accuracy: correct / recent.length,
    score,
    tier: tierFromScore(score),
    trend,
    avgTimeRatio: ratios.reduce((x, y) => x + y, 0) / ratios.length,
    hintRate: recent.filter((a) => a.hintsUsed > 0).length / recent.length,
    timedAccuracy: accuracy(recent.filter((a) => a.timed)),
    untimedAccuracy: accuracy(recent.filter((a) => !a.timed)),
    lastPractised: list[list.length - 1].timestamp,
  };
}

export function computeMastery(attempts: AttemptRecord[], now = Date.now()): Map<SubTopicId, SkillMastery> {
  const map = new Map<SubTopicId, SkillMastery>();
  for (const t of SUB_TOPICS) map.set(t.id, computeSkill(t.id, attempts, now));
  // include imported sub-topics that are not in the tree (should not happen, but stay safe)
  for (const a of attempts) if (!map.has(a.subTopic)) map.set(a.subTopic, computeSkill(a.subTopic, attempts, now));
  return map;
}

/** Weak spots ranked by priority: low score first, with a nudge for falling trends and recency. */
export function rankWeakSpots(mastery: Map<SubTopicId, SkillMastery>, minAttempts = 3): SkillMastery[] {
  return [...mastery.values()]
    .filter((m) => m.attempts >= minAttempts && m.tier !== 'strong')
    .sort((a, b) => priority(a) - priority(b));
}

const priority = (m: SkillMastery) => m.score - (m.trend === 'down' ? 10 : 0) - (m.tier === 'focus' ? 15 : 0);

export function subjectSummary(mastery: Map<SubTopicId, SkillMastery>, subject: SkillMastery['subject']) {
  const list = [...mastery.values()].filter((m) => m.subject === subject);
  const practised = list.filter((m) => m.tier !== 'new');
  const avg = practised.length ? Math.round(practised.reduce((s, m) => s + m.score, 0) / practised.length) : 0;
  return {
    total: list.length,
    practised: practised.length,
    strong: list.filter((m) => m.tier === 'strong').length,
    average: avg,
  };
}
