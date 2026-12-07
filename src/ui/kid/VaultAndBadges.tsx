import { ArrowLeft, Play } from 'lucide-react';
import { useStore } from '../../data/store';
import { activeVaultItems, dueVaultItems, SRS_INTERVALS } from '../../engines/srs';
import { BADGES, BADGE_CATEGORIES } from '../../engines/rewards';
import { subTopicLabel, subjectDef } from '../../curriculum/taxonomy';
import { SUBJECT_STYLE } from '../common/subjectStyle';
import { DAY_MS, startOfDay } from '../../lib/util';

function Page({ title, onBack, children }: { title: string; onBack: () => void; children: React.ReactNode }) {
  return (
    <div className="min-h-full pb-10">
      <header className="topo text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4">
          <button className="rounded-xl p-2 hover:bg-white/10" onClick={onBack} aria-label="Back">
            <ArrowLeft />
          </button>
          <h1 className="text-xl font-bold">{title}</h1>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-5">{children}</main>
    </div>
  );
}

export function VaultView({ onBack, onReview }: { onBack: () => void; onReview: () => void }) {
  const { data } = useStore();
  const due = dueVaultItems(data.vault);
  const active = activeVaultItems(data.vault).sort((a, b) => a.dueAt - b.dueAt);
  const graduated = data.vault.filter((v) => v.graduated).length;
  const today = startOfDay(Date.now());
  return (
    <Page title="Mistake Vault" onBack={onBack}>
      <div className="card p-5">
        <p className="text-lg">
          Every mistake is a treasure: it shows your brain exactly what to grow next. Questions come back after <b>1, 3, 7 and 14 days</b>. Get one right each time and it’s fixed for good!
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="chip bg-sun-400/20 px-3 py-1 text-base text-amber-900">{due.length} ready today</span>
          <span className="chip bg-slate-100 px-3 py-1 text-base">{active.length} in the vault</span>
          <span className="chip bg-emerald-100 px-3 py-1 text-base text-emerald-800">{graduated} fixed for good</span>
          <button className="btn-primary ml-auto" disabled={!active.length} onClick={onReview}>
            <Play size={18} /> {due.length ? 'Fix today’s mistakes' : 'Practise early'}
          </button>
        </div>
      </div>
      <div className="mt-5 grid gap-3">
        {active.map((v) => {
          const s = subjectDef(v.question.subject);
          const days = Math.round((startOfDay(v.dueAt) - today) / DAY_MS);
          return (
            <div key={v.questionId} className="card flex items-center gap-4 p-4">
              <span className={`flex h-10 w-10 items-center justify-center rounded-xl text-xl ${SUBJECT_STYLE[v.question.subject].soft}`}>{s.emoji}</span>
              <div className="min-w-0 flex-1">
                <div className="font-medium">{subTopicLabel(v.question.subTopic)}</div>
                <div className="truncate text-sm text-slate-500">{v.question.prompt}</div>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <div className="flex gap-1" title="Spaced-repetition ladder">
                  {SRS_INTERVALS.map((d, i) => (
                    <span key={d} className={`h-2.5 w-5 rounded-full ${i < v.step ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                  ))}
                </div>
                <span className="text-xs text-slate-500">{days <= 0 ? 'Ready now' : days === 1 ? 'Tomorrow' : `In ${days} days`}</span>
              </div>
            </div>
          );
        })}
        {!active.length && <p className="p-6 text-center text-slate-500">The vault is empty. When you miss a question, it will appear here so you can fix it.</p>}
      </div>
    </Page>
  );
}

export function BadgesView({ onBack }: { onBack: () => void }) {
  const { data } = useStore();
  const earned = data.rewards.badges.length;
  return (
    <Page title="Badge Collection" onBack={onBack}>
      <div className="card mb-5 flex flex-wrap items-center gap-4 p-5">
        <div className="text-5xl">🏆</div>
        <div className="min-w-0 flex-1">
          <p className="text-lg text-slate-700">Badges are for effort: trying new trails, reading real books, spotting great words, and jumping back in after a break.</p>
          <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-gradient-to-r from-sun-400 to-trail-500" style={{ width: `${(earned / BADGES.length) * 100}%` }} />
          </div>
          <div className="mt-1 text-sm text-slate-500">
            {earned} of {BADGES.length} collected
          </div>
        </div>
      </div>
      {BADGE_CATEGORIES.map((cat) => (
        <section key={cat.id} className="mb-6">
          <h2 className="mb-3 text-lg font-bold">
            {cat.emoji} {cat.name}
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {BADGES.filter((b) => b.category === cat.id).map((b) => {
              const got = data.rewards.badges.includes(b.id);
              const [cur, target] = b.progress(data);
              return (
                <div key={b.id} className={`card p-4 text-center ${got ? 'ring-2 ring-sun-400' : ''}`}>
                  <div className={`text-4xl ${got ? '' : 'opacity-40 grayscale'}`}>{b.emoji}</div>
                  <div className="mt-1 font-bold">{b.name}</div>
                  <div className="text-sm text-slate-600">{b.description}</div>
                  {got ? (
                    <div className="mt-2 chip bg-sun-400/30 text-amber-900">Earned ⭐</div>
                  ) : (
                    <div className="mt-2">
                      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                        <div className="h-full rounded-full bg-trail-500" style={{ width: `${(cur / target) * 100}%` }} />
                      </div>
                      <div className="mt-1 text-xs text-slate-500">
                        {cur} / {target}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </Page>
  );
}
