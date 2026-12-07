import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowDown, ArrowRight, ArrowUp, CalendarPlus, Check, Download, Upload, Trash2, Timer, Sparkles, KeyRound, Minus } from 'lucide-react';
import type { DailyPlan, SkillMastery, Stage, SubTopicId } from '../../types';
import { store, useStore } from '../../data/store';
import { STAGES, SUBJECTS, subTopicLabel, subTopicsFor, subjectDef } from '../../curriculum/taxonomy';
import { TIER_LABEL, rankWeakSpots, subjectSummary } from '../../engines/mastery';
import { coachingCards, DIAGNOSIS_LABEL } from '../../engines/coach';
import { buildMock } from '../../engines/planner';
import { addDays, dateKey, downloadFile, pct } from '../../lib/util';
import { SUBJECT_STYLE, TIER_STYLE } from '../common/subjectStyle';
import { BankTab } from './BankTab';
import { ImportTab } from './ImportTab';
import { ReadingTab } from './ReadingTab';

type Tab = 'overview' | 'reading' | 'mastery' | 'coaching' | 'bank' | 'import' | 'mock' | 'settings';
const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'reading', label: 'Reading & Routine' },
  { id: 'mastery', label: 'Mastery Heatmap' },
  { id: 'coaching', label: 'Coaching' },
  { id: 'bank', label: 'Question Bank' },
  { id: 'import', label: 'Import Papers' },
  { id: 'mock', label: 'Mock Tests' },
  { id: 'settings', label: 'Settings' },
];

export function ParentHub({ onExit, onLaunch }: { onExit: () => void; onLaunch: (p: DailyPlan) => void }) {
  const [tab, setTab] = useState<Tab>('overview');
  return (
    <div className="min-h-full bg-slate-50 pb-10">
      <header className="bg-slate-900 text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-4">
          <button className="rounded-xl p-2 hover:bg-white/10" onClick={onExit} aria-label="Back to Kid Mode">
            <ArrowLeft />
          </button>
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400">Parent Hub</div>
            <h1 className="text-xl font-bold">Coaching dashboard</h1>
          </div>
          <button className="btn ml-auto bg-white/10 !min-h-0 !py-2 text-sm hover:bg-white/20" onClick={onExit}>
            Lock & return to Kid Mode
          </button>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={`whitespace-nowrap rounded-t-xl px-4 py-2.5 text-sm font-medium ${tab === t.id ? 'bg-slate-50 text-slate-900' : 'text-slate-300 hover:text-white'}`}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        {tab === 'overview' && <Overview goto={setTab} />}
        {tab === 'reading' && <ReadingTab />}
        {tab === 'mastery' && <MasteryTab />}
        {tab === 'coaching' && <CoachingTab />}
        {tab === 'bank' && <BankTab onLaunch={onLaunch} />}
        {tab === 'import' && <ImportTab onDone={() => setTab('bank')} />}
        {tab === 'mock' && <MockTab onLaunch={onLaunch} />}
        {tab === 'settings' && <SettingsTab />}
      </main>
    </div>
  );
}

// ------------------------------------------------------------------ shared bits
export function TrendIcon({ t }: { t: SkillMastery['trend'] }) {
  if (t === 'up') return <ArrowUp size={16} className="text-emerald-600" aria-label="improving" />;
  if (t === 'down') return <ArrowDown size={16} className="text-rose-600" aria-label="slipping" />;
  if (t === 'flat') return <ArrowRight size={16} className="text-slate-400" aria-label="stalling" />;
  return <Minus size={16} className="text-slate-300" aria-label="no trend yet" />;
}

