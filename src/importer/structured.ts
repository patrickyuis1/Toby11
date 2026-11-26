import type { Difficulty, Subject } from '../types';
import { isValidSubTopic } from '../curriculum/taxonomy';
import { makeDraft, parseAnswerToken, SUBJECT_IDS, type ImportDraft, type ImportResult, type PassageDraft } from './drafts';

// ------------------------------------------------------------------ Templates
export const JSON_TEMPLATE = JSON.stringify(
  {
    paper: { name: 'GL Familiarisation Pack 1' },
    passages: [{ id: 'p1', title: 'The Old Mill', text: 'Paste the reading passage here…' }],
    questions: [
      {
        subject: 'english',
        subTopic: 'english.comp-literal',
        passageId: 'p1',
        prompt: 'What was the mill used for?',
        options: ['grinding corn', 'making paper', 'storing hay', 'weaving cloth', 'pumping water'],
        answer: 'A',
        difficulty: 1,
        clue: 'Look at the first paragraph.',
        explanation: ['The first paragraph says the mill ground corn into flour.'],
      },
      {
        subject: 'maths',
        subTopic: 'maths.arithmetic',
        prompt: 'What is 27 × 4?',
        options: ['98', '108', '118', '88', '104'],
        answer: 'B',
        difficulty: 1,
        clue: 'Do 20 × 4 and 7 × 4.',
        explanation: ['20 × 4 = 80', '7 × 4 = 28', '80 + 28 = 108'],
      },
    ],
  },
  null,
  2,
);

export const CSV_HEADERS = ['subject', 'subTopic', 'prompt', 'optionA', 'optionB', 'optionC', 'optionD', 'optionE', 'answer', 'difficulty', 'clue', 'explanation', 'passageTitle', 'passageText'];

export const CSV_TEMPLATE =
  CSV_HEADERS.join(',') +
  '\n' +
  [
    ['maths', 'maths.fdp', 'What is 3/4 of 20?', '5', '15', '12', '16', '10', 'B', '1', 'Find one quarter first.', 'One quarter of 20 is 5.|Three quarters is 3 × 5 = 15.', '', ''],
    ['vr', 'vr.word-connections', 'Bird is to nest as bee is to…', 'honey', 'hive', 'flower', 'sting', 'wing', 'B', '1', 'Where does a bird live?', 'A bird lives in a nest.|A bee lives in a hive.', '', ''],
  ]
    .map((r) => r.map(csvCell).join(','))
    .join('\n') +
  '\n';

function csvCell(v: string) {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

// ------------------------------------------------------------------ CSV parser (RFC 4180)
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const asSubject = (v: unknown): Subject | undefined => {
  const s = String(v ?? '').trim().toLowerCase();
  const alias: Record<string, Subject> = { mathematics: 'maths', math: 'maths', 'verbal reasoning': 'vr', 'non-verbal reasoning': 'nvr', 'non verbal reasoning': 'nvr', nonverbal: 'nvr' };
  const r = (alias[s] ?? s) as Subject;
  return SUBJECT_IDS.includes(r) ? r : undefined;
};
const asDifficulty = (v: unknown): Difficulty => {
  const n = Number(v);
  return n === 1 || n === 2 || n === 3 ? n : 2;
};

export function parseCsvImport(text: string): ImportResult {
  const rows = parseCsv(text);
  const errors: string[] = [];
  if (!rows.length) return { drafts: [], passages: [], errors: ['The file is empty.'] };
  const header = rows[0].map((h) => h.trim());
  const col = (name: string) => header.findIndex((h) => h.toLowerCase() === name.toLowerCase());
  for (const required of ['prompt', 'optionA', 'optionB', 'answer']) if (col(required) < 0) errors.push(`Missing column "${required}". Download the template to see the expected headings.`);
  if (errors.length) return { drafts: [], passages: [], errors };
  const passages: PassageDraft[] = [];
  const drafts: ImportDraft[] = rows.slice(1).map((r, i) => {
    const get = (name: string) => (col(name) >= 0 ? (r[col(name)] ?? '').trim() : '');
    const options = ['optionA', 'optionB', 'optionC', 'optionD', 'optionE'].map(get).filter(Boolean);
    let passageKey: string | undefined;
    const pt = get('passageText');
    if (pt) {
      const existing = passages.find((p) => p.text === pt);
      if (existing) passageKey = existing.key;
      else {
        passageKey = `p${passages.length + 1}`;
        passages.push({ key: passageKey, title: get('passageTitle') || `Passage ${passages.length + 1}`, text: pt });
      }
    }
    const st = get('subTopic');
    const d = makeDraft({
      number: i + 1,
      prompt: get('prompt'),
      options,
      answer: parseAnswerToken(get('answer'), options),
      subject: asSubject(get('subject')),
      subTopic: isValidSubTopic(st) ? st : undefined,
      difficulty: asDifficulty(get('difficulty')),
      clue: get('clue'),
      explanation: get('explanation').split('|').join('\n'),
      passageKey,
    } as Partial<ImportDraft> & { prompt: string; options: string[] });
    return d;
  });
  return { drafts, passages, errors };
}

interface JsonQuestion {
  subject?: string;
  subTopic?: string;
  prompt?: string;
  question?: string;
  options?: unknown[];
  answer?: unknown;
  difficulty?: unknown;
  clue?: string;
  explanation?: string | string[];
  passageId?: string;
}

export function parseJsonImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (e) {
    return { drafts: [], passages: [], errors: [`This is not valid JSON: ${(e as Error).message}`] };
  }
  const obj = (Array.isArray(raw) ? { questions: raw } : raw) as { paper?: { name?: string }; passages?: Array<{ id?: string; title?: string; text?: string }>; questions?: JsonQuestion[] };
  if (!obj || !Array.isArray(obj.questions)) return { drafts: [], passages: [], errors: ['Expected a "questions" array (or a top-level array of questions).'] };
  const errors: string[] = [];
  const passages: PassageDraft[] = (obj.passages ?? []).filter((p) => p && p.text).map((p, i) => ({ key: String(p.id ?? `p${i + 1}`), title: p.title ?? `Passage ${i + 1}`, text: String(p.text) }));
  const drafts = obj.questions.map((q, i) => {
    const options = (q.options ?? []).map((o) => String(o));
    if (!q.prompt && !q.question) errors.push(`Question ${i + 1}: missing "prompt".`);
    const st = String(q.subTopic ?? '');
    return makeDraft({
      number: i + 1,
      prompt: String(q.prompt ?? q.question ?? ''),
      options,
      answer: parseAnswerToken(q.answer, options),
      subject: asSubject(q.subject),
      subTopic: isValidSubTopic(st) ? st : undefined,
      difficulty: asDifficulty(q.difficulty),
      clue: q.clue ?? '',
      explanation: Array.isArray(q.explanation) ? q.explanation.join('\n') : (q.explanation ?? ''),
      passageKey: q.passageId && passages.some((p) => p.key === q.passageId) ? q.passageId : undefined,
    } as Partial<ImportDraft> & { prompt: string; options: string[] });
  });
  return { paperName: obj.paper?.name, drafts, passages, errors };
}
