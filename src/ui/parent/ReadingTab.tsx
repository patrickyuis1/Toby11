import { Trash2 } from 'lucide-react';
import { store, useStore } from '../../data/store';
import type { AreaId, DayType, RoutineMode } from '../../types';
import { AREAS, DAY_TYPE_LABEL, DEFAULT_WEEK_PLAN, areaDef } from '../../curriculum/areas';
import { areaLastVisited, daysBetween, nextUp, readingThisWeek, staminaLevel, todaySuggestion, totalReadingMinutes } from '../../engines/routine';
import { HOW } from '../kid/BookLog';
import { dateKey } from '../../lib/util';

const Panel = ({ title, children, right }: { title: string; children: React.ReactNode; right?: React.ReactNode }) => (
  <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
    <div className="mb-3 flex items-center gap-2">
      <h2 className="text-lg font-bold">{title}</h2>
      <div className="ml-auto">{right}</div>
    </div>
    {children}
  </section>
);

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAY_TYPES: DayType[] = ['maths', 'reading', 'wordpower', 'explorer', 'booklog', 'warmup', 'free', 'rest'];
const MODES: Array<{ id: RoutineMode; label: string; help: string }> = [
  { id: 'alternate', label: 'Alternate automatically', help: 'After an app day the home screen suggests a Book Day, and after a Book Day it suggests the app area that has waited longest. Missed days simply carry on from where he left off.' },
  { id: 'weekly', label: 'Fixed weekly plan', help: 'You choose what each weekday is for. Missed days are never shown as overdue; the Next Up list just puts that area first.' },
  { id: 'free', label: 'Free choice', help: 'No daily suggestion. Toby picks any adventure; the Next Up list still highlights areas ready to explore.' },
];

