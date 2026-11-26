import type { Question, VaultItem } from '../types';
import { DAY_MS, startOfDay } from '../lib/util';

/** Spaced-repetition ladder in days. After a correct review at the last step the item graduates. */
export const SRS_INTERVALS = [1, 3, 7, 14];

const dueIn = (now: number, days: number) => startOfDay(now) + days * DAY_MS;

export function newVaultItem(q: Question, reason: VaultItem['reason'], now = Date.now()): VaultItem {
  return { questionId: q.id, question: q, addedAt: now, dueAt: dueIn(now, SRS_INTERVALS[0]), step: 0, timesWrong: reason === 'wrong' ? 1 : 0, timesFixed: 0, graduated: false, reason };
}

/** Apply a review result. Returns the updated item and whether this counted as "fixing" a mistake. */
export function reviewVaultItem(item: VaultItem, correctCleanly: boolean, now = Date.now()): { item: VaultItem; fixed: boolean } {
  if (!correctCleanly) {
    return { item: { ...item, step: 0, dueAt: dueIn(now, SRS_INTERVALS[0]), timesWrong: item.timesWrong + 1, graduated: false }, fixed: false };
  }
  // Only advance the ladder when the item was actually due (no cramming the same item twice in a day).
  if (item.dueAt > now && item.timesFixed > 0) return { item, fixed: false };
  const step = item.step + 1;
  const graduated = step >= SRS_INTERVALS.length;
  return {
    item: { ...item, step, timesFixed: item.timesFixed + 1, graduated, dueAt: graduated ? Number.MAX_SAFE_INTEGER : dueIn(now, SRS_INTERVALS[step]) },
    fixed: true,
  };
}

export const dueVaultItems = (vault: VaultItem[], now = Date.now()) =>
  vault.filter((v) => !v.graduated && v.dueAt <= startOfDay(now) + DAY_MS - 1).sort((a, b) => a.dueAt - b.dueAt);

export const activeVaultItems = (vault: VaultItem[]) => vault.filter((v) => !v.graduated);
