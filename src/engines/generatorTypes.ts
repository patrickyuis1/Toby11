import type { AnswerOption, Difficulty, Question, Stage, Subject, SubTopicId } from '../types';
import { createRng, placeAnswer, type Rng } from '../lib/util';

export interface GeneratedCore {
  prompt: string;
  visual?: Question['visual'];
  table?: Question['table'];
  correct: AnswerOption;
  distractors: AnswerOption[];
  clue: string;
  workedSolution: string[];
  questionType?: string;
  targetSeconds?: number;
  passageId?: string;
}

export interface GeneratorDef {
  key: string;
  subject: Subject;
  subTopic: SubTopicId;
  questionType: string;
  minStage: Stage;
  targetSeconds: number;
  /** Must throw (or return null) when it cannot produce a fully valid question for this seed. */
  make: (rng: Rng, difficulty: Difficulty) => GeneratedCore | null;
  /** Equality key for options so distractors are always distinct from the answer and each other. */
  optionKey: (o: AnswerOption) => string;
}

export class GenerationError extends Error {}

export const textOpt = (text: string | number): AnswerOption => ({ kind: 'text', text: String(text) });

export const textKey = (o: AnswerOption) => (o.kind === 'text' ? o.text.trim().toLowerCase() : JSON.stringify(o));

/**
 * Runs a generator deterministically. If a seed cannot yield a valid item the seed is nudged
 * (deterministically), so the same (key, seed, difficulty) always produces the same question.
 */
export function runGenerator(def: GeneratorDef, seed: number, difficulty: Difficulty): Question {
  for (let attempt = 0; attempt < 40; attempt++) {
    const s = (seed + attempt * 7919) >>> 0;
    const rng = createRng(s);
    let core: GeneratedCore | null = null;
    try {
      core = def.make(rng, difficulty);
    } catch (err) {
      if (err instanceof GenerationError) continue;
      throw err;
    }
    if (!core) continue;
    const seen = new Set([def.optionKey(core.correct)]);
    const distractors: AnswerOption[] = [];
    for (const d of core.distractors) {
      const k = def.optionKey(d);
      if (seen.has(k)) continue;
      seen.add(k);
      distractors.push(d);
      if (distractors.length === 4) break;
    }
    if (distractors.length < 4) continue;
    const { options, answerIndex } = placeAnswer(rng, core.correct, distractors);
    return {
      id: `gen:${def.key}:${seed}:${difficulty}`,
      subject: def.subject,
      subTopic: def.subTopic,
      questionType: core.questionType ?? def.questionType,
      difficulty,
      minStage: def.minStage,
      prompt: core.prompt,
      visual: core.visual,
      table: core.table,
      passageId: core.passageId,
      options,
      answerIndex,
      clue: core.clue,
      workedSolution: core.workedSolution,
      sourcePaperId: 'generated',
      origin: 'generated',
      targetSeconds: core.targetSeconds ?? def.targetSeconds,
      generator: { key: def.key, seed },
    };
  }
  throw new Error(`Generator ${def.key} could not build a valid question for seed ${seed}`);
}