const fmtDate = (t: number) => new Date(t).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/** Parent view of reading habits, the Word Vault and the app-day / book-day routine. */
export function ReadingTab() {
  const { data, mastery } = useStore();
  const s = data.settings;
  const today = dateKey();
  const suggestion = todaySuggestion(data, today);
  const total = totalReadingMinutes(data);
  const lvl = staminaLevel(total);
  const week = readingThisWeek(data, today);
  const logs = [...data.bookLogs].sort((a, b) => b.timestamp - a.timestamp);
  const words = [...data.words].sort((a, b) => b.addedAt - a.addedAt);
  const bookTitle = (id: string) => data.books.find((b) => b.id === id)?.title ?? '—';
  const wordOf = (id?: string) => (id ? data.words.find((w) => w.id === id)?.word : undefined);
  const predictions = data.bookLogs.filter((l) => l.promptKind === 'prediction');
  const checked = predictions.filter((l) => l.outcome);
  const discussed = data.bookLogs.filter((l) => l.discussed).length;
  const up = nextUp(data, mastery, today);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel title="Routine: app days and book days">
        <div className="rounded-xl bg-slate-50 p-3">
          <div className="text-sm text-slate-500">Today’s suggestion on Toby’s home screen</div>
          <div className="text-lg font-bold">
            {DAY_TYPE_LABEL[suggestion.type]} {suggestion.done && <span className="chip bg-emerald-100 text-emerald-800">done ✅</span>}
          </div>
          <div className="text-sm text-slate-500">{suggestion.reason}</div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <label className="text-sm text-slate-600" htmlFor="override">
              Change today only:
            </label>
            <select
              id="override"
              className="input !w-auto !min-h-0 py-1.5 text-sm"
              value={s.todayOverride?.date === today ? s.todayOverride.type : ''}
              onChange={(e) => store.updateSettings({ todayOverride: e.target.value ? { date: today, type: e.target.value as DayType } : null })}
            >
              <option value="">Automatic</option>
              {DAY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DAY_TYPE_LABEL[t]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 grid gap-2">
          {MODES.map((m) => (
            <label key={m.id} className={`flex cursor-pointer gap-3 rounded-xl p-3 ring-1 ${s.routineMode === m.id ? 'bg-trail-50 ring-trail-500' : 'ring-slate-200'}`}>
              <input type="radio" name="routine" className="mt-1" checked={s.routineMode === m.id} onChange={() => store.updateSettings({ routineMode: m.id })} />
              <span>
                <span className="block font-medium">{m.label}</span>
                <span className="text-sm text-slate-500">{m.help}</span>
              </span>
            </label>
          ))}
        </div>
        {s.routineMode === 'weekly' && (
          <div className="mt-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                <label key={d} className="flex items-center gap-2">
                  <span className="w-10 text-sm font-medium">{WEEKDAYS[d]}</span>
                  <select
                    className="input !min-h-0 py-1.5 text-sm"
                    value={s.weekPlan[d] ?? 'free'}
                    onChange={(e) => {
                      const plan = [...(s.weekPlan?.length === 7 ? s.weekPlan : DEFAULT_WEEK_PLAN)];
                      plan[d] = e.target.value as DayType;
                      store.updateSettings({ weekPlan: plan });
                    }}
                  >
                    {DAY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {DAY_TYPE_LABEL[t]}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
          </div>
        )}
      </Panel>

      <Panel title="Reading stamina">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Total minutes" value={String(total)} />
          <Kpi label="This week" value={`${week.minutes} min`} sub={`${week.days} book day${week.days === 1 ? '' : 's'}`} />
          <Kpi label="Stamina level" value={`${lvl.emoji} ${lvl.level}`} sub={lvl.name} />
          <Kpi label="Books finished" value={String(data.books.filter((b) => b.finishedAt).length)} sub={`${data.books.length} started`} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Kpi label="Words collected" value={String(data.words.length)} sub={`${data.words.filter((w) => w.how === 'clues').length} from clues`} />
          <Kpi label="Predictions" value={String(predictions.length)} sub={`${checked.length} checked`} />
          <Kpi label="Came true" value={String(checked.filter((l) => l.outcome === 'came-true').length)} />
          <Kpi label="Discussed with you" value={String(discussed)} />
        </div>
        <p className="mt-3 text-sm text-slate-500">
          Tip: when a prediction is logged, Toby is asked next time whether it came true. That “checking back” habit is exactly the evidence-and-inference skill the reading paper rewards.
        </p>
      </Panel>

      <Panel title="Area coverage (Next Up order)">
        <ul className="divide-y divide-slate-100">
          {up.map((u) => {
            const a = areaDef(u.area);
            const last = areaLastVisited(data, u.area);
            return (
              <li key={u.area} className="flex items-center gap-3 py-2">
                <span className="text-2xl">{a.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{a.name}</span>
                  <span className="block text-sm text-slate-500">
                    {last === null ? 'Not started yet' : `Last explored ${daysAgo(daysBetween(dateKey(last), today))}`}
                    {u.trailLabel ? ` · next trail: ${u.trailLabel}` : ''}
                  </span>
                </span>
                {u.total > 0 && (
                  <span className="text-sm text-slate-500">
                    {u.strong}/{u.total} strong
                  </span>
                )}
              </li>
            );
          })}
          {(['warmup'] as AreaId[]).map((id) => {
            const last = areaLastVisited(data, id);
            return (
              <li key={id} className="flex items-center gap-3 py-2">
                <span className="text-2xl">{areaDef(id).emoji}</span>
                <span className="flex-1">
                  <span className="block font-medium">{areaDef(id).name}</span>
                  <span className="block text-sm text-slate-500">{last === null ? 'Not used yet' : `Last used ${daysAgo(daysBetween(dateKey(last), today))} · ${data.sessions.filter((x) => x.kind === 'warmup').length} done`}</span>
                </span>
              </li>
            );
          })}
        </ul>
        <p className="mt-2 text-sm text-slate-500">{AREAS.length} home buttons. Toby only ever sees “Ready to explore” or “Explored”, never “overdue”.</p>
      </Panel>

      <Panel title={`Word Vault (${words.length})`}>
        {words.length ? (
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-slate-500">
                <tr>
                  <th className="py-1">Word</th>
                  <th>How</th>
                  <th>Meaning</th>
                  <th>Remembered</th>
                  <th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {words.map((w) => (
                  <tr key={w.id}>
                    <td className="py-1.5 font-medium">{w.word}</td>
                    <td title={HOW[w.how].label}>{HOW[w.how].emoji}</td>
                    <td>
                      <input className="w-full rounded border border-transparent px-1 hover:border-slate-200 focus:border-trail-500" defaultValue={w.meaning ?? ''} placeholder="add a meaning" onBlur={(e) => e.target.value !== (w.meaning ?? '') && store.updateWord(w.id, { meaning: e.target.value.trim() || undefined })} aria-label={`Meaning of ${w.word}`} />
                    </td>
                    <td>{w.remembered}×</td>
                    <td>
                      <button className="rounded p-1 text-slate-400 hover:text-red-600" onClick={() => store.deleteWord(w.id)} aria-label={`Delete ${w.word}`}>
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-slate-500">No words yet. They are added from the 📚 Book Log.</p>
        )}
        <p className="mt-2 text-sm text-slate-500">Words come back in the ⚡ warm-up after 1, 3, 7, 14 and 30 days. Adding a short meaning gives him a “peek at my note” option.</p>
      </Panel>

      <div className="lg:col-span-2">
        <Panel title="Book Log history">
          {logs.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-slate-500">
                  <tr>
                    <th className="py-1">Date</th>
                    <th>Book</th>
                    <th>Minutes</th>
                    <th>Word</th>
                    <th>Detective question</th>
                    <th>Toby’s note</th>
                    <th>Talked</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((l) => (
                    <tr key={l.id} className="align-top">
                      <td className="whitespace-nowrap py-1.5">{fmtDate(l.timestamp)}</td>
                      <td>
                        {bookTitle(l.bookId)}
                        {l.finishedBook ? ' 🏁' : ''}
                      </td>
                      <td>{l.minutes >= 20 ? '20+' : l.minutes}</td>
                      <td>{wordOf(l.wordId) ?? '—'}</td>
                      <td className="max-w-56">
                        {l.promptKind === 'prediction' ? '🔮 ' : l.promptKind === 'inference' ? '🕵️ ' : ''}
                        {l.prompt ?? '—'}
                        {l.outcome && <div className="text-xs text-violet-700">Checked: {l.outcome === 'came-true' ? 'came true ✅' : l.outcome === 'partly' ? 'partly 🌗' : 'something different 🔀'}</div>}
                      </td>
                      <td className="max-w-56 italic">{l.response ?? '—'}</td>
                      <td>{l.discussed ? '✅' : ''}</td>
                      <td>
                        <button className="rounded p-1 text-slate-400 hover:text-red-600" onClick={() => store.deleteBookLog(l.id)} aria-label="Delete this log">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-slate-500">No book sessions logged yet. After a physical reading session, tap 📚 Book Log on Toby’s home screen (it takes under 2 minutes).</p>
          )}
        </Panel>
      </div>
    </div>
  );
}

const daysAgo = (n: number) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`);

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-bold">{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}
