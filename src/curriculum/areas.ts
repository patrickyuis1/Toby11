import type { AreaId, DayType, SubTopicId } from '../types';

export interface AreaDef {
  id: AreaId;
  emoji: string;
  name: string;
  /** One line for Toby on the home button. */
  blurb: string;
  /** One line for the parent. */
  parentBlurb: string;
  /** Sub-topics practised in this area (empty for the Book Log and the mixed warm-up). */
  subTopics: SubTopicId[];
  minutes: number;
  /** Tailwind classes for the big home button. */
  tone: { bg: string; ring: string; text: string; bar: string };
}

/** The six home-screen buttons, matched to the Trafford consortium (FSCE-style) focus areas. */
export const AREAS: AreaDef[] = [
  {
    id: 'warmup',
    emoji: '⚡',
    name: '5-Min Mixed Warm-Up',
    blurb: 'A quick mix to keep every skill sharp',
    parentBlurb: 'About 6 light questions across maths, words, reading and Explorer, plus Word Vault flashbacks and any Mistake Vault items due.',
    subTopics: [],
    minutes: 5,
    tone: { bg: 'bg-amber-50', ring: 'ring-amber-300', text: 'text-amber-800', bar: 'bg-amber-400' },
  },
  {
    id: 'reading',
    emoji: '📖',
    name: 'Reading & Inference',
    blurb: 'Stories, clues, feelings and what happens next',
    parentBlurb: 'Comprehension with a passage: finding evidence, inference and story prediction.',
    subTopics: ['english.comp-literal', 'english.comp-inference', 'english.comp-prediction', 'english.comp-vocab'],
    minutes: 12,
    tone: { bg: 'bg-emerald-50', ring: 'ring-emerald-300', text: 'text-emerald-800', bar: 'bg-emerald-500' },
  },
  {
    id: 'wordpower',
    emoji: '🔤',
    name: 'Word Power & Grammar',
    blurb: 'Cool words, spelling and super sentences',
    parentBlurb: 'Active vocabulary in context, spelling, punctuation and Year 5 KS2 grammar.',
    subTopics: ['english.comp-vocab', 'english.synonyms-antonyms', 'english.spelling', 'english.punctuation', 'english.grammar', 'english.cloze'],
    minutes: 10,
    tone: { bg: 'bg-sky-50', ring: 'ring-sky-300', text: 'text-sky-800', bar: 'bg-sky-500' },
  },
  {
    id: 'maths',
    emoji: '🔢',
    name: 'Maths Skills & Puzzles',
    blurb: 'Numbers, shapes, measures and puzzles',
    parentBlurb: 'Number, fractions/decimals/percentages, measurement, geometry, statistics and multi-step word problems.',
    subTopics: ['maths.place-value', 'maths.arithmetic', 'maths.fdp', 'maths.measurement', 'maths.geometry', 'maths.data', 'maths.algebra', 'maths.ratio'],
    minutes: 12,
    tone: { bg: 'bg-indigo-50', ring: 'ring-indigo-300', text: 'text-indigo-800', bar: 'bg-indigo-500' },
  },
  {
    id: 'explorer',
    emoji: '🌍',
    name: 'Explorer Challenge (KS2)',
    blurb: 'Science, maps and history mysteries',
    parentBlurb: 'Applying Year 5 KS2 science, geography and history to unfamiliar questions, tables, maps and sources.',
    subTopics: ['explorer.science', 'explorer.geography', 'explorer.history', 'explorer.sources'],
    minutes: 10,
    tone: { bg: 'bg-orange-50', ring: 'ring-orange-300', text: 'text-orange-800', bar: 'bg-orange-500' },
  },
  {
    id: 'booklog',
    emoji: '📚',
    name: 'Book Log',
    blurb: 'Tell me about your book (under 2 minutes!)',
    parentBlurb: 'Log a physical book session: reading time, one Word Detective word and one prediction or inference chat.',
    subTopics: [],
    minutes: 2,
    tone: { bg: 'bg-rose-50', ring: 'ring-rose-300', text: 'text-rose-800', bar: 'bg-rose-400' },
  },
];

export const areaDef = (id: AreaId): AreaDef => AREAS.find((a) => a.id === id) ?? AREAS[0];

/** Practice areas the app teaches (excludes the quick warm-up and the Book Log). */
export const LEARNING_AREAS: AreaId[] = ['reading', 'wordpower', 'maths', 'explorer'];

export const areaForSubTopic = (subTopic: SubTopicId): AreaId | null => {
  for (const id of ['reading', 'wordpower', 'maths', 'explorer'] as AreaId[]) if (areaDef(id).subTopics.includes(subTopic)) return id;
  return null;
};

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  warmup: '⚡ Warm-Up only',
  reading: '📖 Reading app day',
  wordpower: '🔤 Word Power app day',
  maths: '🔢 Maths app day',
  explorer: '🌍 Explorer app day',
  booklog: '📚 Book day',
  free: '🎯 Free choice',
  rest: '🌙 Rest day',
};

/** Default weekly pattern: alternating app days and physical-book days, with a free choice at the weekend. */
export const DEFAULT_WEEK_PLAN: DayType[] = ['free', 'maths', 'booklog', 'reading', 'booklog', 'wordpower', 'explorer'];
