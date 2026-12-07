import { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Plus } from 'lucide-react';
import { store, useStore } from '../../data/store';
import type { BookLog, WordHow } from '../../types';
import { BADGES } from '../../engines/rewards';
import { nextDetectivePrompt, predictionsToCheck, readingThisWeek, staminaLevel, totalReadingMinutes, WORD_INTERVALS } from '../../engines/routine';

const MINUTES: Array<{ v: number; label: string; emoji: string }> = [
  { v: 10, label: '10 mins', emoji: '🐢' },
  { v: 15, label: '15 mins', emoji: '🐇' },
  { v: 20, label: '20+ mins', emoji: '🚀' },
];

export const HOW: Record<WordHow, { label: string; emoji: string }> = {
  clues: { label: 'Sentence clues', emoji: '🧩' },
  lookup: { label: 'Looked it up', emoji: '📕' },
  favourite: { label: 'Favourite word', emoji: '❤️' },
};

const OUTCOMES: Array<{ v: NonNullable<BookLog['outcome']>; label: string }> = [
  { v: 'came-true', label: '✅ It came true!' },
  { v: 'partly', label: '🌗 Partly' },
  { v: 'different', label: '🔀 Something different happened' },
];

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <header className="topo text-white">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-4">
        <button className="rounded-xl p-2 hover:bg-white/10" onClick={onBack} aria-label="Back">
          <ArrowLeft />
        </button>
        <h1 className="text-xl font-bold">{title}</h1>
      </div>
    </header>
  );
}

export function StaminaMeter({ compact = false }: { compact?: boolean }) {
  const { data } = useStore();
  const total = totalReadingMinutes(data);
  const lvl = staminaLevel(total);
  const week = readingThisWeek(data);
  return (
    <div className={compact ? '' : 'card p-5'}>
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-2xl">{lvl.emoji}</div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold uppercase tracking-wider text-rose-700">Reading Stamina</div>
          <div className="font-bold">
            Level {lvl.level}: {lvl.name}
          </div>
        </div>
        <div className="text-right text-sm text-slate-600">
          <div className="text-xl font-bold text-ink">{total}</div>
          mins read
        </div>
      </div>
      <div className="mt-3 h-4 overflow-hidden rounded-full bg-rose-100" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(lvl.progress * 100)} aria-label="Reading stamina">
        <div className="h-full rounded-full bg-gradient-to-r from-rose-400 to-amber-400 transition-all" style={{ width: `${Math.max(4, lvl.progress * 100)}%` }} />
      </div>
      <div className="mt-1 flex justify-between text-sm text-slate-500">
        <span>
          This week: {week.minutes} mins on {week.days} day{week.days === 1 ? '' : 's'}
        </span>
        {lvl.next && (
          <span>
            {lvl.need - lvl.into} mins to {lvl.next.emoji} {lvl.next.name}
          </span>
        )}
      </div>
    </div>
  );
}

