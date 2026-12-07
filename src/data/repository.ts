import { openDB, type IDBPDatabase } from 'idb';
import type { AppData, Assignment, AttemptRecord, Book, BookLog, PaperSource, Passage, Question, Rewards, SessionLog, Settings, VaultItem, WordEntry } from '../types';

/**
 * Persistence boundary. UI and engines never touch storage directly; they go through a Repository.
 * A cloud implementation (Firebase, Supabase…) only needs to implement this interface.
 */
export interface CollectionMap {
  attempts: AttemptRecord;
  vault: VaultItem;
  questions: Question;
  passages: Passage;
  papers: PaperSource;
  assignments: Assignment;
  sessions: SessionLog;
  books: Book;
  bookLogs: BookLog;
  words: WordEntry;
}
export type CollectionName = keyof CollectionMap;

export interface Repository {
  readonly kind: 'indexeddb' | 'localstorage' | 'memory';
  load(): Promise<Partial<AppData>>;
  saveSettings(settings: Settings): Promise<void>;
  saveRewards(rewards: Rewards): Promise<void>;
  put<C extends CollectionName>(collection: C, items: CollectionMap[C][]): Promise<void>;
  remove(collection: CollectionName, ids: string[]): Promise<void>;
  replaceAll(data: AppData): Promise<void>;
}

const KEY_OF: Record<CollectionName, string> = {
  attempts: 'id',
  vault: 'questionId',
  questions: 'id',
  passages: 'id',
  papers: 'id',
  assignments: 'id',
  sessions: 'id',
  books: 'id',
  bookLogs: 'id',
  words: 'id',
};
const COLLECTIONS = Object.keys(KEY_OF) as CollectionName[];

const keyOf = (c: CollectionName, item: unknown) => (item as Record<string, string>)[KEY_OF[c]];

// ------------------------------------------------------------------ IndexedDB
class IndexedDbRepository implements Repository {
  readonly kind = 'indexeddb' as const;
  private db: IDBPDatabase;
  constructor(db: IDBPDatabase) {
    this.db = db;
  }

  static async open(): Promise<IndexedDbRepository> {
    const db = await openDB('toby-11plus', 2, {
      upgrade(d) {
        for (const c of COLLECTIONS) if (!d.objectStoreNames.contains(c)) d.createObjectStore(c, { keyPath: KEY_OF[c] });
        if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta');
      },
    });
    return new IndexedDbRepository(db);
  }

  async load(): Promise<Partial<AppData>> {
    const [settings, rewards, attempts, vault, questions, passages, papers, assignments, sessions, books, bookLogs, words] = await Promise.all([
      this.db.get('meta', 'settings'),
      this.db.get('meta', 'rewards'),
      this.db.getAll('attempts'),
      this.db.getAll('vault'),
      this.db.getAll('questions'),
      this.db.getAll('passages'),
      this.db.getAll('papers'),
      this.db.getAll('assignments'),
      this.db.getAll('sessions'),
      this.db.getAll('books'),
      this.db.getAll('bookLogs'),
      this.db.getAll('words'),
    ]);
    return {
      settings,
      rewards,
      attempts: (attempts as AttemptRecord[]).sort((a, b) => a.timestamp - b.timestamp),
      vault,
      importedQuestions: questions,
      importedPassages: passages,
      papers,
      assignments,
      sessions: (sessions as SessionLog[]).sort((a, b) => a.startedAt - b.startedAt),
      books: (books as Book[]).sort((a, b) => a.startedAt - b.startedAt),
      bookLogs: (bookLogs as BookLog[]).sort((a, b) => a.timestamp - b.timestamp),
      words: (words as WordEntry[]).sort((a, b) => a.addedAt - b.addedAt),
    };
  }
  async saveSettings(settings: Settings) {
    await this.db.put('meta', settings, 'settings');
  }
  async saveRewards(rewards: Rewards) {
    await this.db.put('meta', rewards, 'rewards');
  }
  async put<C extends CollectionName>(collection: C, items: CollectionMap[C][]) {
    const tx = this.db.transaction(collection, 'readwrite');
    await Promise.all([...items.map((i) => tx.store.put(i)), tx.done]);
  }
  async remove(collection: CollectionName, ids: string[]) {
    const tx = this.db.transaction(collection, 'readwrite');
    await Promise.all([...ids.map((id) => tx.store.delete(id)), tx.done]);
  }
  async replaceAll(data: AppData) {
    const tx = this.db.transaction([...COLLECTIONS, 'meta'], 'readwrite');
    for (const c of [...COLLECTIONS, 'meta'] as const) await tx.objectStore(c).clear();
    const put = (c: CollectionName, items: unknown[]) => items.forEach((i) => tx.objectStore(c).put(i));
    put('attempts', data.attempts);
    put('vault', data.vault);
    put('questions', data.importedQuestions);
    put('passages', data.importedPassages);
    put('papers', data.papers);
    put('assignments', data.assignments);
    put('sessions', data.sessions);
    put('books', data.books ?? []);
    put('bookLogs', data.bookLogs ?? []);
    put('words', data.words ?? []);
    tx.objectStore('meta').put(data.settings, 'settings');
    tx.objectStore('meta').put(data.rewards, 'rewards');
    await tx.done;
  }
}

