import type { AppData, Rewards } from '../types';
import { addDays } from '../lib/util';
import { LEARNING_AREAS } from '../curriculum/areas';
import { activeDays, areaLastVisited, comebackCount, daysBetween, totalReadingMinutes } from './routine';

export type BadgeCategory = 'adventure' | 'topics' | 'reading' | 'words' | 'detective' | 'comeback';

export const BADGE_CATEGORIES: Array<{ id: BadgeCategory; name: string; emoji: string }> = [
  { id: 'adventure', name: 'Adventure Badges', emoji: '🧭' },
  { id: 'topics', name: 'Trail Badges', emoji: '🗺️' },
  { id: 'reading', name: 'Reading Stamina', emoji: '📚' },
  { id: 'words', name: 'Word Detective', emoji: '🔎' },
  { id: 'detective', name: 'Story Detective', emoji: '🕵️' },
  { id: 'comeback', name: 'Comeback Badges', emoji: '🪃' },
];

export interface BadgeDef {
  id: string;
  name: string;
  emoji: string;
  description: string;
  category: BadgeCategory;
  /** Progress towards the badge: [current, target]. */
  progress: (d: AppData) => [number, number];
}

const count = (d: AppData, subject: string) => d.attempts.filter((a) => a.subject === subject).length;
const subTopicsTried = (d: AppData) => new Set(d.attempts.map((a) => a.subTopic)).size;
const areasTried = (d: AppData) => LEARNING_AREAS.filter((a) => areaLastVisited(d, a) !== null).length + (d.bookLogs?.length ? 1 : 0);
const logs = (d: AppData) => d.bookLogs ?? [];
const words = (d: AppData) => d.words ?? [];
const predictionsChecked = (d: AppData) => logs(d).filter((l) => l.outcome).length;
const bookWeekBest = (d: AppData) => {
  const days = [...new Set(logs(d).map((l) => l.date))].sort();
  let best = 0;
  for (let i = 0; i < days.length; i++) {
    let n = 0;
    for (let j = i; j < days.length && daysBetween(days[i], days[j]) < 7; j++) n++;
    best = Math.max(best, n);
  }
  return best;
};
const bothWorldsWeek = (d: AppData) => {
  const app = new Set(d.sessions.map((s) => s.date));
  return logs(d).some((l) => [...app].some((a) => Math.abs(daysBetween(a, l.date)) <= 6 && a !== l.date)) ? 1 : 0;
};
const c = (n: number, target: number): [number, number] => [Math.min(n, target), target];
const b = (id: string, category: BadgeCategory, emoji: string, name: string, description: string, progress: (d: AppData) => [number, number]): BadgeDef => ({ id, category, emoji, name, description, progress });