/** 📚 Book Log: a quick (under 2 minutes) debrief after reading a physical book. */
export function BookLogView({ onBack, onWordVault }: { onBack: () => void; onWordVault: () => void }) {
  const { data } = useStore();
  const reading = useMemo(() => [...data.books].filter((b) => !b.finishedAt).sort((a, b) => lastUsed(b.id) - lastUsed(a.id)), [data.books]); // eslint-disable-line react-hooks/exhaustive-deps
  function lastUsed(bookId: string) {
    const l = [...data.bookLogs].reverse().find((x) => x.bookId === bookId);
    return l?.timestamp ?? data.books.find((b) => b.id === bookId)?.startedAt ?? 0;
  }

  const [step, setStep] = useState(0);
  const [bookId, setBookId] = useState<string | null>(reading[0]?.id ?? null);
  const [adding, setAdding] = useState(reading.length === 0);
  const [newTitle, setNewTitle] = useState('');
  const [minutes, setMinutes] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const [word, setWord] = useState('');
  const [how, setHow] = useState<WordHow | null>(null);
  const [meaning, setMeaning] = useState('');
  const [check, setCheck] = useState<NonNullable<BookLog['outcome']> | null>(null);
  const [discussed, setDiscussed] = useState(false);
  const [response, setResponse] = useState('');
  const [result, setResult] = useState<ReturnType<typeof store.logBookSession> | null>(null);
  const prompt = useMemo(() => nextDetectivePrompt(data.bookLogs), []); // eslint-disable-line react-hooks/exhaustive-deps

  const toCheck = bookId ? predictionsToCheck(data.bookLogs, bookId).slice(-1)[0] : undefined;
  const book = data.books.find((b) => b.id === bookId);

  const confirmBook = () => {
    if (adding) {
      if (!newTitle.trim()) return;
      const b = store.addBook(newTitle);
      setBookId(b.id);
      setAdding(false);
    }
    setStep(1);
  };

  const save = () => {
    if (!bookId || minutes === null) return;
    const res = store.logBookSession({
      bookId,
      minutes,
      finishedBook: finished,
      word: word.trim() ? { word: word.trim(), how: how ?? 'favourite', meaning } : undefined,
      prompt: { id: prompt.id, kind: prompt.kind, text: prompt.text },
      response,
      discussed,
      checks: toCheck && check ? [{ logId: toCheck.id, outcome: check }] : [],
    });
    setResult(res);
    setStep(3);
  };

  const steps = ['Stamina', 'Word Detective', 'Detective Question'];

  return (
    <div className="min-h-full pb-10">
      <Header title="📚 Book Log" onBack={onBack} />
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-5">
        {step < 3 && (
          <>
            <StaminaMeter />
            <ol className="flex items-center gap-2" aria-label="Book Log steps">
              {steps.map((s, i) => (
                <li key={s} className={`flex flex-1 items-center gap-2 rounded-full px-3 py-1.5 text-sm font-medium ${i === step ? 'bg-rose-500 text-white' : i < step ? 'bg-rose-100 text-rose-800' : 'bg-white text-slate-500 ring-1 ring-slate-200'}`}>
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/30 text-xs">{i < step ? '✓' : i + 1}</span>
                  <span className="truncate">{s}</span>
                </li>
              ))}
            </ol>
          </>
        )}

        {step === 0 && (
          <section className="card animate-rise space-y-5 p-5">
            <div>
              <h2 className="text-xl font-bold">1. Which book did you read?</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {reading.map((b) => (
                  <button key={b.id} onClick={() => (setBookId(b.id), setAdding(false))} className={`btn !min-h-0 py-2.5 ${bookId === b.id && !adding ? 'bg-rose-500 text-white' : 'bg-white ring-1 ring-slate-200'}`}>
                    📘 {b.title}
                  </button>
                ))}
                <button onClick={() => setAdding(true)} className={`btn !min-h-0 py-2.5 ${adding ? 'bg-rose-500 text-white' : 'bg-white ring-1 ring-slate-200'}`}>
                  <Plus size={18} /> New book
                </button>
              </div>
              {adding && (
                <input className="input mt-3 text-lg" autoFocus placeholder="Book title, e.g. The Iron Man" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} aria-label="New book title" />
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold">2. How long did you read for?</h2>
              <div className="mt-3 grid grid-cols-3 gap-3">
                {MINUTES.map((m) => (
                  <button key={m.v} onClick={() => setMinutes(m.v)} className={`rounded-2xl p-4 text-center ring-2 transition ${minutes === m.v ? 'bg-rose-50 ring-rose-500' : 'bg-white ring-slate-200 hover:ring-rose-300'}`}>
                    <div className="text-3xl">{m.emoji}</div>
                    <div className="mt-1 text-lg font-bold">{m.label}</div>
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-3 text-lg">
              <input type="checkbox" className="h-6 w-6 accent-rose-500" checked={finished} onChange={(e) => setFinished(e.target.checked)} />
              🏁 I finished this book!
            </label>
            <button className="btn-primary w-full py-4 text-lg" disabled={minutes === null || (adding ? !newTitle.trim() : !bookId)} onClick={confirmBook}>
              Next <ChevronRight />
            </button>
          </section>
        )}

        {step === 1 && (
          <section className="card animate-rise space-y-4 p-5">
            <div>
              <h2 className="text-xl font-bold">🔎 Word Detective</h2>
              <p className="text-slate-600">Did you spot an interesting or tricky word in {book ? <i>{book.title}</i> : 'your book'}?</p>
            </div>
            <input className="input text-xl" placeholder="Type one word…" value={word} onChange={(e) => setWord(e.target.value)} aria-label="Interesting word" autoCapitalize="off" />
            <div>
              <div className="mb-2 font-medium">How did you work it out?</div>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(HOW) as WordHow[]).map((k) => (
                  <button key={k} onClick={() => setHow(k)} className={`rounded-2xl p-3 text-center ring-2 transition ${how === k ? 'bg-amber-50 ring-amber-500' : 'bg-white ring-slate-200 hover:ring-amber-300'}`}>
                    <div className="text-2xl">{HOW[k].emoji}</div>
                    <div className="text-sm font-bold sm:text-base">{HOW[k].label}</div>
                  </button>
                ))}
              </div>
            </div>
            <input className="input" placeholder="What does it mean? (optional, a few words)" value={meaning} onChange={(e) => setMeaning(e.target.value)} aria-label="Meaning (optional)" />
            <div className="flex gap-3">
              <button className="btn-ghost flex-1" onClick={() => (setWord(''), setStep(2))}>
                No word today
              </button>
              <button className="btn-primary flex-1" disabled={!word.trim()} onClick={() => setStep(2)}>
                Save to Word Vault <ChevronRight />
              </button>
            </div>
          </section>
        )}

        {step === 2 && (
          <section className="card animate-rise space-y-4 p-5">
            {toCheck && (
              <div className="rounded-2xl bg-violet-50 p-4 ring-1 ring-violet-200">
                <div className="font-bold text-violet-900">🔮 Prediction check!</div>
                <p className="mt-1 text-violet-900">
                  Last time you predicted: <i>“{toCheck.response || 'something you talked about with your grown-up'}”</i>. Did it come true?
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {OUTCOMES.map((o) => (
                    <button key={o.v} onClick={() => setCheck(check === o.v ? null : o.v)} className={`btn !min-h-0 py-2 text-sm ${check === o.v ? 'bg-violet-600 text-white' : 'bg-white ring-1 ring-violet-200'}`}>
                      {o.label}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-sm text-violet-700">Not got there yet? Just skip it and check next time.</p>
              </div>
            )}
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-rose-700">{prompt.kind === 'prediction' ? '🔮 Prediction' : '🕵️ Inference'} detective question</div>
              <h2 className="mt-1 text-2xl font-bold">{prompt.text}</h2>
              <p className="mt-1 text-slate-600">Talk it through with your grown-up. Try: “{prompt.starter}”</p>
            </div>
            <button onClick={() => setDiscussed(!discussed)} className={`btn w-full py-4 text-lg ring-2 ${discussed ? 'bg-emerald-500 text-white ring-emerald-500' : 'bg-white text-emerald-800 ring-emerald-300'}`} aria-pressed={discussed}>
              {discussed ? <Check /> : null} Discussed with Parent ✅
            </button>
            <input className="input" placeholder="A few words to remember it by (optional)" value={response} maxLength={140} onChange={(e) => setResponse(e.target.value)} aria-label="Short answer (optional)" />
            <button className="btn-primary w-full py-4 text-lg" onClick={save}>
              Save my Book Log 🎉
            </button>
          </section>
        )}

        {step === 3 && result && (
          <section className="card animate-pop overflow-hidden text-center">
            <div className="bg-gradient-to-br from-rose-400 to-amber-300 p-6 text-white">
              <div className="text-6xl">📚</div>
              <h2 className="mt-2 text-3xl font-bold">Book Log saved!</h2>
              <p className="mt-1 text-white/90">
                +{result.xp} XP · {result.log.minutes}
                {result.log.minutes >= 20 ? '+' : ''} minutes of reading stamina
              </p>
            </div>
            <div className="space-y-4 p-5">
              <StaminaMeter compact />
              {result.word && (
                <p className="text-lg">
                  🔎 <b>{result.word.word}</b> is now in your Word Vault. It will pop up in a warm-up in {WORD_INTERVALS[0]} day.
                </p>
              )}
              {check && <p className="text-lg">🔮 Prediction checked. Great detective work!</p>}
              {result.badges.length > 0 && (
                <div>
                  <div className="font-bold">New badge{result.badges.length > 1 ? 's' : ''}!</div>
                  <div className="mt-3 flex flex-wrap justify-center gap-3">
                    {result.badges.map((id) => {
                      const b = BADGES.find((x) => x.id === id);
                      return b ? (
                        <div key={id} className="animate-pop rounded-2xl bg-sun-400/20 px-4 py-3">
                          <div className="text-4xl">{b.emoji}</div>
                          <div className="font-bold">{b.name}</div>
                          <div className="text-sm text-slate-600">{b.description}</div>
                        </div>
                      ) : null;
                    })}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap justify-center gap-3">
                <button className="btn-ghost" onClick={onWordVault}>
                  🔎 Open Word Vault
                </button>
                <button className="btn-primary" onClick={onBack}>
                  Back to base camp
                </button>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

/** 🔎 Word Vault: every word Toby has spotted in his own books. */
export function WordVaultView({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const words = [...data.words].sort((a, b) => b.addedAt - a.addedAt);
  const bookTitle = (id: string) => data.books.find((b) => b.id === id)?.title ?? 'a book';
  return (
    <div className="min-h-full pb-10">
      <Header title="🔎 Word Vault" onBack={onBack} />
      <main className="mx-auto max-w-3xl space-y-4 px-4 py-5">
        <div className="card p-5">
          <p className="text-lg">
            Every word you spot in a real book lives here. They pop up in your <b>⚡ 5-Min Warm-Up</b> so they become your words for good.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="chip bg-amber-100 px-3 py-1 text-base text-amber-900">{words.length} words collected</span>
            <span className="chip bg-emerald-100 px-3 py-1 text-base text-emerald-800">{words.filter((w) => w.remembered > 0).length} remembered in warm-ups</span>
            <span className="chip bg-sky-100 px-3 py-1 text-base text-sky-800">{words.filter((w) => w.how === 'clues').length} cracked from clues</span>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {words.map((w) => (
            <div key={w.id} className="card p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="text-2xl font-bold">{w.word}</div>
                <span className="chip bg-slate-100 text-slate-700" title={HOW[w.how].label}>
                  {HOW[w.how].emoji} {HOW[w.how].label}
                </span>
              </div>
              {w.meaning && <p className="mt-1 text-slate-700">{w.meaning}</p>}
              <div className="mt-2 flex items-center justify-between text-sm text-slate-500">
                <span className="truncate">📘 {bookTitle(w.bookId)}</span>
                <span className="flex gap-1" title="Memory ladder">
                  {WORD_INTERVALS.map((d, i) => (
                    <span key={d} className={`h-2.5 w-4 rounded-full ${i < w.step || (i === 0 && w.remembered > 0) ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  ))}
                </span>
              </div>
            </div>
          ))}
        </div>
        {!words.length && <p className="p-6 text-center text-slate-500">No words yet. Use the 📚 Book Log after reading to save your first one!</p>}
      </main>
    </div>
  );
}
