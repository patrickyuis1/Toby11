import { useSyncExternalStore } from 'react';
import type { AppData, Assignment, AttemptMode, AttemptRecord, BackupFile, DailyPlan, PaperSource, Passage, Question, Rewards, SessionLog, Settings, SubTopicId, VaultItem } from '../types';
import { openRepository, type Repository } from './repository';
import { BUILT_IN_PAPERS, BUILT_IN_PASSAGES, STARTER_QUESTIONS } from '../bank';
import { computeMastery } from '../engines/mastery';
import { newVaultItem, reviewVaultItem } from '../engines/srs';
import { XP, bumpStreak, newlyEarned } from '../engines/rewards';
import { dateKey, uid } from '../lib/util';

export const DEFAULT_SETTINGS: Settings = {
  childName: 'Toby',
  stage: 1,
  dailyMinutes: 30,
  pin: '1234',
  stretchBreak: true,
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash',
  soundOn: true,
};

export const DEFAULT_REWARDS: Rewards = { xp: 0, streak: 0, bestStreak: 0, lastActiveDate: null, badges: [], vaultFixes: 0, hardTopicTries: 0 };

export const emptyData = (): AppData => ({
  settings: { ...DEFAULT_SETTINGS },
  rewards: { ...DEFAULT_REWARDS },
  attempts: [],
  vault: [],
  importedQuestions: [],
  importedPassages: [],
  papers: [],
  assignments: [],
  sessions: [],
});

export interface AttemptOutcome {
  isCorrect: boolean;
  xp: number;
  vaultEvent: 'added' | 'fixed' | 'still-learning' | null;
}

export interface StoreState {
  ready: boolean;
  storage: Repository['kind'] | 'loading';
  data: AppData;
  /** Derived, cached on each change. */
  bank: Question[];
  passages: Passage[];
  papers: PaperSource[];
  mastery: ReturnType<typeof computeMastery>;
}

function derive(data: AppData, ready: boolean, storage: StoreState['storage']): StoreState {
  return {
    ready,
    storage,
    data,
    bank: [...STARTER_QUESTIONS, ...data.importedQuestions],
    passages: [...BUILT_IN_PASSAGES, ...data.importedPassages],
    papers: [...BUILT_IN_PAPERS, ...data.papers],
    mastery: computeMastery(data.attempts),
  };
}

class AppStore {
  private state: StoreState = derive(emptyData(), false, 'loading');
  private listeners = new Set<() => void>();
  private repo: Repository | null = null;

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getState = () => this.state;

  private set(data: AppData) {
    this.state = derive(data, true, this.repo?.kind ?? 'memory');
    this.listeners.forEach((l) => l());
  }

  private persist(fn: (r: Repository) => Promise<void>) {
    if (!this.repo) return;
    fn(this.repo).catch((err) => console.error('Save failed', err));
  }

  async init(repo?: Repository) {
    this.repo = repo ?? (await openRepository());
    const loaded = await this.repo.load();
    const base = emptyData();
    const data: AppData = {
      ...base,
      ...Object.fromEntries(Object.entries(loaded).filter(([, v]) => v !== undefined)),
      settings: { ...DEFAULT_SETTINGS, ...(loaded.settings ?? {}) },
      rewards: { ...DEFAULT_REWARDS, ...(loaded.rewards ?? {}) },
    } as AppData;
    this.set(data);
  }

  get data() {
    return this.state.data;
  }

  // ------------------------------------------------------------ settings
  updateSettings(patch: Partial<Settings>) {
    const settings = { ...this.data.settings, ...patch };
    this.set({ ...this.data, settings });
    this.persist((r) => r.saveSettings(settings));
  }

  // ------------------------------------------------------------ attempts & vault
  recordAttempt(q: Question, chosenIndex: number, timeSpentSeconds: number, hintsUsed: number, mode: AttemptMode, timed: boolean): AttemptOutcome {
    const now = Date.now();
    const isCorrect = chosenIndex === q.answerIndex;
    const attempt: AttemptRecord = {
      id: uid('att'),
      questionId: q.id,
      subject: q.subject,
      subTopic: q.subTopic,
      questionType: q.questionType,
      sourcePaperId: q.sourcePaperId,
      isCorrect,
      chosenIndex,
      timeSpentSeconds: Math.round(timeSpentSeconds),
      targetSeconds: q.targetSeconds,
      hintsUsed,
      timed,
      mode,
      timestamp: now,
    };
    const skill = this.state.mastery.get(q.subTopic);
    const hardTopic = skill?.tier === 'focus';
    let xp = XP.attempt + (isCorrect ? XP.correct : 0) + (hardTopic ? XP.hardTopic : 0);
    let rewards: Rewards = { ...this.data.rewards, hardTopicTries: this.data.rewards.hardTopicTries + (hardTopic ? 1 : 0) };

    let vault = this.data.vault;
    let vaultEvent: AttemptOutcome['vaultEvent'] = null;
    const existing = vault.find((v) => v.questionId === q.id && !v.graduated);
    const cleanly = isCorrect && hintsUsed < 2;
    let changed: VaultItem | null = null;
    if (existing) {
      const { item, fixed } = reviewVaultItem(existing, cleanly, now);
      changed = item;
      vault = vault.map((v) => (v.questionId === q.id ? item : v));
      if (fixed) {
        vaultEvent = 'fixed';
        xp += XP.vaultFix;
        rewards = { ...rewards, vaultFixes: rewards.vaultFixes + 1 };
      } else if (!cleanly) vaultEvent = 'still-learning';
    } else if (!isCorrect || hintsUsed >= 2) {
      changed = newVaultItem(q, isCorrect ? 'heavy-hints' : 'wrong', now);
      vault = [...vault.filter((v) => v.questionId !== q.id), changed];
      vaultEvent = 'added';
    }
    rewards = { ...rewards, xp: rewards.xp + xp };
    this.set({ ...this.data, attempts: [...this.data.attempts, attempt], vault, rewards });
    this.persist(async (r) => {
      await r.put('attempts', [attempt]);
      if (changed) await r.put('vault', [changed]);
      await r.saveRewards(rewards);
    });
    return { isCorrect, xp, vaultEvent };
  }

