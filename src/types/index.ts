// Core domain types for Toby 11+.
// Everything that is persisted or passed between engines is defined here.

/** 'explorer' = broader KS2 (science, geography, history) applied to unfamiliar sources and diagrams. */
export type Subject = 'maths' | 'english' | 'vr' | 'nvr' | 'explorer';

export type Stage = 1 | 2 | 3;

export type Difficulty = 1 | 2 | 3;

/** Identifier of a sub-topic in the GL curriculum tree, e.g. "vr.compound-words". */
export type SubTopicId = string;

// ---------- NVR figure model (rendered by the parametric SVG engine) ----------

export type ShapeKind =
  | 'circle'
  | 'square'
  | 'triangle'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'arrow'
  | 'cross'
  | 'diamond'
  | 'semicircle'
  | 'heart'
  | 'lshape';

export type FillStyle = 'white' | 'black' | 'grey' | 'hatch' | 'hatch-back' | 'crosshatch' | 'dots';

export interface ShapeSpec {
  kind: ShapeKind;
  /** Centre in a 100 x 100 figure box. */
  x: number;
  y: number;
  /** Radius-like size in figure units. */
  size: number;
  /** Degrees clockwise. */
  rotation: number;
  fill: FillStyle;
  /** Mirror horizontally (applied before rotation). */
  flipped?: boolean;
  dashed?: boolean;
  strokeWidth?: number;
}

export interface LineSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  dashed?: boolean;
}

/** Face symbols used on cubes and nets. All are symmetric under 90 degree rotation. */
export type CubeSymbol = 'dot' | 'ring' | 'plus' | 'cross' | 'square' | 'fourdots';

export type Figure =
  | { type: 'shapes'; shapes: ShapeSpec[]; lines?: LineSpec[]; polygons?: PolygonSpec[] }
  | { type: 'net'; cells: NetCell[] }
  | { type: 'cube'; top: CubeSymbol; left: CubeSymbol; right: CubeSymbol };

export interface PolygonSpec {
  points: Array<[number, number]>;
  fill: FillStyle;
  closed: boolean;
}

export interface NetCell {
  col: number;
  row: number;
  symbol: CubeSymbol;
}

export type NvrStem =
  | { layout: 'sequence'; cells: Array<Figure | null> }
  | { layout: 'matrix'; rows: number; cols: number; cells: Array<Figure | null> }
  | { layout: 'analogy'; a: Figure; b: Figure; c: Figure }
  | { layout: 'single'; figure: Figure; caption?: string }
  | { layout: 'similar'; figures: Figure[] }
  | { layout: 'codes'; examples: Array<{ figure: Figure; code: string }>; target: Figure }
  | { layout: 'reflection'; figure: Figure };

// ---------- Questions ----------

export type AnswerOption = { kind: 'text'; text: string } | { kind: 'figure'; figure: Figure };

export type QuestionOrigin = 'starter' | 'generated' | 'imported';

export interface Question {
  id: string;
  subject: Subject;
  subTopic: SubTopicId;
  /** Free-form type label shown in analytics (e.g. "Compound Words"). */
  questionType: string;
  difficulty: Difficulty;
  /** Lowest stage at which this question should be served. */
  minStage: Stage;
  prompt: string;
  passageId?: string;
  visual?: NvrStem;
  /** Optional data table / map grid shown under the prompt (Explorer sources, maths data). */
  table?: DataTable;
  options: AnswerOption[];
  answerIndex: number;
  /** First, gentle hint. */
  clue: string;
  /** Child-friendly step-by-step worked solution. */
  workedSolution: string[];
  sourcePaperId: string;
  origin: QuestionOrigin;
  /** Expected time for a confident Year 6 pupil, in seconds. */
  targetSeconds: number;
  /** Generator key + seed for procedurally generated items. */
  generator?: { key: string; seed: number };
}

export interface DataTable {
  caption?: string;
  headers: string[];
  rows: string[][];
  /** Render as a map grid (square cells, first column = row labels). */
  grid?: boolean;
}

export interface Passage {
  id: string;
  title: string;
  text: string;
  sourcePaperId: string;
}

export interface PaperSource {
  id: string;
  name: string;
  kind: 'built-in' | 'generated' | 'imported';
  description?: string;
  createdAt: number;
}

// ---------- Attempts, mastery & spaced repetition ----------

export type AttemptMode = 'daily' | 'drill' | 'mock' | 'paper' | 'review' | 'warmup' | 'topic';

export interface AttemptRecord {
  id: string;
  questionId: string;
  subject: Subject;
  subTopic: SubTopicId;
  questionType: string;
  sourcePaperId: string;
  isCorrect: boolean;
  chosenIndex: number;
  timeSpentSeconds: number;
  targetSeconds: number;
  /** 0 = none, 1 = clue shown, 2 = worked answer shown before answering. */
  hintsUsed: number;
  timed: boolean;
  mode: AttemptMode;
  timestamp: number;
}

export type MasteryTier = 'strong' | 'developing' | 'focus' | 'new';

export type Trend = 'up' | 'down' | 'flat' | 'none';

