import type { Subject } from '../types';
import { makeDraft, type ImportDraft, type ImportResult, type PassageDraft } from './drafts';

const NOISE = [
  /^page \d+/i,
  /please go on to the next page/i,
  /^please turn over/i,
  /^turn over/i,
  /^go on to the next page/i,
  /you should choose the best answer/i,
  /^please answer these questions/i,
  /mark its letter on your answer sheet/i,
  /^\s*stop\.?\s*$/i,
  /^end of (test|paper)/i,
  /^©|copyright/i,
];

const isNoise = (l: string) => NOISE.some((re) => re.test(l.trim()));

/** "12  What is…", "12. What is…", "Q12) What is…", "Question 12: What is…" */
const Q_START = /^\s*(?:q(?:uestion)?\s*)?(\d{1,3})\s*(?:[.):]\s*|\s{2,}|\s(?=[A-Z‘'"“(]))(.*)$/i;
/** "A winter", "A) winter", "(A) winter", "a. winter", and N for "no mistake" */
const OPT = /^\s*\(?([A-Ea-e]|N)\s*(?:[).:\]]\s*|\s+)(.+)$/;
const PASSAGE_MARKER = /^\s*read (this|the following|these) (passage|poem|extract|story|text)s? carefully/i;
const ANSWER_LINE = /^\s*(?:answer|ans|correct answer)\s*[:\-–]?\s*\(?([A-EN])\)?\b/i;
const PASSAGE_LINE_NO = /^\s*\d{1,3}\.?\s+(?=\S)/;

/** Parse an answer key such as "1. B  2. C  3) E" or "1 B, 2 C" (columns are fine). */
export function parseAnswerKey(text: string): Map<number, string> {
  const out = new Map<number, string>();
  const re = /(\d{1,3})\s*[.):\-–]?\s*\(?([A-EN])\)?(?![a-z])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.set(Number(m[1]), m[2].toUpperCase());
  return out;
}

const letterToIndex = (l: string, optionLetters: string[]) => {
  const i = optionLetters.indexOf(l.toUpperCase());
  return i >= 0 ? i : null;
};

interface Building {
  number: number;
  prompt: string[];
  options: string[];
  letters: string[];
  answerLetter?: string;
}

/**
 * Split pasted text (or text extracted from a PDF) into multiple-choice questions.
 * Questions must be numbered in order; options are lettered A–E (or N for "no mistake").
 * Text before the first question is treated as a reading passage.
 */
export function parseQuestionText(text: string, opts: { answerKey?: string; fallbackSubject?: Subject; passageTitle?: string } = {}): ImportResult {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .split('\n')
    .map((l) => l.replace(/\s+$/, ''))
    .filter((l) => l.trim() && !isNoise(l));

  const built: Building[] = [];
  const preamble: string[] = [];
  let cur: Building | null = null;
  let expected = 1;

  const startsQuestion = (l: string) => {
    const m = Q_START.exec(l);
    if (!m) return null;
    const n = Number(m[1]);
    // Accept the next number in sequence (or the first number we meet), so passage line numbers are ignored.
    if (n === expected || n === 1 || (built.length === 0 && n <= 3)) return { n, rest: m[2].trim() };
    return null;
  };

  for (const raw of lines) {
    const line = raw.trim();
    if (PASSAGE_MARKER.test(line) && built.every((b) => b.options.length < 2)) {
      // Everything so far was cover-page instructions; the passage starts here.
      preamble.length = 0;
      built.length = 0;
      cur = null;
      expected = 1;
      continue;
    }
    const q = startsQuestion(raw);
    if (q) {
      if (q.n === 1 && built.length) {
        // Numbering restarted. Earlier "questions" without options were cover-page instructions:
        // drop them and keep their text as part of the passage (passages often number their lines).
        const real = built.filter((b) => b.options.length >= 2);
        if (real.length === 0) {
          for (const b of built) preamble.push(...b.prompt.map((l) => l.replace(PASSAGE_LINE_NO, '').trim()));
          built.length = 0;
        }
      }
      cur = { number: q.n, prompt: q.rest ? [q.rest] : [], options: [], letters: [] };
      built.push(cur);
      expected = q.n + 1;
      continue;
    }
    if (!cur) {
      preamble.push(raw.replace(PASSAGE_LINE_NO, '').trim());
      continue;
    }
    const ans = ANSWER_LINE.exec(line);
    if (ans) {
      cur.answerLetter = ans[1].toUpperCase();
      continue;
    }
    const opt = OPT.exec(line);
    if (opt) {
      const letter = opt[1].toUpperCase();
      const nextLetter = 'ABCDE'[cur.options.length];
      if (letter === nextLetter || (letter === 'N' && cur.options.length >= 2)) {
        cur.options.push(opt[2].trim());
        cur.letters.push(letter);
        continue;
      }
    }
    // Inline options on one line: "A) cat  B) dog  C) hen"
    const inline = line.split(/\s+(?=\(?[A-E][).]\s)/);
    if (inline.length >= 3 && inline.every((p) => /^\(?[A-E][).]\s/.test(p.trim()))) {
      for (const part of inline) {
        const m = /^\(?([A-E])[).]\s+(.*)$/.exec(part.trim());
        if (m) {
          cur.options.push(m[2].trim());
          cur.letters.push(m[1]);
        }
      }
      continue;
    }
    if (cur.options.length) cur.options[cur.options.length - 1] += ' ' + line;
    else cur.prompt.push(line);
  }

  const key = opts.answerKey ? parseAnswerKey(opts.answerKey) : new Map<number, string>();
  const passageText = preamble.join('\n').replace(/\n(?=[a-z])/g, ' ').trim();
  const passages: PassageDraft[] = passageText.length > 200 ? [{ key: 'p1', title: opts.passageTitle || guessTitle(preamble), text: passageText }] : [];
  const errors: string[] = [];
  if (!built.length) errors.push('No numbered questions were found. Each question should start with its number (e.g. "1." or "1  What…") and options should start with A, B, C, D, E.');

  const drafts: ImportDraft[] = built.map((b) => {
    const letter = b.answerLetter ?? key.get(b.number);
    const prompt = b.prompt.join(' ').replace(/\s+/g, ' ').trim();
    const d = makeDraft({ number: b.number, prompt, options: b.options, answer: letter ? letterToIndex(letter, b.letters) : null, passageKey: passages.length && looksLikeComprehension(prompt) ? 'p1' : undefined }, opts.fallbackSubject);
    if (passages.length && d.passageKey && d.subject !== 'english') return { ...d, subject: 'english' as const, subTopic: 'english.comp-literal' };
    return d;
  });
  return { drafts, passages, errors };
}

function looksLikeComprehension(prompt: string) {
  return /\b(passage|line|lines|paragraph|author|text|story|poem|why|how did|what does .* mean|suggest)\b/i.test(prompt) || /‘|'|“|"/.test(prompt);
}

function guessTitle(preamble: string[]) {
  const t = preamble.find((l) => l.length > 3 && l.length < 60 && !/[.!?]$/.test(l));
  return t ?? 'Reading passage';
}