function AssignButton({ subTopic, compact }: { subTopic: SubTopicId; compact?: boolean }) {
  const { data } = useStore();
  const tomorrow = addDays(dateKey(), 1);
  const queued = data.assignments.some((a) => !a.consumed && a.subTopic === subTopic);
  if (queued)
    return (
      <span className="chip bg-emerald-100 px-3 py-1.5 text-emerald-800">
        <Check size={14} /> Queued
      </span>
    );
  return (
    <button className={`btn-primary ${compact ? '!min-h-0 !px-3 !py-1.5 text-sm' : 'text-sm'}`} onClick={() => store.assign(subTopic, tomorrow, 'Added from Parent Hub')}>
      <CalendarPlus size={16} /> {compact ? 'Assign' : 'Add to Tomorrow’s 30-Min Burst'}
    </button>
  );
}

const Panel = ({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
    <div className="mb-3 flex items-center gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="ml-auto">{right}</div>
    </div>
    {children}
  </section>
);

// ------------------------------------------------------------------ Overview
function Overview({ goto }: { goto: (t: Tab) => void }) {
  const { data, mastery } = useStore();
  const today = dateKey();
  const now = new Date();
  const mondayOffset = (now.getDay() + 6) % 7;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - mondayOffset));
  const last28 = Array.from({ length: 28 }, (_, i) => addDays(today, i - 27));
  const minutesOn = (d: string) => data.sessions.filter((s) => s.date === d).reduce((x, s) => x + s.minutes, 0);
  const weekMinutes = week.reduce((s, d) => s + minutesOn(d), 0);
  const weekAttempts = data.attempts.filter((a) => week.includes(dateKey(a.timestamp)));
  const weekAcc = weekAttempts.length ? weekAttempts.filter((a) => a.isCorrect).length / weekAttempts.length : null;
  const daysActive = week.filter((d) => data.sessions.some((s) => s.date === d)).length;
  const weak = rankWeakSpots(mastery).slice(0, 3);
  const pending = data.assignments.filter((a) => !a.consumed);
  const target = data.settings.dailyMinutes;

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <div className="grid gap-5 lg:col-span-2">
        <Panel title="This week">
          <div className="grid grid-cols-7 gap-2">
            {week.map((d) => {
              const m = minutesOn(d);
              const [, , dd] = d.split('-');
              const label = new Date(d + 'T12:00').toLocaleDateString('en-GB', { weekday: 'short' });
              return (
                <div key={d} className={`rounded-xl p-2 text-center ${d === today ? 'ring-2 ring-trail-500' : ''} ${m >= target ? 'bg-emerald-100' : m > 0 ? 'bg-amber-100' : d > today ? 'bg-slate-50' : 'bg-slate-100'}`}>
                  <div className="text-xs text-slate-500">{label}</div>
                  <div className="text-sm font-medium">{Number(dd)}</div>
                  <div className="mt-1 text-lg font-bold">{m || '–'}</div>
                  <div className="text-[10px] text-slate-500">min</div>
                </div>
              );
            })}
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Kpi label="Minutes this week" value={String(weekMinutes)} sub={`target ${target * 7}`} />
            <Kpi label="Days practised" value={`${daysActive}/7`} sub={`best streak ${data.rewards.bestStreak}`} />
            <Kpi label="Questions this week" value={String(weekAttempts.length)} sub={`${data.attempts.length} all time`} />
            <Kpi label="Accuracy this week" value={weekAcc === null ? '–' : pct(weekAcc)} sub={`${data.vault.filter((v) => !v.graduated).length} in Mistake Vault`} />
          </div>
          <div className="mt-4">
            <div className="mb-1 text-xs text-slate-500">Last 4 weeks</div>
            <div className="grid grid-cols-[repeat(28,minmax(0,1fr))] gap-1">
              {last28.map((d) => {
                const m = minutesOn(d);
                return <div key={d} title={`${d}: ${m} min`} className={`h-4 rounded ${m >= target ? 'bg-emerald-500' : m > 0 ? 'bg-amber-300' : 'bg-slate-200'}`} />;
              })}
            </div>
          </div>
        </Panel>

        <Panel title="Top 3 priority weak spots" right={<button className="text-sm text-trail-700 underline" onClick={() => goto('coaching')}>All coaching cards</button>}>
          {weak.length === 0 ? (
            <p className="text-slate-500">Not enough practice yet to spot weak areas. After a few daily missions this will fill in automatically (a topic needs at least 3 attempts).</p>
          ) : (
            <div className="grid gap-3">
              {weak.map((w, i) => (
                <div key={w.subTopic} className="flex flex-wrap items-center gap-3 rounded-xl bg-slate-50 p-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 font-bold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">
                      {subjectDef(w.subject).short} — {subTopicLabel(w.subTopic)}
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                      <span className={`chip ${TIER_STYLE[w.tier].chip}`}>{TIER_LABEL[w.tier]}</span> score {w.score} · {w.correct}/{w.attempts} correct <TrendIcon t={w.trend} />
                    </div>
                  </div>
                  <AssignButton subTopic={w.subTopic} />
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>

      <div className="grid content-start gap-5">
        <Panel title="Subjects">
          <div className="grid gap-3">
            {SUBJECTS.map((s) => {
              const sum = subjectSummary(mastery, s.id);
              return (
                <div key={s.id}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium">
                      {s.emoji} {s.label}
                    </span>
                    <span className="text-slate-500">
                      {sum.practised}/{sum.total} topics · avg {sum.practised ? sum.average : '–'}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-full ${SUBJECT_STYLE[s.id].bar}`} style={{ width: `${sum.average}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
        <Panel title="Queued for upcoming bursts">
          {pending.length === 0 ? (
            <p className="text-sm text-slate-500">Nothing queued. Use “Add to Tomorrow’s 30-Min Burst” on any weak spot.</p>
          ) : (
            <ul className="grid gap-2">
              {pending.map((a) => (
                <li key={a.id} className="flex items-center gap-2 text-sm">
                  <span className="flex-1">
                    {subTopicLabel(a.subTopic)} <span className="text-slate-400">· from {a.forDate}</span>
                  </span>
                  <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" onClick={() => store.removeAssignment(a.id)} aria-label="Remove">
                    <Trash2 size={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Stage">
          <p className="font-medium">{STAGES.find((s) => s.id === data.settings.stage)?.label}</p>
          <p className="mt-1 text-sm text-slate-500">{STAGES.find((s) => s.id === data.settings.stage)?.description}</p>
          <button className="mt-2 text-sm text-trail-700 underline" onClick={() => goto('settings')}>
            Change stage or daily minutes
          </button>
        </Panel>
      </div>
    </div>
  );
}

const Kpi = ({ label, value, sub }: { label: string; value: string; sub: string }) => (
  <div className="rounded-xl bg-slate-50 p-3">
    <div className="text-xs text-slate-500">{label}</div>
    <div className="text-2xl font-bold">{value}</div>
    <div className="text-xs text-slate-400">{sub}</div>
  </div>
);

// ------------------------------------------------------------------ Mastery heatmap
function MasteryTab() {
  const { mastery, data } = useStore();
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3 text-sm">
        {(['strong', 'developing', 'focus', 'new'] as const).map((t) => (
          <span key={t} className="flex items-center gap-1.5">
            <span className={`h-4 w-4 rounded ${TIER_STYLE[t].cell}`} /> {TIER_LABEL[t]} {t === 'strong' ? '(≥85)' : t === 'developing' ? '(65–84)' : t === 'focus' ? '(<65)' : ''}
          </span>
        ))}
        <span className="text-slate-500">· Score weighs recent accuracy, clue use and hesitation.</span>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        {SUBJECTS.map((s) => (
          <Panel key={s.id} title={`${s.emoji} ${s.label}`}>
            <div className="grid gap-1.5">
              {subTopicsFor(s.id).map((t) => {
                const m = mastery.get(t.id)!;
                const locked = t.minStage > data.settings.stage;
                return (
                  <div key={t.id} className={`grid grid-cols-[3rem_1fr_auto] items-center gap-3 rounded-lg p-1.5 hover:bg-slate-50 ${locked ? 'opacity-60' : ''}`}>
                    <span className={`flex h-9 items-center justify-center rounded-lg text-sm font-bold ${TIER_STYLE[m.tier].cell}`}>{m.tier === 'new' ? '–' : m.score}</span>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">
                        {t.label} {locked && <span className="text-xs text-slate-400">(Stage {t.minStage}+)</span>}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        {m.attempts ? (
                          <>
                            {m.correct}/{m.attempts} correct · clues {pct(m.hintRate)} · pace {m.avgTimeRatio.toFixed(1)}× <TrendIcon t={m.trend} />
                          </>
                        ) : (
                          'Not yet practised'
                        )}
                      </div>
                    </div>
                    <AssignButton subTopic={t.id} compact />
                  </div>
                );
              })}
            </div>
          </Panel>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Coaching
function CoachingTab() {
  const { mastery, data } = useStore();
  const cards = useMemo(() => coachingCards(mastery, data.attempts, 8), [mastery, data.attempts]);
  const [ai, setAi] = useState<{ loading: boolean; text: string; error: string }>({ loading: false, text: '', error: '' });

  const runAi = async () => {
    setAi({ loading: true, text: '', error: '' });
    try {
      const summary = {
        stage: data.settings.stage,
        weekMinutes: data.sessions.filter((s) => s.date >= addDays(dateKey(), -6)).reduce((x, s) => x + s.minutes, 0),
        cards: cards.map((c) => ({ topic: c.title, diagnosis: DIAGNOSIS_LABEL[c.diagnosis], why: c.why })),
        strong: [...mastery.values()].filter((m) => m.tier === 'strong').map((m) => subTopicLabel(m.subTopic)),
      };
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(data.settings.geminiModel)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': data.settings.geminiApiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: `You are a warm, practical 11+ tutor writing to a parent of an 8-year-old preparing calmly for the GL Assessment 11+ (Trafford/AGSB) about two years ahead. In under 180 words, summarise this week's progress and give 3 concrete, low-pressure actions. No headings. Data: ${JSON.stringify(summary)}` }] }],
        }),
      });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      const j = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
      setAi({ loading: false, text: j.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '', error: '' });
    } catch (e) {
      setAi({ loading: false, text: '', error: (e as Error).message });
    }
  };

  return (
    <div className="grid gap-5">
      <Panel
        title="Weekly coaching cards"
        right={
          data.settings.geminiApiKey ? (
            <button className="btn-ghost !min-h-0 !py-2 text-sm" onClick={runAi} disabled={ai.loading}>
              <Sparkles size={16} /> {ai.loading ? 'Writing…' : 'AI weekly summary'}
            </button>
          ) : null
        }
      >
        <p className="text-sm text-slate-500">Each card explains why a topic is slipping (pace, clue reliance, rushing, hesitation or a concept gap), with one concrete action and an offline idea.</p>
        {ai.text && <div className="mt-3 whitespace-pre-line rounded-xl bg-violet-50 p-4 text-sm text-violet-950 ring-1 ring-violet-200">{ai.text}</div>}
        {ai.error && <div className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">AI summary failed: {ai.error}</div>}
      </Panel>
      {cards.length === 0 && <p className="text-slate-500">No weak spots yet. Cards appear once a topic has at least 3 attempts and is below Strong.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {cards.map((c) => (
          <article key={c.subTopic} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
            <div className="flex items-start gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-bold text-white">{c.priority}</span>
              <div className="flex-1">
                <h3 className="font-bold">{c.title}</h3>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <span className={`chip ${TIER_STYLE[c.tier].chip}`}>{TIER_LABEL[c.tier]}</span>
                  <span className="chip bg-slate-100 text-slate-700">{DIAGNOSIS_LABEL[c.diagnosis]}</span>
                </div>
              </div>
            </div>
            <dl className="mt-3 grid gap-2 text-sm">
              <div>
                <dt className="font-medium text-slate-500">Why</dt>
                <dd>{c.why}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Action</dt>
                <dd>{c.action}</dd>
              </div>
              <div>
                <dt className="font-medium text-slate-500">Offline tip</dt>
                <dd>{c.offlineTip}</dd>
              </div>
              <div className="text-xs text-slate-400">{c.evidence}</div>
            </dl>
            <div className="mt-3">
              <AssignButton subTopic={c.subTopic} />
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ Mock tests
function MockTab({ onLaunch }: { onLaunch: (p: DailyPlan) => void }) {
  const state = useStore();
  const mocks = state.data.sessions.filter((s) => s.kind === 'mock').slice(-10).reverse();
  const launch = (size: 'full' | 'mini') => onLaunch(buildMock({ data: state.data, bank: state.bank, passages: state.passages, mastery: state.mastery }, size));
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="GL-style mock papers">
        <p className="text-sm text-slate-600">
          Mocks use strict GL timing, an A–E answer sheet, and no feedback until the paper is handed in, followed by a speed-accuracy benchmark. They are designed for Stage 3 (Year 6) but a mini mock can be a fun “real test” experience earlier.
        </p>
        {state.data.settings.stage < 3 && <p className="mt-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{state.data.settings.childName} is on Stage {state.data.settings.stage}. Full timed mocks are best saved for Year 6; try a mini mock first.</p>}
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <button className="btn-ghost flex-col !items-start !py-4 text-left" onClick={() => launch('mini')}>
            <span className="flex items-center gap-2 font-bold">
              <Timer size={18} /> Mini mock
            </span>
            <span className="text-sm text-slate-500">16 questions · 15 minutes</span>
          </button>
          <button className="btn-primary flex-col !items-start !py-4 text-left" onClick={() => launch('full')}>
            <span className="flex items-center gap-2 font-bold">
              <Timer size={18} /> Full mock paper
            </span>
            <span className="text-sm text-trail-100">48 questions · 50 minutes</span>
          </button>
        </div>
        <p className="mt-3 text-xs text-slate-500">To run a mock from a specific imported paper, use Question Bank → Paper Library → “Timed mock”.</p>
      </Panel>
      <Panel title="Recent mock results">
        {mocks.length === 0 ? (
          <p className="text-sm text-slate-500">No mocks taken yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-slate-500">
              <tr>
                <th className="py-1">Date</th>
                <th>Paper</th>
                <th>Score</th>
                <th>Minutes</th>
              </tr>
            </thead>
            <tbody>
              {mocks.map((m) => (
                <tr key={m.id} className="border-t border-slate-100">
                  <td className="py-1.5">{m.date}</td>
                  <td>{m.title}</td>
                  <td>
                    {m.correct}/{m.questions} ({pct(m.correct / Math.max(1, m.questions))})
                  </td>
                  <td>{m.minutes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Panel>
    </div>
  );
}

// ------------------------------------------------------------------ Settings
function SettingsTab() {
  const { data, storage } = useStore();
  const s = data.settings;
  const [pin, setPin] = useState('');
  const [msg, setMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const restore = async (file: File) => {
    try {
      await store.restoreBackup(JSON.parse(await file.text()));
      setMsg('Backup restored.');
    } catch (e) {
      setMsg((e as Error).message);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Learner">
        <label className="label" htmlFor="child-name">
          Child’s name
        </label>
        <input id="child-name" className="input" value={s.childName} onChange={(e) => store.updateSettings({ childName: e.target.value })} />
        <div className="mt-4">
          <span className="label">Stage</span>
          <div className="grid gap-2">
            {STAGES.map((st) => (
              <label key={st.id} className={`flex cursor-pointer gap-3 rounded-xl p-3 ring-1 ${s.stage === st.id ? 'bg-trail-50 ring-trail-500' : 'ring-slate-200'}`}>
                <input type="radio" name="stage" checked={s.stage === st.id} onChange={() => store.updateSettings({ stage: st.id as Stage })} className="mt-1" />
                <span>
                  <span className="block font-medium">{st.label}</span>
                  <span className="text-sm text-slate-500">{st.description}</span>
                </span>
              </label>
            ))}
          </div>
        </div>
      </Panel>
      <div className="grid content-start gap-5">
        <Panel title="Daily burst">
          <label className="label" htmlFor="minutes">
            Daily burst length: <b>{s.dailyMinutes} minutes</b>
          </label>
          <input id="minutes" type="range" min={15} max={45} step={5} value={s.dailyMinutes} onChange={(e) => store.updateSettings({ dailyMinutes: Number(e.target.value) })} className="w-full accent-teal-700" />
          <p className="text-xs text-slate-500">Blocks scale with the length: warm-up ⅙, core skill ½, sprint ⅓.</p>
          <label className="mt-4 flex items-center gap-3">
            <input type="checkbox" checked={s.stretchBreak} onChange={(e) => store.updateSettings({ stretchBreak: e.target.checked })} className="h-5 w-5 accent-teal-700" />
            Offer a 1-minute stretch break halfway
          </label>
        </Panel>
        <Panel title="Parent PIN">
          <div className="flex gap-2">
            <input className="input" inputMode="numeric" maxLength={4} placeholder="New 4-digit PIN" value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))} />
            <button
              className="btn-primary"
              disabled={pin.length !== 4}
              onClick={() => {
                store.updateSettings({ pin });
                setPin('');
                setMsg('PIN updated.');
              }}
            >
              <KeyRound size={16} /> Save
            </button>
          </div>
          {s.pin === '1234' && <p className="mt-2 text-xs text-amber-700">You are still using the default PIN 1234.</p>}
        </Panel>
        <Panel title="AI extraction (optional)">
          <label className="label" htmlFor="gkey">
            Gemini API key
          </label>
          <input id="gkey" className="input font-mono" type="password" autoComplete="off" placeholder="Paste your own key to enable AI parsing" value={s.geminiApiKey} onChange={(e) => store.updateSettings({ geminiApiKey: e.target.value.trim() })} />
          <label className="label mt-3" htmlFor="gmodel">
            Model
          </label>
          <input id="gmodel" className="input font-mono" value={s.geminiModel} onChange={(e) => store.updateSettings({ geminiModel: e.target.value.trim() })} />
          <p className="mt-2 text-xs text-slate-500">The key is stored only on this device. When you use AI extraction, the pasted paper text is sent to Google’s Gemini API. Everything else works offline without it.</p>
        </Panel>
        <Panel title="Backup & restore">
          <div className="flex flex-wrap gap-2">
            <button className="btn-primary" onClick={() => downloadFile(`toby-11plus-backup-${dateKey()}.json`, JSON.stringify(store.exportBackup(), null, 1))}>
              <Download size={16} /> Download backup
            </button>
            <label className="btn-ghost">
              <Upload size={16} /> Restore from file
              <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
            </label>
          </div>
          <p className="mt-2 text-xs text-slate-500">Progress is saved on this device ({storage === 'indexeddb' ? 'IndexedDB' : storage === 'localstorage' ? 'browser storage' : 'memory only — download a backup!'}). Download a backup regularly so nothing is lost.</p>
          <div className="mt-4 border-t border-slate-100 pt-4">
            {!confirmReset ? (
              <button className="btn-danger text-sm" onClick={() => setConfirmReset(true)}>
                <Trash2 size={16} /> Reset progress…
              </button>
            ) : (
              <div className="rounded-xl bg-rose-50 p-3 text-sm">
                <p>This clears all attempts, streaks, XP, badges and the Mistake Vault. Imported papers and the Book Log / Word Vault are kept. Download a backup first if unsure.</p>
                <div className="mt-2 flex gap-2">
                  <button className="btn-ghost text-sm" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </button>
                  <button
                    className="btn-danger text-sm"
                    onClick={async () => {
                      await store.resetProgress(true);
                      setConfirmReset(false);
                      setMsg('Progress reset.');
                    }}
                  >
                    Yes, reset progress
                  </button>
                </div>
              </div>
            )}
          </div>
          {msg && <p className="mt-3 text-sm font-medium text-trail-700">{msg}</p>}
        </Panel>
      </div>
    </div>
  );
}
