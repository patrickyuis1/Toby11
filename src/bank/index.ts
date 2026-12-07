import type { Difficulty, PaperSource, Passage, Question, Stage, SubTopicId } from '../types';
import { MATHS_GENERATORS } from '../engines/maths/generators';
import { NVR_GENERATORS } from '../engines/nvr/generators';
import { VR_GENERATORS } from '../engines/vr/generators';
import { ENGLISH_GENERATORS } from '../engines/english/generators';
import { EXPLORER_GENERATORS } from '../engines/explorer/generators';
import { runGenerator, type GeneratorDef } from '../engines/generatorTypes';
import { STARTER_NVR_SEEDS, STARTER_PAPER_ID, STARTER_PASSAGES, STARTER_TEXT_QUESTIONS } from './starter';
import { EXTRA_PASSAGES, EXTRA_TEXT_QUESTIONS } from './starterExtra';
import { randomSeed } from '../lib/util';

export const ALL_GENERATORS: GeneratorDef[] = [...MATHS_GENERATORS, ...VR_GENERATORS, ...NVR_GENERATORS, ...ENGLISH_GENERATORS, ...EXPLORER_GENERATORS];
const genByKey = new Map(ALL_GENERATORS.map((g) => [g.key, g]));

export const generatorsFor = (subTopic: SubTopicId, stage: Stage): GeneratorDef[] =>
  ALL_GENERATORS.filter((g) => g.subTopic === subTopic && g.minStage <= stage);

export function generate(key: string, seed: number, difficulty: Difficulty): Question {
  const def = genByKey.get(key);
  if (!def) throw new Error(`Unknown generator ${key}`);
  return runGenerator(def, seed, difficulty);
}

export function generateFor(subTopic: SubTopicId, stage: Stage, difficulty: Difficulty, seed = randomSeed()): Question | null {
  const defs = generatorsFor(subTopic, stage);
  if (!defs.length) return null;
  const def = defs[seed % defs.length];
  return runGenerator(def, seed, difficulty);
}

/** Rebuild a generated question from its id (gen:key:seed:difficulty). */
export function regenerateFromId(id: string): Question | null {
  const m = /^gen:(.+):(\d+):([123])$/.exec(id);
  if (!m) return null;
  try {
    return generate(m[1], Number(m[2]), Number(m[3]) as Difficulty);
  } catch {
    return null;
  }
}

export const STARTER_NVR_QUESTIONS: Question[] = STARTER_NVR_SEEDS.map((s, i) => {
  const q = generate(s.key, s.seed, s.d);
  return { ...q, id: `starter:nvr${String(i + 1).padStart(2, '0')}`, sourcePaperId: STARTER_PAPER_ID, origin: 'starter' as const };
});

export const STARTER_QUESTIONS: Question[] = [...STARTER_TEXT_QUESTIONS, ...EXTRA_TEXT_QUESTIONS, ...STARTER_NVR_QUESTIONS];

export const BUILT_IN_PAPERS: PaperSource[] = [
  {
    id: STARTER_PAPER_ID,
    name: 'Toby Starter Pack (GL-style)',
    kind: 'built-in',
    description: `${STARTER_QUESTIONS.length} original questions across Maths, English, VR, NVR and the KS2 Explorer Challenge.`,
    createdAt: 0,
  },
  {
    id: 'generated',
    name: 'Endless Practice (generated)',
    kind: 'generated',
    description: 'Procedural Maths, English, VR, Explorer (maps, tables, timelines) and SVG NVR puzzles. Never runs dry.',
    createdAt: 0,
  },
];

export const BUILT_IN_PASSAGES: Passage[] = [...STARTER_PASSAGES, ...EXTRA_PASSAGES];
