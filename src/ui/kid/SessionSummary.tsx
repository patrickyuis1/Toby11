import { useMemo } from 'react';
import { Home, Trophy, Clock, Target } from 'lucide-react';
import type { SessionResult } from './SessionPlayer';
import { BADGES } from '../../engines/rewards';
import { subTopicLabel, subjectDef } from '../../curriculum/taxonomy';
import { LETTERS } from '../../lib/util';
import { sessionBonus, useStore } from '../../data/store';
import { todaySuggestion } from '../../engines/routine';
import { DAY_TYPE_LABEL } from '../../curriculum/areas';
import { addDays, dateKey } from '../../lib/util';

function Confetti() {
  const pieces = useMemo(
    () =>
      Array.from({ length: 36 }, (_, i) => ({
        left: Math.random() * 100,
        delay: Math.random() * 1.5,
        dur: 2.5 + Math.random() * 2,
        color: ['#f59e0b', '#14917f', '#8b5cf6', '#0ea5e9', '#f43f5e'][i % 5],
      })),
    [],
  );
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      {pieces.map((p, i) => (
        <span key={i} className="absolute top-0 h-3 w-2 rounded-sm" style={{ left: `${p.left}%`, background: p.color, animation: `confetti ${p.dur}s ${p.delay}s ease-in forwards` }} />
      ))}
    </div>
  );
}

export function SessionSummary({ result, onHome }: { result: SessionResult; onHome: () => void }) {
  const { data } = useStore();
  const minutes = Math.max(1, Math.round((Date.now() - result.startedAt) / 60000));
  const isMock = result.plan.kind === 'mock';
  const avgSecs = result.details.length ? result.details.reduce((s, d) => s + d.seconds, 0) / result.details.length : 0;
  const targetAvg = result.details.length ? result.details.reduce((s, d) => s + d.q.targetSeconds, 0) / result.details.length : 0;
  const bySubject = ['maths', 'english', 'vr', 'nvr', 'explorer']
    .map((s) => {
      const list = result.details.filter((d) => d.q.subject === s);
      return { s, n: list.length, c: list.filter((d) => d.correct).length };
    })
    .filter((x) => x.n);

  return (
    <div className="min-h-full">
      {!isMock && <Confetti />}
      <main className="mx-auto max-w-3xl px-4 py-8">
        <div className="card animate-pop overflow-hidden text-center">
          <div className="topo px-6 py-8 text-white">
            <div className="text-6xl">{isMock ? '📝' : '🏆'}</div>
            <h1 className="mt-3 text-3xl font-bold">{isMock ? 'Paper complete!' : result.plan.kind === 'warmup' ? `Warm-up done, ${data.settings.childName}! ⚡` : `Adventure complete, ${data.settings.childName}!`}</h1>
            <p className="mt-2 text-trail-100">{isMock ? (result.timedOut ? 'Time ran out — the paper was handed in for you.' : 'Well done for working through a full paper.') : 'You showed up and did the work. That’s what makes explorers strong.'}</p>
          </div>
          <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
            <Stat icon={<Target />} label="Correct" value={`${result.correct}/${result.questions}`} />
            <Stat icon={<Clock />} label="Minutes" value={String(minutes)} />
            <Stat icon={<Trophy />} label="XP earned" value={`+${result.xpEarned + sessionBonus(result.plan)}`} />
            <Stat icon={<span>🔐</span>} label="Mistakes fixed" value={String(result.vaultFixed)} />
          </div>
          {result.badges.length > 0 && (
            <div className="border-t border-slate-100 p-5">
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
          {result.vaultAdded > 0 && <p className="px-5 pb-4 text-slate-600">🔐 {result.vaultAdded} question{result.vaultAdded > 1 ? 's' : ''} saved to your Mistake Vault for a quick review in the coming days.</p>}
        </div>

        {isMock && (
          <div className="card mt-5 p-5">
            <h2 className="text-lg font-bold">Speed & accuracy benchmark</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="text-sm text-slate-500">Average time per question</div>
                <div className="text-2xl font-bold">{Math.round(avgSecs)}s</div>
                <div className="text-sm text-slate-500">GL target ≈ {Math.round(targetAvg)}s · {avgSecs <= targetAvg ? 'on pace ✅' : 'a little slow — speed comes with practice'}</div>
              </div>
              <div className="rounded-2xl bg-slate-50 p-4">
                <div className="text-sm text-slate-500">By subject</div>
                {bySubject.map((x) => (
                  <div key={x.s} className="flex justify-between">
                    <span>{subjectDef(x.s as 'maths').short}</span>
                    <span className="font-medium">
                      {x.c}/{x.n}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <h3 className="mt-5 font-bold">Answer review</h3>
            <div className="mt-2 divide-y divide-slate-100">
              {result.details.map((d, i) => (
                <div key={i} className="flex items-center gap-3 py-2 text-sm">
                  <span className="w-6 text-right font-mono text-slate-400">{i + 1}</span>
                  <span className={`chip ${d.correct ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>{d.correct ? '✓' : '✗'}</span>
                  <span className="flex-1 truncate">{subTopicLabel(d.q.subTopic)}</span>
                  <span className="text-slate-500">
                    you: {d.chosen >= 0 ? LETTERS[d.chosen] : '—'} · answer: {LETTERS[d.q.answerIndex]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!isMock && data.settings.routineMode !== 'free' && (
          <p className="mt-5 text-center text-slate-600">
            Next time: <b>{DAY_TYPE_LABEL[todaySuggestion(data, addDays(dateKey(), 1)).type]}</b>
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <button className="btn-primary text-lg" onClick={onHome}>
            <Home /> Back to base camp
          </button>
        </div>
      </main>
    </div>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-trail-50 p-4">
      <div className="flex justify-center text-trail-600">{icon}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      <div className="text-sm text-slate-500">{label}</div>
    </div>
  );
}