/** Badges reward effort, curiosity, reading habits and coming back — not just perfect scores. */
export const BADGES: BadgeDef[] = [
  // ---- Adventure (original set, ids kept so earned badges survive) ----
  b('first-mission', 'adventure', '🧭', 'First Expedition', 'Finished your first app adventure.', (d) => c(d.sessions.length, 1)),
  b('streak-3', 'adventure', '🔥', 'Campfire Keeper', 'Practised 3 days in a row.', (d) => c(d.rewards.bestStreak, 3)),
  b('streak-7', 'adventure', '🗺️', 'Week Explorer', 'Practised 7 days in a row.', (d) => c(d.rewards.bestStreak, 7)),
  b('streak-21', 'adventure', '⛰️', 'Trailblazer', 'Practised 21 days in a row.', (d) => c(d.rewards.bestStreak, 21)),
  b('days-10', 'adventure', '🎒', 'Ten Adventure Days', 'Explored on 10 different days (app or book).', (d) => c(activeDays(d).length, 10)),
  b('days-30', 'adventure', '🏕️', 'Thirty Adventure Days', 'Explored on 30 different days.', (d) => c(activeDays(d).length, 30)),
  b('warmup-5', 'adventure', '⚡', 'Quick Spark', 'Finished 5 Mixed Warm-Ups.', (d) => c(d.sessions.filter((s) => s.kind === 'warmup').length, 5)),
  b('warmup-20', 'adventure', '🌩️', 'Lightning Brain', 'Finished 20 Mixed Warm-Ups.', (d) => c(d.sessions.filter((s) => s.kind === 'warmup').length, 20)),
  b('fixer-1', 'adventure', '🔧', 'Mistake Mender', 'Fixed a mistake from the Vault.', (d) => c(d.rewards.vaultFixes, 1)),
  b('fixer-10', 'adventure', '🛠️', 'Master Mender', 'Fixed 10 mistakes from the Vault.', (d) => c(d.rewards.vaultFixes, 10)),
  b('brave-10', 'adventure', '🧗', 'Brave Climber', 'Tried 10 questions on a tricky topic.', (d) => c(d.rewards.hardTopicTries, 10)),
  b('clue-hunter', 'adventure', '🔍', 'Clue Hunter', 'Used a clue and then got the answer right 5 times.', (d) => c(d.attempts.filter((a) => a.hintsUsed === 1 && a.isCorrect).length, 5)),
  b('hundred', 'adventure', '💯', 'Century', 'Answered 100 questions.', (d) => c(d.attempts.length, 100)),

  // ---- Trying new topics ----
  b('try-3', 'topics', '🥾', 'Trail Opener', 'Tried 3 different trails.', (d) => c(subTopicsTried(d), 3)),
  b('try-10', 'topics', '🧩', 'Map Maker', 'Tried 10 different trails.', (d) => c(subTopicsTried(d), 10)),
  b('try-20', 'topics', '🌐', 'Cartographer', 'Tried 20 different trails.', (d) => c(subTopicsTried(d), 20)),
  b('all-areas', 'topics', '🌈', 'All-Rounder', 'Explored all five lands: Reading, Word Power, Maths, Explorer and the Book Log.', (d) => c(areasTried(d), 5)),
  b('reader-25', 'topics', '📖', 'Story Seeker', 'Answered 25 English questions.', (d) => c(count(d, 'english'), 25)),
  b('numbers-25', 'topics', '🔢', 'Number Navigator', 'Answered 25 Maths questions.', (d) => c(count(d, 'maths'), 25)),
  b('explorer-1', 'topics', '🌍', 'Globe Trotter', 'Tried your first Explorer Challenge.', (d) => c(count(d, 'explorer'), 1)),
  b('explorer-25', 'topics', '🔭', 'Discovery Captain', 'Answered 25 Explorer Challenge questions.', (d) => c(count(d, 'explorer'), 25)),
  b('words-25', 'topics', '🔤', 'Word Wizard', 'Answered 25 Verbal Reasoning questions.', (d) => c(count(d, 'vr'), 25)),
  b('shapes-25', 'topics', '🔷', 'Shape Detective', 'Solved 25 Non-Verbal puzzles.', (d) => c(count(d, 'nvr'), 25)),
  b('all-lands', 'topics', '🗾', 'Four Lands', 'Practised Maths, English, VR and NVR.', (d) => c(['maths', 'english', 'vr', 'nvr'].filter((s) => count(d, s) > 0).length, 4)),

  // ---- Reading stamina ----
  b('book-1', 'reading', '🐛', 'Bookworm Begins', 'Logged your first book session.', (d) => c(logs(d).length, 1)),
  b('stamina-60', 'reading', '⏱️', 'Hour of Stories', 'Read for 60 minutes in total.', (d) => c(totalReadingMinutes(d), 60)),
  b('stamina-180', 'reading', '🏃', 'Stamina Star', 'Read for 3 hours in total.', (d) => c(totalReadingMinutes(d), 180)),
  b('stamina-600', 'reading', '🏅', 'Reading Marathon', 'Read for 10 hours in total.', (d) => c(totalReadingMinutes(d), 600)),
  b('deep-dive', 'reading', '🤿', 'Deep Diver', 'Read for 20+ minutes in one go.', (d) => c(logs(d).filter((l) => l.minutes >= 20).length, 1)),
  b('deep-dive-5', 'reading', '🐋', 'Ocean Reader', 'Read for 20+ minutes five times.', (d) => c(logs(d).filter((l) => l.minutes >= 20).length, 5)),
  b('book-week-3', 'reading', '📅', 'Three Book Days', 'Logged reading on 3 days in one week.', (d) => c(bookWeekBest(d), 3)),
  b('book-done', 'reading', '🏁', 'The End!', 'Finished a whole book.', (d) => c((d.books ?? []).filter((x) => x.finishedAt).length, 1)),
  b('books-3', 'reading', '🏛️', 'Library Legend', 'Finished 3 books.', (d) => c((d.books ?? []).filter((x) => x.finishedAt).length, 3)),
  b('two-worlds', 'reading', '🔁', 'Two Worlds', 'Did an app day and a book day in the same week.', (d) => c(bothWorldsWeek(d), 1)),

  // ---- Word Detective ----
  b('word-1', 'words', '🔎', 'Word Detective', 'Spotted your first great word in a book.', (d) => c(words(d).length, 1)),
  b('word-10', 'words', '💎', 'Word Collector', 'Saved 10 words in your Word Vault.', (d) => c(words(d).length, 10)),
  b('word-25', 'words', '🪙', 'Word Treasure Hunter', 'Saved 25 words in your Word Vault.', (d) => c(words(d).length, 25)),
  b('word-50', 'words', '👑', 'Lord of the Lexicon', 'Saved 50 words in your Word Vault.', (d) => c(words(d).length, 50)),
  b('clue-cracker', 'words', '🧠', 'Clue Cracker', 'Worked out 5 words from sentence clues.', (d) => c(words(d).filter((w) => w.how === 'clues').length, 5)),
  b('word-remember-5', 'words', '🐘', 'Elephant Memory', 'Remembered 5 Word Vault words in warm-ups.', (d) => c(d.rewards.wordsRemembered ?? 0, 5)),
  b('word-remember-20', 'words', '🧙', 'Word Wizard Supreme', 'Remembered 20 Word Vault words in warm-ups.', (d) => c(d.rewards.wordsRemembered ?? 0, 20)),

  // ---- Story Detective: predictions & inference ----
  b('predict-1', 'detective', '🔮', 'Fortune Teller', 'Made your first story prediction.', (d) => c(logs(d).filter((l) => l.promptKind === 'prediction').length, 1)),
  b('infer-3', 'detective', '🕵️', 'Mind Reader', 'Worked out 3 hidden feelings or reasons.', (d) => c(logs(d).filter((l) => l.promptKind === 'inference').length, 3)),
  b('check-1', 'detective', '✅', 'Prediction Checker', 'Checked whether a past prediction came true.', (d) => c(predictionsChecked(d), 1)),
  b('check-5', 'detective', '📜', 'Case Closed', 'Checked 5 past predictions.', (d) => c(predictionsChecked(d), 5)),
  b('true-3', 'detective', '🌟', 'Crystal Ball', '3 of your predictions came true.', (d) => c(logs(d).filter((l) => l.outcome === 'came-true').length, 3)),
  b('chat-10', 'detective', '💬', 'Great Talker', 'Discussed 10 detective questions with a grown-up.', (d) => c(logs(d).filter((l) => l.discussed).length, 10)),

  // ---- Comebacks ----
  b('comeback-1', 'comeback', '🪃', 'Welcome Back!', 'Jumped back in after a break.', (d) => c(comebackCount(d), 1)),
  b('comeback-3', 'comeback', '🦘', 'Bounce Back', 'Came back after a break 3 times.', (d) => c(comebackCount(d), 3)),
  b('comeback-mission', 'comeback', '🚀', 'Back in Orbit', 'Came back after a break and did 2 adventures that week.', (d) => c(comebackWeek(d), 1)),
];