export interface SkillMastery {
  subTopic: SubTopicId;
  subject: Subject;
  attempts: number;
  correct: number;
  accuracy: number;
  /** 0..100 score factoring accuracy, hints and hesitation. */
  score: number;
  tier: MasteryTier;
  trend: Trend;
  avgTimeRatio: number;
  hintRate: number;
  timedAccuracy: number | null;
  untimedAccuracy: number | null;
  lastPractised: number | null;
}

export interface VaultItem {
  questionId: string;
  /** Snapshot so generated or deleted questions can still be reviewed. */
  question: Question;
  addedAt: number;
  dueAt: number;
  /** Index into the 1/3/7/14 day ladder. */
  step: number;
  timesWrong: number;
  timesFixed: number;
  graduated: boolean;
  reason: 'wrong' | 'heavy-hints';
}

// ---------- Daily plan ----------

export type BlockKind = 'warmup' | 'focus' | 'sprint';

export interface PlanBlock {
  kind: BlockKind;
  title: string;
  minutes: number;
  questions: Question[];
  focusSubTopic?: SubTopicId;
  subtitle?: string;
}

export interface DailyPlan {
  id: string;
  date: string; // yyyy-mm-dd
  blocks: PlanBlock[];
  createdAt: number;
  title: string;
  kind: 'daily' | 'drill' | 'mock' | 'paper' | 'review' | 'warmup' | 'topic';
  /** Home-screen focus area this plan belongs to (for the Next Up tracker). */
  area?: AreaId;
  /** Word Vault words to flash back before the questions start (warm-up only). */
  flashbackWordIds?: string[];
  timed: boolean;
  timeLimitMinutes?: number;
  /** Assignment ids consumed when this plan is completed. */
  assignmentIds?: string[];
  passages: Passage[];
}

export interface Assignment {
  id: string;
  subTopic: SubTopicId;
  forDate: string; // yyyy-mm-dd
  note: string;
  createdAt: number;
  consumed: boolean;
}

export interface SessionLog {
  id: string;
  date: string;
  kind: DailyPlan['kind'];
  startedAt: number;
  finishedAt: number;
  minutes: number;
  questions: number;
  correct: number;
  xpEarned: number;
  vaultFixed: number;
  title: string;
  area?: AreaId;
}

// ---------- Focus areas, reading habits & Book Log ----------

/** The six home-screen buttons. */
export type AreaId = 'warmup' | 'reading' | 'wordpower' | 'maths' | 'explorer' | 'booklog';

export type DayType = AreaId | 'free' | 'rest';

export type RoutineMode = 'alternate' | 'weekly' | 'free';

export interface Book {
  id: string;
  title: string;
  author?: string;
  startedAt: number;
  finishedAt?: number;
}

export type WordHow = 'clues' | 'lookup' | 'favourite';

export interface WordEntry {
  id: string;
  word: string;
  bookId: string;
  how: WordHow;
  /** Optional short meaning or example in Toby's words. */
  meaning?: string;
  addedAt: number;
  /** Spaced flashback in the warm-up (1, 3, 7, 14, 30 days). */
  dueAt: number;
  step: number;
  remembered: number;
  lastSeenAt?: number;
}

export type DetectiveKind = 'prediction' | 'inference';

export interface BookLog {
  id: string;
  date: string;
  timestamp: number;
  bookId: string;
  minutes: number;
  /** Word Detective entry id, if a word was logged this session. */
  wordId?: string;
  promptKind?: DetectiveKind;
  promptId?: string;
  prompt?: string;
  response?: string;
  discussed: boolean;
  /** For predictions: was it checked later? */
  outcome?: 'came-true' | 'partly' | 'different';
  checkedAt?: number;
  finishedBook?: boolean;
}

// ---------- Profile & settings ----------

export interface Settings {
  childName: string;
  stage: Stage;
  dailyMinutes: number;
  pin: string;
  stretchBreak: boolean;
  geminiApiKey: string;
  geminiModel: string;
  soundOn: boolean;
  /** How app days and physical book days are suggested. */
  routineMode: RoutineMode;
  /** Weekly plan (0 = Sunday) used when routineMode is 'weekly'. */
  weekPlan: DayType[];
  /** Parent override for today only: yyyy-mm-dd + day type. */
  todayOverride?: { date: string; type: DayType } | null;
}

export interface Rewards {
  xp: number;
  streak: number;
  bestStreak: number;
  lastActiveDate: string | null;
  badges: string[];
  vaultFixes: number;
  hardTopicTries: number;
  /** Word Vault flashbacks he remembered. */
  wordsRemembered: number;
}

export interface AppData {
  settings: Settings;
  rewards: Rewards;
  attempts: AttemptRecord[];
  vault: VaultItem[];
  importedQuestions: Question[];
  importedPassages: Passage[];
  papers: PaperSource[];
  assignments: Assignment[];
  sessions: SessionLog[];
  books: Book[];
  bookLogs: BookLog[];
  words: WordEntry[];
}

export interface BackupFile {
  app: 'toby-11plus';
  version: 1;
  exportedAt: string;
  data: AppData;
}
