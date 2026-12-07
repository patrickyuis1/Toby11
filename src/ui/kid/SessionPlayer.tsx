import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Lightbulb, ListChecks, PartyPopper, Sparkles, X, Footprints, ChevronRight, ChevronLeft } from 'lucide-react';
import type { AttemptMode, DailyPlan, Question } from '../../types';
import { store, useStore } from '../../data/store';
import { OptionsView, QuestionStem } from '../common/QuestionView';
import { SUBJECT_STYLE } from '../common/subjectStyle';
import { subjectDef, subTopicLabel } from '../../curriculum/taxonomy';
import { LETTERS } from '../../lib/util';

export interface SessionResult {
  plan: DailyPlan;
  questions: number;
  correct: number;
  xpEarned: number;
  vaultFixed: number;
  vaultAdded: number;
  startedAt: number;
  badges: string[];
  details: Array<{ q: Question; chosen: number; correct: boolean; seconds: number }>;
  timedOut?: boolean;
}

interface Props {
  plan: DailyPlan;
  onExit: () => void;
  onComplete: (r: SessionResult) => void;
}

const modeFor = (plan: DailyPlan): AttemptMode => (plan.kind === 'paper' ? 'paper' : plan.kind);

const PRAISE = ['Brilliant!', 'Spot on!', 'Great thinking!', 'Nailed it!', 'Super work!', 'Yes! Well done!'];
const ENCOURAGE = ['Good try — let’s see why.', 'Nearly! Here’s the trick.', 'Mistakes help your brain grow. Look:', 'Not this time — now you’ll know!'];

function fmtTime(s: number) {
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
}

export function SessionPlayer({ plan, onExit, onComplete }: Props) {
  const [flash, setFlash] = useState<{ done: boolean; xp: number; remembered: number }>({ done: !plan.flashbackWordIds?.length, xp: 0, remembered: 0 });
  if (plan.kind === 'mock') return <MockPlayer plan={plan} onExit={onExit} onComplete={onComplete} />;
  if (!flash.done)
    return (
      <Shell onExit={onExit} title={plan.title}>
        <WordFlashback ids={plan.flashbackWordIds ?? []} onDone={(xp, remembered) => setFlash({ done: true, xp, remembered })} />
      </Shell>
    );
  return <GuidedPlayer plan={plan} onExit={onExit} onComplete={onComplete} bonusXp={flash.xp} />;
}

