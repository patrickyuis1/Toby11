import type { AttemptRecord, SkillMastery, SubTopicId } from '../types';
import { SUB_TOPICS, subTopicDef, subTopicLabel, subjectDef } from '../curriculum/taxonomy';
import { rankWeakSpots, TIER_LABEL } from './mastery';
import { dateKey, pct } from '../lib/util';

export interface KidMission {
  subTopic: SubTopicId;
  headline: string;
  detail: string;
  kind: 'fix' | 'explore' | 'level-up';
}

/** The child's next 10-minute mission, phrased encouragingly with concrete evidence. */
export function kidMission(mastery: Map<SubTopicId, SkillMastery>, attempts: AttemptRecord[], stage: number): KidMission {
  const weak = rankWeakSpots(mastery);
  if (weak.length) {
    const w = weak[0];
    const list = attempts.filter((a) => a.subTopic === w.subTopic);
    const lastDay = dateKey(list[list.length - 1].timestamp);
    const day = list.filter((a) => dateKey(a.timestamp) === lastDay);
    const missed = day.filter((a) => !a.isCorrect).length;
    const today = dateKey();
    const when = lastDay === today ? 'today' : lastDay === dateKey(Date.now() - 86400000) ? 'yesterday' : 'last time';
    const label = subTopicLabel(w.subTopic);
    const subj = subjectDef(w.subject).short;
    return {
      subTopic: w.subTopic,
      kind: 'fix',
      headline: `Let's unlock ${subj} ${label}`,
      detail: missed > 0 ? `You missed ${missed} of ${day.length} ${when}. A 5-question guided drill will help it click.` : `You're getting there! 5 guided questions will make it stronger.`,
    };
  }
  const fresh = SUB_TOPICS.filter((t) => t.minStage <= stage && (mastery.get(t.id)?.tier ?? 'new') === 'new');
  if (fresh.length) {
    const t = fresh[0];
    return { subTopic: t.id, kind: 'explore', headline: `Explore a new trail: ${t.label}`, detail: `A brand-new part of ${subjectDef(t.subject).kidName}. 5 questions with clues to help.` };
  }
  const developing = [...mastery.values()].filter((m) => m.tier === 'developing').sort((a, b) => a.score - b.score);
  const t = developing[0] ?? [...mastery.values()][0];
  return { subTopic: t.subTopic, kind: 'level-up', headline: `Level up: ${subTopicLabel(t.subTopic)}`, detail: 'Push this skill to Strong with a 5-question challenge.' };
}

export type Diagnosis = 'speed' | 'hint-reliance' | 'rushing' | 'hesitation' | 'concept-gap' | 'slipping' | 'consolidate';

export interface CoachingCard {
  subTopic: SubTopicId;
  title: string;
  tier: SkillMastery['tier'];
  diagnosis: Diagnosis;
  why: string;
  action: string;
  offlineTip: string;
  evidence: string;
  priority: number;
}

export function diagnose(m: SkillMastery, attempts: AttemptRecord[]): { diagnosis: Diagnosis; why: string; action: string } {
  const list = attempts.filter((a) => a.subTopic === m.subTopic).slice(-20);
  const wrong = list.filter((a) => !a.isCorrect);
  const rushed = wrong.filter((a) => a.targetSeconds && a.timeSpentSeconds < a.targetSeconds * 0.35).length;
  const slip = subTopicDef(m.subTopic)?.commonSlip ?? 'a recurring misunderstanding';

  if (m.untimedAccuracy !== null && m.timedAccuracy !== null && m.untimedAccuracy >= 0.7 && m.timedAccuracy <= m.untimedAccuracy - 0.2) {
    return {
      diagnosis: 'speed',
      why: `High accuracy when untimed (${pct(m.untimedAccuracy)}) but it drops under pace (${pct(m.timedAccuracy)}). The method is there; fluency isn't yet.`,
      action: 'Queue 2 guided untimed drills this week before adding speed, then one gently-timed set at the weekend.',
    };
  }
  if (wrong.length >= 3 && rushed / wrong.length >= 0.5) {
    return {
      diagnosis: 'rushing',
      why: `${rushed} of ${wrong.length} recent mistakes were answered in under a third of the expected time, which suggests guessing or skipping the checking step.`,
      action: 'Practise a "read every option before tapping" routine: 5 untimed questions where he says why each wrong option is wrong.',
    };
  }
  if (m.hintRate >= 0.4 && m.accuracy >= 0.6) {
    return {
      diagnosis: 'hint-reliance',
      why: `Correct ${pct(m.accuracy)} of the time, but clues were used on ${pct(m.hintRate)} of questions. Understanding is building but not yet independent.`,
      action: 'Assign a 5-question drill and encourage a full attempt before opening "Show Clue". Praise independent tries, even wrong ones.',
    };
  }
  if (m.avgTimeRatio >= 1.8 && m.accuracy >= 0.65) {
    return {
      diagnosis: 'hesitation',
      why: `Mostly right, but taking about ${m.avgTimeRatio.toFixed(1)}× the target time. Confidence, not knowledge, is the gap.`,
      action: 'Short, frequent 5-question drills (2–3 times this week) to build automatic recall. Keep them untimed in Stage 1.',
    };
  }
  if (m.trend === 'down' && m.accuracy >= 0.5) {
    return {
      diagnosis: 'slipping',
      why: 'Accuracy this week is lower than in earlier weeks: the topic may be fading without review.',
      action: "Add it to tomorrow's burst and let the Mistake Vault bring back the missed items over the next fortnight.",
    };
  }
  if (m.accuracy < 0.5) {
    return {
      diagnosis: 'concept-gap',
      why: `Only ${pct(m.accuracy)} correct across ${list.length} recent questions. The likely cause is ${slip}.`,
      action: 'Sit together for one guided drill and talk through the worked answers aloud, then queue 2 more drills on separate days.',
    };
  }
  return {
    diagnosis: 'consolidate',
    why: `Solid progress (${pct(m.accuracy)} correct) but not yet secure. The usual stumbling block here is ${slip}.`,
    action: "One more focused 15-minute block this week will move it towards Strong.",
  };
}

export function coachingCards(mastery: Map<SubTopicId, SkillMastery>, attempts: AttemptRecord[], limit = 6): CoachingCard[] {
  return rankWeakSpots(mastery)
    .slice(0, limit)
    .map((m, i) => {
      const d = diagnose(m, attempts);
      const def = subTopicDef(m.subTopic);
      return {
        subTopic: m.subTopic,
        title: `${subjectDef(m.subject).short} — ${subTopicLabel(m.subTopic)}`,
        tier: m.tier,
        diagnosis: d.diagnosis,
        why: d.why,
        action: d.action,
        offlineTip: def?.offlineTip ?? '',
        evidence: `${TIER_LABEL[m.tier]} · score ${m.score} · ${m.correct}/${m.attempts} correct overall`,
        priority: i + 1,
      };
    });
}

export const DIAGNOSIS_LABEL: Record<Diagnosis, string> = {
  speed: 'Accurate untimed, slips under pace',
  'hint-reliance': 'Relies on clues',
  rushing: 'Rushing answers',
  hesitation: 'Right but slow',
  'concept-gap': 'Concept gap',
  slipping: 'Slipping back',
  consolidate: 'Needs consolidation',
};
