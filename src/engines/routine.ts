// Routine, "Next Up" tracker and reading-stamina helpers.
// Everything here is phrased around what is *ready to explore*, never what is overdue.
import type { AppData, AreaId, BookLog, DayType, SkillMastery, SubTopicId, WordEntry } from '../types';
import { LEARNING_AREAS, areaDef } from '../curriculum/areas';
import { subTopicDef, subTopicLabel } from '../curriculum/taxonomy';
import { DAY_MS, addDays, dateKey } from '../lib/util';

/** Days between two yyyy-mm-dd keys (b − a). */
export function daysBetween(a: string, b: string): number {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS);
}

/** Every day with any practice: an app session or a Book Log. */
export function activeDays(data: AppData): string[] {
  const s = new Set<string>();
  for (const x of data.sessions) s.add(x.date);
  for (const b of data.bookLogs ?? []) s.add(b.date);
  return [...s].sort();
}

/** Number of times he came back after a break of 3 or more days. */
export function comebackCount(data: AppData): number {
  const days = activeDays(data);
  let n = 0;
  for (let i = 1; i < days.length; i++) if (daysBetween(days[i - 1], days[i]) >= 3) n++;
  return n;
}

/** If today is a "welcome back" day: last activity was 3+ days ago and nothing yet today. */
export function welcomeBack(data: AppData, today = dateKey()): { daysAway: number } | null {
  const days = activeDays(data);
  if (!days.length || days[days.length - 1] === today) return null;
  const gap = daysBetween(days[days.length - 1], today);
  return gap >= 3 ? { daysAway: gap } : null;
}

// ------------------------------------------------------------------ areas

/** When an area was last explored (ms), or null if never. */
export function areaLastVisited(data: AppData, area: AreaId): number | null {
  let last: number | null = null;
  const bump = (t: number) => {
    if (last === null || t > last) last = t;
  };
  if (area === 'booklog') {
    for (const b of data.bookLogs ?? []) bump(b.timestamp);
    return last;
  }
  for (const s of data.sessions) if (s.area === area || (area === 'warmup' && s.kind === 'warmup')) bump(s.finishedAt);
  if (area !== 'warmup') {
    const topics = new Set(areaDef(area).subTopics);
    // Back-compat: questions answered in older daily missions still count as having visited the area.
    for (let i = data.attempts.length - 1; i >= 0; i--) {
      const a = data.attempts[i];
      if (topics.has(a.subTopic)) {
        bump(a.timestamp);
        break;
      }
    }
  }
  return last;
}

export type AreaStatus = 'new' | 'fresh' | 'ready';

export interface NextUpItem {
  area: AreaId;
  status: AreaStatus;
  /** Friendly line, never "overdue". */
  note: string;
  /** Suggested trail inside the area. */
  trail?: SubTopicId;
  trailLabel?: string;
  /** 0..1: share of the area's trails that are Strong (visual progress). */
  progress: number;
  strong: number;
  total: number;
}

export function suggestTrail(area: AreaId, mastery: Map<SubTopicId, SkillMastery>, stage: number): SubTopicId | undefined {
  const topics = areaDef(area).subTopics.filter((t) => (subTopicDef(t)?.minStage ?? 1) <= stage);
  if (!topics.length) return undefined;
  const score = (t: SubTopicId) => {
    const m = mastery.get(t);
    if (!m || m.tier === 'new') return 50; // new trails are inviting
    if (m.tier === 'focus') return 0;
    if (m.tier === 'developing') return 30 + m.score / 10;
    return 100 + (m.lastPractised ? -m.lastPractised / 1e13 : 0);
  };
  return [...topics].sort((a, b) => score(a) - score(b))[0];
}

