import type { Difficulty, Passage, Question, Subject, SubTopicId } from '../types';
import { SUB_TOPICS, isValidSubTopic, subTopicsFor } from '../curriculum/taxonomy';
import { LETTERS, uid } from '../lib/util';

/** An editable, not-yet-saved question produced by any importer. */
export interface ImportDraft {
  key: string;
  number?: number;
  prompt: string;
  options: string[];
  answer: number | null;
  subject: Subject;
  subTopic: SubTopicId;
  difficulty: Difficulty;
  clue: string;
  explanation: string;
  passageKey?: string;
  include: boolean;
}

export interface PassageDraft {
  key: string;
  title: string;
  text: string;
}

export interface ImportResult {
  paperName?: string;
  drafts: ImportDraft[];
  passages: PassageDraft[];
  errors: string[];
}

export const SUBJECT_IDS: Subject[] = ['maths', 'english', 'vr', 'nvr', 'explorer'];

export const defaultSubTopic = (s: Subject): SubTopicId => subTopicsFor(s)[0].id;

/** Best-effort subject and sub-topic guess from the question wording. The parent confirms it in the preview. */
export function guessTopic(prompt: string, fallback: Subject = 'english'): { subject: Subject; subTopic: SubTopicId } {
  const p = prompt.toLowerCase();
  const rules: Array<[RegExp, SubTopicId]> = [
    [/\b(next|series|sequence)\b.*\b(letter|pair)s?\b|\b[A-Z]{2},\s*[A-Z]{2},/i, 'vr.letter-series'],
    [/\bnext number\b|\d+,\s*\d+,\s*\d+,\s*\d+/, 'vr.number-series'],
    [/is to .* as .* is to/, 'vr.word-connections'],
    [/hidden|hides a four-letter/, 'vr.hidden-word'],
    [/compound|join together|make a new word/, 'vr.compound-words'],
    [/opposite/, 'vr.opposite-meaning'],
    [/closest in meaning|most similar|same meaning|nearly the same/, 'english.synonyms-antonyms'],
    [/two odd ones|do not belong/, 'vr.two-odd-ones'],
    [/letters? (stand|for) numbers?|if [a-e] = \d/, 'vr.letters-for-numbers'],
    [/code/, 'vr.word-number-codes'],
    [/spel(t|led|ling)/, 'english.spelling'],
    [/punctuat|apostrophe|comma|inverted commas|speech marks/, 'english.punctuation'],
    [/adverb|adjective|noun|verb|tense|grammatical/, 'english.grammar'],
    [/fits? the gap|best completes|missing word/, 'english.cloze'],
    [/the word ".*" (means|most nearly)|in the passage.*means|meaning of/, 'english.comp-vocab'],
    [/why do you think|suggests|most likely|imply|infer/, 'english.comp-inference'],
    [/according to|in the (passage|text|story|poem)|which paragraph/, 'english.comp-literal'],
    [/angle|perimeter|area|triangle|rectangle|symmetry|coordinate|shape has/, 'maths.geometry'],
    [/fraction|decimal|percent|%|\d\/\d/, 'maths.fdp'],
    [/ratio|proportion|for every/, 'maths.ratio'],
    [/minutes|hours|kg|grams|litres|metres|cm|km|time/, 'maths.measurement'],
    [/\bmean\b|average|table|chart|graph|tally/, 'maths.data'],
    [/\bn\b ?=|missing number|\?\s*[×x+−-]|equation/, 'maths.algebra'],
    [/place value|digit|round(ed)? to/, 'maths.place-value'],
    [/[£$]|\d+\s*[×x÷+−-]\s*\d+|calculate|what is \d/, 'maths.arithmetic'],
  ];
  for (const [re, st] of rules) if (re.test(prompt) || re.test(p)) return { subject: st.split('.')[0] as Subject, subTopic: st };
  return { subject: fallback, subTopic: defaultSubTopic(fallback) };
}