// =====================================================================================
// Word Vault flashback: words Toby spotted in his own books come back in the warm-up.
// =====================================================================================
function WordFlashback({ ids, onDone }: { ids: string[]; onDone: (xp: number, remembered: number) => void }) {
  const { data } = useStore();
  const [i, setI] = useState(0);
  const [showNote, setShowNote] = useState(false);
  const tally = useRef({ xp: 0, remembered: 0 });
  const words = useMemo(() => ids.map((id) => data.words.find((w) => w.id === id)).filter((w): w is NonNullable<typeof w> => !!w), [ids]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = words[i];
  useEffect(() => {
    if (!w) onDone(tally.current.xp, tally.current.remembered);
  }, [w]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return null;
  const book = data.books.find((b) => b.id === w.bookId);
  const answer = (remembered: boolean) => {
    tally.current.xp += store.reviewWord(w.id, remembered);
    if (remembered) tally.current.remembered++;
    setShowNote(false);
    setI(i + 1);
  };
  return (
    <div className="card animate-pop mx-auto max-w-xl overflow-hidden text-center" key={w.id}>
      <div className="bg-gradient-to-br from-rose-100 to-amber-100 p-6">
        <div className="text-sm font-bold uppercase tracking-wider text-rose-700">🔎 Word Vault Flashback {words.length > 1 ? `${i + 1} of ${words.length}` : ''}</div>
        <div className="mt-3 text-5xl font-bold text-ink">{w.word}</div>
        {book && <div className="mt-2 text-slate-600">You spotted this in <i>{book.title}</i></div>}
      </div>
      <div className="p-6">
        <p className="text-lg">Can you say what it means and use it in a sentence out loud?</p>
        {w.meaning &&
          (showNote ? (
            <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-lg text-amber-900 ring-1 ring-amber-200">📝 Your note: {w.meaning}</p>
          ) : (
            <button className="btn-ghost mt-3" onClick={() => setShowNote(true)}>
              Peek at my note
            </button>
          ))}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button className="btn-primary py-4 text-lg" onClick={() => answer(true)}>
            👍 I remember it!
          </button>
          <button className="btn-ghost py-4 text-lg" onClick={() => answer(false)}>
            🤔 Still learning
          </button>
        </div>
        <p className="mt-3 text-sm text-slate-500">Words you remember come back less often. Still-learning words pop up again tomorrow.</p>
      </div>
    </div>
  );
}

// =====================================================================================
// Guided player: daily bursts, drills, reviews, untimed paper practice.
// =====================================================================================
function GuidedPlayer({ plan, onExit, onComplete, bonusXp = 0 }: Props & { bonusXp?: number }) {
  const { data, passages } = useStore();
  const settings = data.settings;
  const flat = useMemo(() => plan.blocks.flatMap((b, bi) => b.questions.map((q) => ({ q, bi }))), [plan]);
  const total = flat.length;
  const [idx, setIdx] = useState(0);
  const [chosen, setChosen] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [hints, setHints] = useState(0);
  const [showWhy, setShowWhy] = useState(false);
  const [intro, setIntro] = useState<number | null>(0);
  const [stretch, setStretch] = useState<'pending' | 'showing' | 'done'>(settings.stretchBreak && plan.kind === 'daily' && total >= 8 ? 'pending' : 'done');
  const [feedback, setFeedback] = useState<{ text: string; xp: number; vault: string | null } | null>(null);
  const started = useRef(Date.now());
  const qStart = useRef(Date.now());
  const stats = useRef({ correct: 0, xp: bonusXp, vaultFixed: 0, vaultAdded: 0, details: [] as SessionResult['details'] });
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setElapsed((Date.now() - started.current) / 1000), 1000);
    return () => clearInterval(t);
  }, []);

  const current = flat[idx];
  const block = current ? plan.blocks[current.bi] : null;
  const passage = current?.q.passageId ? [...plan.passages, ...passages].find((p) => p.id === current.q.passageId) : undefined;

  useEffect(() => {
    qStart.current = Date.now();
  }, [idx, intro]);

  if (!total) {
    return (
      <Shell onExit={onExit} title={plan.title}>
        <div className="card p-8 text-center">
          <p className="text-lg">There are no questions here yet.</p>
          <button className="btn-primary mt-4" onClick={onExit}>
            Back
          </button>
        </div>
      </Shell>
    );
  }

  const check = () => {
    if (chosen === null || revealed) return;
    const secs = (Date.now() - qStart.current) / 1000;
    const res = store.recordAttempt(current.q, chosen, secs, hints, modeFor(plan), plan.timed);
    stats.current.xp += res.xp;
    if (res.isCorrect) stats.current.correct++;
    if (res.vaultEvent === 'fixed') stats.current.vaultFixed++;
    if (res.vaultEvent === 'added') stats.current.vaultAdded++;
    stats.current.details.push({ q: current.q, chosen, correct: res.isCorrect, seconds: secs });
    setRevealed(true);
    setShowWhy(!res.isCorrect || hints > 0);
    const pick = (xs: string[]) => xs[Math.floor(Math.random() * xs.length)];
    setFeedback({
      text: res.isCorrect ? pick(PRAISE) : pick(ENCOURAGE),
      xp: res.xp,
      vault:
        res.vaultEvent === 'fixed'
          ? 'Mistake fixed! It moves up the Vault ladder.'
          : res.vaultEvent === 'added'
            ? 'Saved to your Mistake Vault — we’ll practise it again soon.'
            : res.vaultEvent === 'still-learning'
              ? 'Still in the Vault. We’ll come back to it tomorrow.'
              : null,
    });
  };

  const next = () => {
    const n = idx + 1;
    if (n >= total) {
      const { badges } = store.completeSession(plan, { startedAt: started.current, questions: total, correct: stats.current.correct, xpEarned: stats.current.xp, vaultFixed: stats.current.vaultFixed });
      onComplete({ plan, questions: total, correct: stats.current.correct, xpEarned: stats.current.xp, vaultFixed: stats.current.vaultFixed, vaultAdded: stats.current.vaultAdded, startedAt: started.current, badges, details: stats.current.details });
      return;
    }
    setIdx(n);
    setChosen(null);
    setRevealed(false);
    setHints(0);
    setShowWhy(false);
    setFeedback(null);
    if (stretch === 'pending' && n >= Math.floor(total / 2)) setStretch('showing');
    if (flat[n].bi !== current.bi) setIntro(flat[n].bi);
  };

  const subj = subjectDef(current.q.subject);
  const style = SUBJECT_STYLE[current.q.subject];
  const target = plan.blocks.reduce((s, b) => s + b.minutes, 0) * 60;
  const pace = settings.stage >= 2 && revealed === false ? (Date.now() - qStart.current) / 1000 / current.q.targetSeconds : 0;

  return (
    <Shell
      onExit={onExit}
      title={plan.title}
      right={
        settings.stage === 3 && plan.timed ? (
          <span className="chip bg-white/15 text-base text-white">
            <Clock size={16} /> {fmtTime(Math.max(0, target - elapsed))}
          </span>
        ) : null
      }
    >
      {/* Friendly journey progress: footsteps along the trail, not a countdown */}
      <div className="mb-4">
        <div className="mb-1 flex justify-between text-sm text-slate-600">
          <span className="flex items-center gap-1">
            <Footprints size={16} /> {block?.title}
          </span>
          <span>
            {idx + 1} of {total}
          </span>
        </div>
        <div className="flex h-4 gap-1">
          {plan.blocks.map((b, bi) => {
            const start = plan.blocks.slice(0, bi).reduce((s, x) => s + x.questions.length, 0);
            const done = Math.min(b.questions.length, Math.max(0, idx - start + (revealed ? 1 : 0)));
            return (
              <div key={bi} className="relative flex-1 overflow-hidden rounded-full bg-trail-100" style={{ flexGrow: Math.max(1, b.questions.length) }}>
                <div className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-trail-500 to-sun-400 transition-all" style={{ width: `${(done / Math.max(1, b.questions.length)) * 100}%` }} />
              </div>
            );
          })}
        </div>
      </div>

      <div className="card animate-rise p-5 sm:p-7" key={idx}>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className={`chip ${style.soft} ${style.text}`}>
            {subj.emoji} {subj.short}
          </span>
          <span className="chip bg-slate-100 text-slate-600">{subTopicLabel(current.q.subTopic)}</span>
          {current.q.origin === 'imported' && <span className="chip bg-sky-50 text-sky-700">From your papers</span>}
          {settings.stage === 2 && !revealed && pace > 1.5 && <span className="chip bg-amber-50 text-amber-700">Take your time — then trust your first good idea</span>}
        </div>

        <QuestionStem q={current.q} passage={passage} />

        <div className="mt-5">
          <OptionsView options={current.q.options} chosen={chosen} answerIndex={current.q.answerIndex} revealed={revealed} onChoose={(i) => !revealed && setChosen(i)} disabled={revealed} />
        </div>

        {/* Progressive hints */}
        {!revealed && (
          <div className="mt-5 space-y-3">
            {hints >= 1 && (
              <div className="animate-rise rounded-2xl bg-sun-400/15 p-4 text-lg text-amber-900 ring-1 ring-sun-400/40">
                <span className="font-bold">Clue: </span>
                {current.q.clue}
              </div>
            )}
            {hints >= 2 && <WorkedAnswer q={current.q} />}
            <div className="flex flex-wrap gap-2">
              {hints === 0 && (
                <button className="btn-ghost" onClick={() => setHints(1)}>
                  <Lightbulb size={18} /> Show Clue
                </button>
              )}
              {hints === 1 && (
                <button className="btn-ghost" onClick={() => setHints(2)}>
                  <ListChecks size={18} /> Show Worked Answer
                </button>
              )}
              <button className="btn-primary ml-auto min-w-40" disabled={chosen === null} onClick={check}>
                <Check size={20} /> Check answer
              </button>
            </div>
          </div>
        )}

        {revealed && feedback && (
          <div className="mt-5 space-y-3 animate-rise">
            <div className={`flex flex-wrap items-center gap-3 rounded-2xl p-4 text-lg ${chosen === current.q.answerIndex ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}>
              {chosen === current.q.answerIndex ? <PartyPopper /> : <Sparkles />}
              <span className="font-bold">{feedback.text}</span>
              {chosen !== current.q.answerIndex && <span>The answer is {LETTERS[current.q.answerIndex]}.</span>}
              <span className="ml-auto chip bg-white text-trail-700">+{feedback.xp} XP</span>
            </div>
            {feedback.vault && <p className="px-1 text-slate-600">🔐 {feedback.vault}</p>}
            {showWhy ? (
              <WorkedAnswer q={current.q} title="Why is this the answer?" />
            ) : (
              <button className="btn-ghost" onClick={() => setShowWhy(true)}>
                Why is this the answer?
              </button>
            )}
            <div className="flex justify-end">
              <button className="btn-primary min-w-40" onClick={next} autoFocus>
                {idx + 1 >= total ? 'Finish' : 'Next'} <ChevronRight size={20} />
              </button>
            </div>
          </div>
        )}
      </div>

      {intro !== null && plan.blocks.length > 1 && (
        <Overlay>
          <div className="text-sm font-medium uppercase tracking-wider text-trail-600">Part {intro + 1} of {plan.blocks.length}</div>
          <h2 className="mt-1 text-2xl font-bold">{plan.blocks[intro].title}</h2>
          <p className="mt-1 text-slate-600">{plan.blocks[intro].subtitle}</p>
          <p className="mt-3 text-slate-500">
            About {plan.blocks[intro].minutes} minutes · {plan.blocks[intro].questions.length} questions
          </p>
          <button className="btn-sun mt-6 w-full text-lg" onClick={() => setIntro(null)}>
            Let’s go!
          </button>
        </Overlay>
      )}
      {stretch === 'showing' && intro === null && <StretchBreak onDone={() => setStretch('done')} />}
    </Shell>
  );
}

function WorkedAnswer({ q, title = 'Worked answer' }: { q: Question; title?: string }) {
  return (
    <div className="animate-rise rounded-2xl bg-trail-50 p-4 ring-1 ring-trail-100">
      <div className="mb-2 font-bold text-trail-700">{title}</div>
      <ol className="space-y-2">
        {q.workedSolution.map((s, i) => (
          <li key={i} className="flex gap-3 text-lg leading-relaxed">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-trail-600 text-sm font-bold text-white">{i + 1}</span>
            <span>{s}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function StretchBreak({ onDone }: { onDone: () => void }) {
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  const moves = ['Reach up high like a mountain 🏔️', 'Touch your toes 🦶', 'Roll your shoulders 🔄', 'Five star jumps ⭐', 'Shake out your hands 👐'];
  return (
    <Overlay>
      <div className="text-5xl">🤸</div>
      <h2 className="mt-2 text-2xl font-bold">Halfway! Stretch break</h2>
      <p className="mt-2 text-slate-600">Your brain works better after a quick move.</p>
      <ul className="mt-4 space-y-1 text-left text-lg">
        {moves.map((m) => (
          <li key={m}>• {m}</li>
        ))}
      </ul>
      <div className="mt-4 text-3xl font-bold text-trail-600">{left > 0 ? `${left}s` : 'Ready!'}</div>
      <button className="btn-primary mt-4 w-full" onClick={onDone}>
        {left > 0 ? 'Skip break' : 'Back to the mission'}
      </button>
    </Overlay>
  );
}

function Overlay({ children }: { children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-trail-900/60 p-4 backdrop-blur-sm">
      <div className="card animate-pop w-full max-w-md p-7 text-center">{children}</div>
    </div>
  );
}

function Shell({ children, onExit, title, right }: { children: React.ReactNode; onExit: () => void; title: string; right?: React.ReactNode }) {
  return (
    <div className="min-h-full">
      <header className="topo sticky top-0 z-30 text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-3">
          <button className="rounded-xl p-2 hover:bg-white/10" onClick={onExit} aria-label="Leave session">
            <X />
          </button>
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          {right}
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-5">{children}</main>
    </div>
  );
}

// =====================================================================================
// Mock player: GL answer-sheet mode with strict timing and no feedback until the end.
// =====================================================================================
function MockPlayer({ plan, onExit, onComplete }: Props) {
  const { passages } = useStore();
  const qs = useMemo(() => plan.blocks.flatMap((b) => b.questions), [plan]);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<Array<number | null>>(() => qs.map(() => null));
  const [sheet, setSheet] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const started = useRef(Date.now());
  const qStart = useRef(Date.now());
  const timeOn = useRef<number[]>(qs.map(() => 0));
  const limit = (plan.timeLimitMinutes ?? 50) * 60;
  const [now, setNow] = useState(Date.now());
  const done = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, limit - (now - started.current) / 1000);

  const go = (i: number) => {
    timeOn.current[idx] += (Date.now() - qStart.current) / 1000;
    qStart.current = Date.now();
    setIdx(i);
    setSheet(false);
  };

  const submit = (timedOut = false) => {
    if (done.current) return;
    done.current = true;
    timeOn.current[idx] += (Date.now() - qStart.current) / 1000;
    let correct = 0;
    let xp = 0;
    let fixed = 0;
    let added = 0;
    const details: SessionResult['details'] = [];
    qs.forEach((q, i) => {
      const a = answers[i];
      const res = store.recordAttempt(q, a ?? -1, Math.max(1, timeOn.current[i]), 0, 'mock', true);
      if (res.isCorrect) correct++;
      if (res.vaultEvent === 'fixed') fixed++;
      if (res.vaultEvent === 'added') added++;
      xp += res.xp;
      details.push({ q, chosen: a ?? -1, correct: res.isCorrect, seconds: timeOn.current[i] });
    });
    const { badges } = store.completeSession(plan, { startedAt: started.current, questions: qs.length, correct, xpEarned: xp, vaultFixed: fixed });
    onComplete({ plan, questions: qs.length, correct, xpEarned: xp, vaultFixed: fixed, vaultAdded: added, startedAt: started.current, badges, details, timedOut });
  };

  useEffect(() => {
    if (left <= 0) submit(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left]);

  const q = qs[idx];
  if (!q) return null;
  const passage = q.passageId ? [...plan.passages, ...passages].find((p) => p.id === q.passageId) : undefined;
  const answered = answers.filter((a) => a !== null).length;

  return (
    <Shell
      onExit={onExit}
      title={plan.title}
      right={
        <span className={`chip text-base ${left < 120 ? 'bg-rose-500 text-white' : 'bg-white/15 text-white'}`}>
          <Clock size={16} /> {fmtTime(left)}
        </span>
      }
    >
      <div className="mb-3 flex items-center justify-between text-sm text-slate-600">
        <span>
          Question {idx + 1} of {qs.length} · {answered} answered
        </span>
        <button className="btn-ghost !min-h-0 !py-2" onClick={() => setSheet((s) => !s)}>
          <ListChecks size={18} /> Answer sheet
        </button>
      </div>

      {sheet && (
        <div className="card mb-4 p-4">
          <div className="mb-2 text-sm font-medium text-slate-600">GL answer sheet — tap a number to jump to it</div>
          <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
            {qs.map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <button className={`w-8 text-right font-mono text-sm ${i === idx ? 'font-bold text-trail-700' : 'text-slate-500'}`} onClick={() => go(i)}>
                  {i + 1}
                </button>
                {LETTERS.slice(0, qs[i].options.length).map((L, j) => (
                  <button
                    key={L}
                    aria-label={`Question ${i + 1} option ${L}`}
                    onClick={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))}
                    className={`flex h-7 w-9 items-center justify-center rounded-full border text-xs font-bold ${answers[i] === j ? 'border-trail-700 bg-trail-700 text-white' : 'border-slate-300 text-slate-500'}`}
                  >
                    {L}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="card p-5 sm:p-7" key={idx}>
        <QuestionStem q={q} passage={passage} />
        <div className="mt-5">
          <OptionsView options={q.options} chosen={answers[idx]} answerIndex={q.answerIndex} revealed={false} onChoose={(i) => setAnswers((a) => a.map((x, k) => (k === idx ? i : x)))} />
        </div>
        <div className="mt-5 flex items-center gap-2">
          <button className="btn-ghost" disabled={idx === 0} onClick={() => go(idx - 1)}>
            <ChevronLeft size={18} /> Back
          </button>
          {idx + 1 < qs.length ? (
            <button className="btn-primary ml-auto" onClick={() => go(idx + 1)}>
              Next <ChevronRight size={18} />
            </button>
          ) : (
            <button className="btn-sun ml-auto" onClick={() => setConfirm(true)}>
              Finish paper
            </button>
          )}
        </div>
      </div>
      {confirm && (
        <Overlay>
          <h2 className="text-xl font-bold">Hand in your paper?</h2>
          <p className="mt-2 text-slate-600">
            You have answered {answered} of {qs.length} questions.
          </p>
          <div className="mt-5 flex gap-2">
            <button className="btn-ghost flex-1" onClick={() => setConfirm(false)}>
              Keep checking
            </button>
            <button className="btn-primary flex-1" onClick={() => submit(false)}>
              Hand in
            </button>
          </div>
        </Overlay>
      )}
    </Shell>
  );
}