/** "Next Up" adventures: areas ready to explore first, freshly visited ones last. */
export function nextUp(data: AppData, mastery: Map<SubTopicId, SkillMastery>, today = dateKey()): NextUpItem[] {
  const stage = data.settings.stage;
  const items: NextUpItem[] = [...LEARNING_AREAS, 'booklog' as AreaId].map((area) => {
    const last = areaLastVisited(data, area);
    const days = last === null ? null : daysBetween(dateKey(last), today);
    const status: AreaStatus = days === null ? 'new' : days >= 3 ? 'ready' : 'fresh';
    const topics = areaDef(area).subTopics.filter((t) => (subTopicDef(t)?.minStage ?? 1) <= stage);
    const strong = topics.filter((t) => mastery.get(t)?.tier === 'strong').length;
    const trail = suggestTrail(area, mastery, stage);
    const note =
      area === 'booklog'
        ? status === 'fresh'
          ? 'Book chat logged recently. Nice reading!'
          : status === 'new'
            ? 'Start your reading adventure log!'
            : 'Your book is waiting for its next chapter'
        : status === 'new'
          ? 'A brand-new land to discover ✨'
          : status === 'fresh'
            ? days === 0
              ? 'Explored today ✅'
              : 'Explored recently ✅'
            : 'Ready to explore! 🧭';
    return { area, status, note, trail, trailLabel: trail ? subTopicLabel(trail) : undefined, progress: topics.length ? strong / topics.length : 0, strong, total: topics.length };
  });
  const rank = (i: NextUpItem) => {
    const last = areaLastVisited(data, i.area) ?? 0;
    return (i.status === 'fresh' ? 1e15 : 0) + last;
  };
  return items.sort((a, b) => rank(a) - rank(b));
}

// ------------------------------------------------------------------ alternating routine

export interface TodaySuggestion {
  type: DayType;
  reason: string;
  /** True once today's suggested activity has been done. */
  done: boolean;
}

function doneArea(data: AppData, area: AreaId, today: string): boolean {
  if (area === 'booklog') return (data.bookLogs ?? []).some((b) => b.date === today);
  if (area === 'warmup') return data.sessions.some((s) => s.date === today && s.kind === 'warmup');
  return data.sessions.some((s) => s.date === today && (s.area === area || (s.kind === 'daily' && s.questions > 0)));
}

/** Least recently explored learning area (Maths and Reading first on ties). */
function nextAppArea(data: AppData): AreaId {
  const order: AreaId[] = ['maths', 'reading', 'wordpower', 'explorer'];
  return [...order].sort((a, b) => (areaLastVisited(data, a) ?? -1) - (areaLastVisited(data, b) ?? -1))[0];
}

export function todaySuggestion(data: AppData, today = dateKey()): TodaySuggestion {
  const s = data.settings;
  const [y, m, d] = today.split('-').map(Number);
  const weekday = new Date(y, m - 1, d).getDay();
  let type: DayType;
  let reason: string;
  if (s.todayOverride && s.todayOverride.date === today) {
    type = s.todayOverride.type;
    reason = 'Chosen by your grown-up for today';
  } else if (s.routineMode === 'weekly') {
    type = s.weekPlan?.[weekday] ?? 'free';
    reason = 'From your weekly adventure plan';
  } else if (s.routineMode === 'free') {
    type = 'free';
    reason = 'Pick any adventure you like';
  } else {
    // Alternate: look at the most recent day before today.
    const before = activeDays(data).filter((x) => x < today);
    const last = before[before.length - 1];
    const hadApp = last ? data.sessions.some((x) => x.date === last && x.kind !== 'warmup') : false;
    const hadBook = last ? (data.bookLogs ?? []).some((x) => x.date === last) : false;
    if (hadApp && !hadBook) {
      type = 'booklog';
      reason = 'App adventure last time, so today is a Book Day';
    } else {
      type = nextAppArea(data);
      reason = last ? 'Book Day last time, so today is an App Day' : 'Let’s start with an App Day';
    }
  }
  const done = type === 'free' || type === 'rest' ? data.sessions.some((x) => x.date === today) || (data.bookLogs ?? []).some((b) => b.date === today) : doneArea(data, type, today);
  return { type, reason, done };
}

/** Last n days for the adventure footprints strip (oldest first). Each mark is an emoji for what was explored. */
export function footprints(data: AppData, n = 7, today = dateKey()): Array<{ date: string; marks: string[] }> {
  const out: Array<{ date: string; marks: string[] }> = [];
  for (let i = n - 1; i >= 0; i--) {
    const date = addDays(today, -i);
    const marks = new Set<string>();
    for (const s of data.sessions) {
      if (s.date !== date) continue;
      marks.add(s.area ? areaDef(s.area).emoji : s.kind === 'mock' ? '📝' : '🧭');
    }
    if ((data.bookLogs ?? []).some((b) => b.date === date)) marks.add('📚');
    out.push({ date, marks: [...marks] });
  }
  return out;
}

// ------------------------------------------------------------------ reading stamina