export function parseAnswerToken(token: unknown, options: string[]): number | null {
  if (token === null || token === undefined || token === '') return null;
  if (typeof token === 'number' && Number.isInteger(token)) return token >= 0 && token < options.length ? token : null;
  const t = String(token).trim();
  const letter = /^\(?([A-Ea-e])\)?$/.exec(t);
  if (letter) {
    const i = LETTERS.indexOf(letter[1].toUpperCase() as (typeof LETTERS)[number]);
    return i < options.length ? i : null;
  }
  if (/^[1-5]$/.test(t)) {
    const i = Number(t) - 1;
    return i < options.length ? i : null;
  }
  const byText = options.findIndex((o) => o.trim().toLowerCase() === t.toLowerCase());
  return byText >= 0 ? byText : null;
}

export function draftProblems(d: ImportDraft): string[] {
  const out: string[] = [];
  if (!d.prompt.trim()) out.push('Missing question text');
  const opts = d.options.filter((o) => o.trim());
  if (opts.length < 2) out.push('Needs at least 2 options');
  if (opts.length > 5) out.push('GL questions have at most 5 options (A–E)');
  if (new Set(opts.map((o) => o.trim().toLowerCase())).size !== opts.length) out.push('Two options are identical');
  if (d.answer === null || d.answer < 0 || d.answer >= d.options.length || !d.options[d.answer]?.trim()) out.push('Choose the correct answer');
  if (!isValidSubTopic(d.subTopic)) out.push('Choose a sub-topic');
  return out;
}

export const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'paper';

export function draftsToQuestions(drafts: ImportDraft[], passages: PassageDraft[], paperId: string): { questions: Question[]; passages: Passage[] } {
  const passageIds = new Map(passages.map((p) => [p.key, `${paperId}:${p.key}`]));
  const questions = drafts
    .filter((d) => d.include && draftProblems(d).length === 0)
    .map((d, i): Question => {
      const options = d.options.map((o) => o.trim()).filter(Boolean);
      const answerText = d.options[d.answer!].trim();
      const steps = d.explanation
        .split(/\n+/)
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        id: `imp:${paperId}:${i + 1}:${uid('q').slice(-6)}`,
        subject: d.subject,
        subTopic: d.subTopic,
        questionType: SUB_TOPICS.find((t) => t.id === d.subTopic)?.label ?? 'Imported',
        difficulty: d.difficulty,
        minStage: 1,
        prompt: d.prompt.trim(),
        passageId: d.passageKey ? passageIds.get(d.passageKey) : undefined,
        options: options.map((text) => ({ kind: 'text', text })),
        answerIndex: options.indexOf(answerText),
        clue: d.clue.trim() || 'Read the question again slowly and cross out options that cannot be right.',
        workedSolution: steps.length ? steps : [`The correct answer is ${LETTERS[options.indexOf(answerText)]}: ${answerText}.`],
        sourcePaperId: paperId,
        origin: 'imported',
        targetSeconds: d.subject === 'english' && d.passageKey ? 45 : 40,
      };
    });
  const used = new Set(questions.map((q) => q.passageId));
  return {
    questions,
    passages: passages
      .map((p) => ({ id: passageIds.get(p.key)!, title: p.title || 'Reading passage', text: p.text, sourcePaperId: paperId }))
      .filter((p) => used.has(p.id)),
  };
}

export function makeDraft(partial: Partial<ImportDraft> & { prompt: string; options: string[] }, fallback: Subject = 'english'): ImportDraft {
  const guess = guessTopic(partial.prompt, fallback);
  const subject = partial.subject && SUBJECT_IDS.includes(partial.subject) ? partial.subject : guess.subject;
  const subTopic = partial.subTopic && isValidSubTopic(partial.subTopic) && partial.subTopic.startsWith(subject) ? partial.subTopic : subject === guess.subject ? guess.subTopic : defaultSubTopic(subject);
  return {
    key: uid('d'),
    answer: null,
    difficulty: 2,
    clue: '',
    explanation: '',
    include: true,
    ...partial,
    subject,
    subTopic,
  };
}