function comebackWeek(d: AppData): number {
  const days = activeDays(d);
  for (let i = 1; i < days.length; i++) {
    if (daysBetween(days[i - 1], days[i]) >= 3 && days.slice(i + 1).some((x) => daysBetween(days[i], x) <= 6)) return 1;
  }
  return 0;
}

export const badgeEarned = (bd: BadgeDef, d: AppData) => {
  const [cur, target] = bd.progress(d);
  return cur >= target;
};

export const XP = {
  attempt: 5,
  correct: 5,
  vaultFix: 15,
  hardTopic: 5,
  sessionComplete: 30,
  bookLog: 20,
  word: 5,
  discussed: 5,
  predictionCheck: 10,
  wordRemembered: 3,
};

export const levelFor = (xp: number) => {
  // Each level needs a little more XP than the last.
  let level = 1;
  let need = 100;
  let remaining = xp;
  while (remaining >= need) {
    remaining -= need;
    level++;
    need = Math.round(need * 1.15);
  }
  return { level, into: remaining, need };
};

export const LEVEL_TITLES = ['Scout', 'Pathfinder', 'Navigator', 'Ranger', 'Pioneer', 'Voyager', 'Trailblazer', 'Summit Seeker', 'Legend'];
export const levelTitle = (level: number) => LEVEL_TITLES[Math.min(level - 1, LEVEL_TITLES.length - 1)];

/** Update streak on a day with completed practice. */
export function bumpStreak(r: Rewards, today: string): Rewards {
  if (r.lastActiveDate === today) return r;
  const streak = r.lastActiveDate === addDays(today, -1) ? r.streak + 1 : 1;
  return { ...r, streak, bestStreak: Math.max(r.bestStreak, streak), lastActiveDate: today };
}

/** Streak shown to the child: broken if yesterday and today were both missed. */
export function liveStreak(r: Rewards, today: string): number {
  if (!r.lastActiveDate) return 0;
  if (r.lastActiveDate === today || r.lastActiveDate === addDays(today, -1)) return r.streak;
  return 0;
}

export function newlyEarned(d: AppData): string[] {
  return BADGES.filter((bd) => !d.rewards.badges.includes(bd.id) && badgeEarned(bd, d)).map((bd) => bd.id);
}