export const STAMINA_LEVELS: Array<{ minutes: number; name: string; emoji: string }> = [
  { minutes: 0, name: 'First Page', emoji: '🌱' },
  { minutes: 30, name: 'Page Turner', emoji: '📄' },
  { minutes: 90, name: 'Chapter Chaser', emoji: '📗' },
  { minutes: 180, name: 'Story Sprinter', emoji: '🏃' },
  { minutes: 300, name: 'Book Explorer', emoji: '🧭' },
  { minutes: 480, name: 'Reading Ranger', emoji: '🏕️' },
  { minutes: 720, name: 'Library Legend', emoji: '🏛️' },
  { minutes: 1000, name: 'Reading Marathoner', emoji: '🏅' },
  { minutes: 1500, name: 'Master of Stories', emoji: '👑' },
];

export const totalReadingMinutes = (data: AppData): number => (data.bookLogs ?? []).reduce((s, b) => s + b.minutes, 0);

export function staminaLevel(total: number) {
  let i = 0;
  while (i + 1 < STAMINA_LEVELS.length && total >= STAMINA_LEVELS[i + 1].minutes) i++;
  const cur = STAMINA_LEVELS[i];
  const next = STAMINA_LEVELS[i + 1];
  return {
    level: i + 1,
    ...cur,
    next: next ?? null,
    into: total - cur.minutes,
    need: next ? next.minutes - cur.minutes : 0,
    progress: next ? (total - cur.minutes) / (next.minutes - cur.minutes) : 1,
  };
}

export function readingThisWeek(data: AppData, today = dateKey()): { minutes: number; days: number } {
  const from = addDays(today, -6);
  const logs = (data.bookLogs ?? []).filter((b) => b.date >= from && b.date <= today);
  return { minutes: logs.reduce((s, b) => s + b.minutes, 0), days: new Set(logs.map((b) => b.date)).size };
}

// ------------------------------------------------------------------ Book Log detective prompts

export interface DetectivePrompt {
  id: string;
  kind: 'prediction' | 'inference';
  text: string;
  /** Sentence starter to help him answer out loud. */
  starter: string;
}

export const DETECTIVE_PROMPTS: DetectivePrompt[] = [
  { id: 'p1', kind: 'prediction', text: 'What happens next, and what’s your clue?', starter: 'I think … will happen because …' },
  { id: 'i1', kind: 'inference', text: 'How is a character feeling, without the author saying it? What gave it away?', starter: 'I think … feels … because they …' },
  { id: 'p2', kind: 'prediction', text: 'Will the main character get what they want? What makes you think so?', starter: 'I predict … because on page …' },
  { id: 'i2', kind: 'inference', text: 'Find something a character DID. What does it tell you about them?', starter: 'When … did …, it shows they are …' },
  { id: 'p3', kind: 'prediction', text: 'Which character will be important later? What’s your clue?', starter: 'I think … will matter because …' },
  { id: 'i3', kind: 'inference', text: 'What is the setting like? Which words make you feel that way?', starter: 'The place feels … because the author uses …' },
  { id: 'p4', kind: 'prediction', text: 'How do you think the book will end? Give one clue.', starter: 'I think it will end with … because …' },
  { id: 'i4', kind: 'inference', text: 'Why did a character do what they did? Look for hidden reasons.', starter: 'I think they did it because …' },
];

/** One rotating prompt per session: alternates prediction and inference and never repeats the last one. */
export function nextDetectivePrompt(logs: BookLog[]): DetectivePrompt {
  const withPrompt = logs.filter((l) => l.promptId);
  const last = withPrompt[withPrompt.length - 1];
  const kind = last?.promptKind === 'prediction' ? 'inference' : 'prediction';
  const pool = DETECTIVE_PROMPTS.filter((p) => p.kind === kind);
  const usedCount = withPrompt.filter((l) => l.promptKind === kind).length;
  return pool[usedCount % pool.length];
}

/** Earlier predictions for this book that have not been checked yet (oldest first). */
export function predictionsToCheck(logs: BookLog[], bookId: string): BookLog[] {
  return logs.filter((l) => l.bookId === bookId && l.promptKind === 'prediction' && !l.outcome);
}

// ------------------------------------------------------------------ Word Vault flashbacks

export const WORD_INTERVALS = [1, 3, 7, 14, 30];

export function dueWords(words: WordEntry[], now = Date.now()): WordEntry[] {
  return words.filter((w) => w.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt);
}