  completeSession(plan: DailyPlan, stats: { startedAt: number; questions: number; correct: number; xpEarned: number; vaultFixed: number }): { log: SessionLog; badges: string[] } {
    const now = Date.now();
    const today = dateKey(now);
    const bonus = plan.kind === 'daily' ? XP.sessionComplete : 10;
    const log: SessionLog = {
      id: uid('sess'),
      date: today,
      kind: plan.kind,
      startedAt: stats.startedAt,
      finishedAt: now,
      minutes: Math.max(1, Math.round((now - stats.startedAt) / 60000)),
      questions: stats.questions,
      correct: stats.correct,
      xpEarned: stats.xpEarned + bonus,
      vaultFixed: stats.vaultFixed,
      title: plan.title,
    };
    let rewards = bumpStreak({ ...this.data.rewards, xp: this.data.rewards.xp + bonus }, today);
    const consumed = new Set(plan.assignmentIds ?? []);
    const assignments = this.data.assignments.map((a) => (consumed.has(a.id) ? { ...a, consumed: true } : a));
    const interim: AppData = { ...this.data, rewards, sessions: [...this.data.sessions, log], assignments };
    const badges = newlyEarned(interim);
    rewards = { ...rewards, badges: [...rewards.badges, ...badges] };
    this.set({ ...interim, rewards });
    this.persist(async (r) => {
      await r.put('sessions', [log]);
      await r.saveRewards(rewards);
      if (consumed.size) await r.put('assignments', assignments.filter((a) => consumed.has(a.id)));
    });
    return { log, badges };
  }

  // ------------------------------------------------------------ assignments
  assign(subTopic: SubTopicId, forDate: string, note: string) {
    const a: Assignment = { id: uid('asg'), subTopic, forDate, note, createdAt: Date.now(), consumed: false };
    this.set({ ...this.data, assignments: [...this.data.assignments, a] });
    this.persist((r) => r.put('assignments', [a]));
    return a;
  }
  removeAssignment(id: string) {
    this.set({ ...this.data, assignments: this.data.assignments.filter((a) => a.id !== id) });
    this.persist((r) => r.remove('assignments', [id]));
  }

  // ------------------------------------------------------------ bank management
  importQuestions(paper: PaperSource, questions: Question[], passages: Passage[] = []) {
    const papers = this.data.papers.some((p) => p.id === paper.id) ? this.data.papers : [...this.data.papers, paper];
    const ids = new Set(questions.map((q) => q.id));
    const pids = new Set(passages.map((p) => p.id));
    this.set({
      ...this.data,
      papers,
      importedQuestions: [...this.data.importedQuestions.filter((q) => !ids.has(q.id)), ...questions],
      importedPassages: [...this.data.importedPassages.filter((p) => !pids.has(p.id)), ...passages],
    });
    this.persist(async (r) => {
      await r.put('papers', [paper]);
      await r.put('questions', questions);
      if (passages.length) await r.put('passages', passages);
    });
  }
  deleteQuestion(id: string) {
    this.set({ ...this.data, importedQuestions: this.data.importedQuestions.filter((q) => q.id !== id) });
    this.persist((r) => r.remove('questions', [id]));
  }
  deletePaper(paperId: string) {
    const qIds = this.data.importedQuestions.filter((q) => q.sourcePaperId === paperId).map((q) => q.id);
    const pIds = this.data.importedPassages.filter((p) => p.sourcePaperId === paperId).map((p) => p.id);
    this.set({
      ...this.data,
      papers: this.data.papers.filter((p) => p.id !== paperId),
      importedQuestions: this.data.importedQuestions.filter((q) => q.sourcePaperId !== paperId),
      importedPassages: this.data.importedPassages.filter((p) => p.sourcePaperId !== paperId),
    });
    this.persist(async (r) => {
      await r.remove('papers', [paperId]);
      await r.remove('questions', qIds);
      await r.remove('passages', pIds);
    });
  }

  // ------------------------------------------------------------ backup
  exportBackup(): BackupFile {
    return { app: 'toby-11plus', version: 1, exportedAt: new Date().toISOString(), data: this.data };
  }
  async restoreBackup(file: unknown) {
    const b = file as BackupFile;
    if (!b || b.app !== 'toby-11plus' || !b.data || !Array.isArray(b.data.attempts)) throw new Error('This does not look like a Toby 11+ backup file.');
    const data: AppData = {
      ...emptyData(),
      ...b.data,
      settings: { ...DEFAULT_SETTINGS, ...b.data.settings },
      rewards: { ...DEFAULT_REWARDS, ...b.data.rewards },
    };
    this.set(data);
    await this.repo?.replaceAll(data);
  }
  async resetProgress(keepImports: boolean) {
    const fresh = emptyData();
    const data: AppData = keepImports
      ? { ...fresh, settings: this.data.settings, importedQuestions: this.data.importedQuestions, importedPassages: this.data.importedPassages, papers: this.data.papers }
      : { ...fresh, settings: { ...this.data.settings } };
    this.set(data);
    await this.repo?.replaceAll(data);
  }
}

export const store = new AppStore();

export function useStore(): StoreState {
  return useSyncExternalStore(store.subscribe, store.getState, store.getState);
}
