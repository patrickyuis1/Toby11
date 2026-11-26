import type { AppData, Rewards } from '../types';
import { addDays } from '../lib/util';

export interface BadgeDef {
  id: string;
  name: string;
  emoji: string;
  description: string;
  earned: (d: AppData) => boolean;
}

const count = (d: AppData, subject: string) => d.attempts.filter((a) => a.subject === subject).length;

/** Badges reward effort, consistency and fixing mistakes — not just perfect scores. */
export const BADGES: BadgeDef[] = [
  { id: 'first-mission', name: 'First Expedition', emoji: '🧭', description: 'Finished your first daily mission.', earned: (d) => d.sessions.some((s) => s.kind === 'daily') },
  { id: 'streak-3', name: 'Campfire Keeper', emoji: '🔥', description: 'Practised 3 days in a row.', earned: (d) => d.rewards.bestStreak >= 3 },
  { id: 'streak-7', name: 'Week Explorer', emoji: '🗺️', description: 'Practised 7 days in a row.', earned: (d) => d.rewards.bestStreak >= 7 },
  { id: 'streak-21', name: 'Trailblazer', emoji: '⛰️', description: 'Practised 21 days in a row.', earned: (d) => d.rewards.bestStreak >= 21 },
  { id: 'fixer-1', name: 'Mistake Mender', emoji: '🔧', description: 'Fixed a mistake from the Vault.', earned: (d) => d.rewards.vaultFixes >= 1 },
  { id: 'fixer-10', name: 'Master Mender', emoji: '🛠️', description: 'Fixed 10 mistakes from the Vault.', earned: (d) => d.rewards.vaultFixes >= 10 },
  { id: 'brave-10', name: 'Brave Climber', emoji: '🧗', description: 'Tried 10 questions on a tricky topic.', earned: (d) => d.rewards.hardTopicTries >= 10 },
  { id: 'clue-hunter', name: 'Clue Hunter', emoji: '🔍', description: 'Used a clue and then got the answer right 5 times.', earned: (d) => d.attempts.filter((a) => a.hintsUsed === 1 && a.isCorrect).length >= 5 },
  { id: 'shapes-25', name: 'Shape Detective', emoji: '🔷', description: 'Solved 25 Non-Verbal puzzles.', earned: (d) => count(d, 'nvr') >= 25 },
  { id: 'words-25', name: 'Word Wizard', emoji: '🔤', description: 'Answered 25 Verbal Reasoning questions.', earned: (d) => count(d, 'vr') >= 25 },
  { id: 'numbers-25', name: 'Number Navigator', emoji: '🔢', description: 'Answered 25 Maths questions.', earned: (d) => count(d, 'maths') >= 25 },
  { id: 'reader-25', name: 'Story Seeker', emoji: '📖', description: 'Answered 25 English questions.', earned: (d) => count(d, 'english') >= 25 },
  { id: 'all-lands', name: 'Four Lands', emoji: '🌍', description: 'Practised all four subjects.', earned: (d) => ['maths', 'english', 'vr', 'nvr'].every((s) => count(d, s) > 0) },
  { id: 'hundred', name: 'Century', emoji: '💯', description: 'Answered 100 questions.', earned: (d) => d.attempts.length >= 100 },
];

export const XP = {
  attempt: 5,
  correct: 5,
  vaultFix: 15,
  hardTopic: 5,
  sessionComplete: 30,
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
  return BADGES.filter((b) => !d.rewards.badges.includes(b.id) && b.earned(d)).map((b) => b.id);
}