// ------------------------------------------------------------------ localStorage / memory
type Snapshot = Partial<AppData> & Record<string, unknown>;
const FIELD: Record<CollectionName, keyof AppData> = {
  attempts: 'attempts',
  vault: 'vault',
  questions: 'importedQuestions',
  passages: 'importedPassages',
  papers: 'papers',
  assignments: 'assignments',
  sessions: 'sessions',
  books: 'books',
  bookLogs: 'bookLogs',
  words: 'words',
};

class SnapshotRepository implements Repository {
  private snap: Snapshot = {};
  readonly kind: 'localstorage' | 'memory';
  private storage: Storage | null;
  constructor(kind: 'localstorage' | 'memory', storage: Storage | null) {
    this.kind = kind;
    this.storage = storage;
    if (storage) {
      try {
        this.snap = JSON.parse(storage.getItem('toby-11plus') ?? '{}') as Snapshot;
      } catch {
        this.snap = {};
      }
    }
  }
  private flush() {
    if (!this.storage) return;
    try {
      this.storage.setItem('toby-11plus', JSON.stringify(this.snap));
    } catch (err) {
      console.warn('Could not save to localStorage', err);
    }
  }
  async load() {
    return structuredClone(this.snap) as Partial<AppData>;
  }
  async saveSettings(settings: Settings) {
    this.snap.settings = settings;
    this.flush();
  }
  async saveRewards(rewards: Rewards) {
    this.snap.rewards = rewards;
    this.flush();
  }
  async put<C extends CollectionName>(collection: C, items: CollectionMap[C][]) {
    const field = FIELD[collection];
    const list = ((this.snap[field] as unknown[]) ?? []).slice();
    for (const item of items) {
      const k = keyOf(collection, item);
      const idx = list.findIndex((x) => keyOf(collection, x) === k);
      if (idx >= 0) list[idx] = item;
      else list.push(item);
    }
    (this.snap as Record<string, unknown>)[field] = list;
    this.flush();
  }
  async remove(collection: CollectionName, ids: string[]) {
    const field = FIELD[collection];
    const set = new Set(ids);
    (this.snap as Record<string, unknown>)[field] = ((this.snap[field] as unknown[]) ?? []).filter((x) => !set.has(keyOf(collection, x)));
    this.flush();
  }
  async replaceAll(data: AppData) {
    this.snap = structuredClone(data) as Snapshot;
    this.flush();
  }
}

/** Picks the best available storage: IndexedDB, then localStorage, then in-memory. */
export async function openRepository(): Promise<Repository> {
  try {
    if (typeof indexedDB !== 'undefined') {
      const repo = await Promise.race([
        IndexedDbRepository.open(),
        new Promise<never>((_, rej) => setTimeout(() => rej(new Error('IndexedDB timeout')), 2500)),
      ]);
      return repo;
    }
  } catch (err) {
    console.warn('IndexedDB unavailable, falling back', err);
  }
  try {
    const ls = window.localStorage;
    ls.setItem('__toby_probe', '1');
    ls.removeItem('__toby_probe');
    return new SnapshotRepository('localstorage', ls);
  } catch {
    return new SnapshotRepository('memory', null);
  }
}

export const createMemoryRepository = (): Repository => new SnapshotRepository('memory', null);
