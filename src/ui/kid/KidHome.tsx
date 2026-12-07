import { Star, Lock, Compass, ShieldCheck, Award, Play, CheckCircle2, Map as MapIcon, Footprints, Sparkles } from 'lucide-react';
import { useStore } from '../../data/store';
import { SUBJECTS, subTopicsFor } from '../../curriculum/taxonomy';
import { AREAS, areaDef } from '../../curriculum/areas';
import { kidMission } from '../../engines/coach';
import { levelFor, levelTitle } from '../../engines/rewards';
import { dueVaultItems, activeVaultItems } from '../../engines/srs';
import { subjectSummary } from '../../engines/mastery';
import { activeDays, footprints, nextUp, todaySuggestion, welcomeBack, type NextUpItem } from '../../engines/routine';
import { SUBJECT_STYLE, TIER_STYLE } from '../common/subjectStyle';
import { StaminaMeter } from './BookLog';
import { dateKey } from '../../lib/util';
import type { AreaId, SubTopicId } from '../../types';

interface Props {
  onStartDaily: () => void;
  onArea: (area: AreaId) => void;
  onDrill: (subTopic: SubTopicId) => void;
  onVault: () => void;
  onBadges: () => void;
  onWordVault: () => void;
  onParent: () => void;
}

const STATUS_CHIP: Record<NextUpItem['status'], string> = {
  new: 'bg-sky-100 text-sky-800',
  ready: 'bg-amber-100 text-amber-900',
  fresh: 'bg-emerald-100 text-emerald-800',
};

export function KidHome({ onStartDaily, onArea, onDrill, onVault, onBadges, onWordVault, onParent }: Props) {
  const { data, mastery } = useStore();
  const { settings, rewards } = data;
  const today = dateKey();
  const lvl = levelFor(rewards.xp);
  const mission = kidMission(mastery, data.attempts, settings.stage);
  const due = dueVaultItems(data.vault).length;
  const vaultSize = activeVaultItems(data.vault).length;
  const doneDaily = data.sessions.some((s) => s.date === today && s.kind === 'daily');
  const adventureDays = activeDays(data).length;
  const back = welcomeBack(data, today);
  const suggestion = todaySuggestion(data, today);
  const upNext = nextUp(data, mastery, today);
  const statusOf = new Map(upNext.map((u) => [u.area, u]));
  const steps = footprints(data, 7, today);
  const ready = upNext.filter((u) => u.status !== 'fresh').slice(0, 3);

  return (
    <div className="min-h-full pb-10">
      <header className="topo text-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sun-400 text-2xl">🧭</div>
            <div>
              <div className="text-sm text-trail-100">Base Camp</div>
              <div className="text-xl font-bold">Hi, {settings.childName}!</div>
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="chip bg-white/10 px-3 py-1.5 text-base text-white" title="Days you have explored (app or book)">
              <Footprints className="text-sun-400" size={18} /> {adventureDays} adventure day{adventureDays === 1 ? '' : 's'}
            </span>
            <span className="chip bg-white/10 px-3 py-1.5 text-base text-white" title="Experience points">
              <Star className="text-sun-400" size={18} /> {rewards.xp} XP
            </span>
            <button className="rounded-xl p-2 text-trail-100 hover:bg-white/10" onClick={onParent} aria-label="Parent hub">
              <Lock size={20} />
            </button>
          </div>
        </div>
        <div className="mx-auto max-w-5xl px-4 pb-4">
          <div className="flex items-center justify-between text-sm text-trail-100">
            <span>
              Level {lvl.level} · {levelTitle(lvl.level)}
            </span>
            <span>
              {lvl.into}/{lvl.need} XP to next level
            </span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-white/15">
            <div className="h-full rounded-full bg-sun-400" style={{ width: `${(lvl.into / lvl.need) * 100}%` }} />
          </div>
        </div>
      </header>

      <main className="mx-auto mt-5 grid max-w-5xl gap-5 px-4">
        {back && (
          <section className="card animate-pop flex items-center gap-4 bg-gradient-to-r from-sky-50 to-emerald-50 p-5">
            <div className="text-5xl">🪃</div>
            <div>
              <h2 className="text-2xl font-bold">Welcome back, explorer!</h2>
              <p className="text-slate-700">Great to see you. Jump into any adventure below to earn your Welcome Back badge.</p>
            </div>
          </section>
        )}

        <TodayCard suggestion={suggestion} onArea={onArea} />

        {/* The six adventure buttons */}
        <section aria-labelledby="adventures">
          <h2 id="adventures" className="mb-3 flex items-center gap-2 text-lg font-bold">
            <Sparkles size={20} className="text-sun-500" /> Choose your adventure
          </h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {AREAS.map((a) => {
              const st = statusOf.get(a.id);
              const isToday = suggestion.type === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => onArea(a.id)}
                  className={`card relative flex min-h-36 flex-col items-start gap-1 p-4 text-left ring-2 transition hover:-translate-y-0.5 ${a.tone.bg} ${isToday ? 'ring-sun-400' : a.tone.ring}`}
                  aria-label={`${a.name}: ${a.blurb}`}
                >
                  {isToday && <span className="absolute right-3 top-3 chip bg-sun-400 text-trail-900">Today</span>}
                  <span className="text-4xl" aria-hidden>
                    {a.emoji}
                  </span>
                  <span className={`text-lg font-bold leading-tight ${a.tone.text}`}>{a.name}</span>
                  <span className="text-sm text-slate-600">{a.blurb}</span>
                  {st && (
                    <span className={`mt-auto chip ${STATUS_CHIP[st.status]}`}>
                      {st.status === 'new' ? '✨ New' : st.status === 'ready' ? '🧭 Ready to explore' : '✅ Explored'}
                    </span>
                  )}
                  {st && st.total > 0 && (
                    <span className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white">
                      <span className={`block h-full rounded-full ${a.tone.bar}`} style={{ width: `${Math.max(3, st.progress * 100)}%` }} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        <div className="grid gap-5 lg:grid-cols-[1.3fr_1fr]">
          {/* Next Up adventures */}
          <section className="card p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-trail-600">
              <Compass size={18} /> Next Up Adventures
            </div>
            {ready.length ? (
              <ul className="mt-3 space-y-2">
                {ready.map((u) => {
                  const a = areaDef(u.area);
                  return (
                    <li key={u.area}>
                      <button onClick={() => onArea(u.area)} className={`flex w-full items-center gap-3 rounded-2xl p-3 text-left ring-1 transition hover:-translate-y-0.5 ${a.tone.bg} ${a.tone.ring}`}>
                        <span className="text-3xl">{a.emoji}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold">{a.name}</span>
                          <span className="block text-sm text-slate-600">
                            {u.note}
                            {u.trailLabel ? ` · Next trail: ${u.trailLabel}` : ''}
                          </span>
                        </span>
                        <Play size={20} className="text-trail-600" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-slate-700">You have explored every land recently. Amazing! Pick any adventure you fancy. 🌟</p>
            )}
            <div className="mt-4">
              <div className="mb-1 text-sm font-medium text-slate-500">Your last 7 days of footprints</div>
              <div className="grid grid-cols-7 gap-1.5">
                {steps.map((d) => {
                  const [y, m, dd] = d.date.split('-').map(Number);
                  const wd = new Date(y, m - 1, dd).toLocaleDateString('en-GB', { weekday: 'short' });
                  return (
                    <div key={d.date} className={`flex flex-col items-center rounded-xl p-1.5 text-center ${d.marks.length ? 'bg-trail-50 ring-1 ring-trail-100' : 'bg-slate-50'}`} title={d.marks.length ? 'Explored' : 'A quiet day'}>
                      <span className="text-xs text-slate-500">{d.date === today ? 'Today' : wd}</span>
                      <span className="mt-0.5 flex min-h-7 flex-wrap justify-center text-lg leading-7">{d.marks.length ? d.marks.slice(0, 2).join('') : <span className="text-slate-300">·</span>}</span>
                    </div>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-500">Every footprint counts. Quiet days are fine: your adventures are always waiting.</p>
            </div>
          </section>

          <div className="grid content-start gap-5">
            <button className="text-left transition hover:-translate-y-0.5" onClick={() => onArea('booklog')} aria-label="Open Book Log">
              <StaminaMeter />
            </button>
            <section className="grid grid-cols-3 gap-3">
              <button className="card flex flex-col items-start gap-1 p-4 text-left transition hover:-translate-y-0.5" onClick={onBadges}>
                <Award className="text-sun-500" />
                <span className="font-bold">Badges</span>
                <span className="text-sm text-slate-600">{rewards.badges.length} earned</span>
              </button>
              <button className="card flex flex-col items-start gap-1 p-4 text-left transition hover:-translate-y-0.5" onClick={onWordVault}>
                <span className="text-2xl leading-6">🔎</span>
                <span className="font-bold">Word Vault</span>
                <span className="text-sm text-slate-600">{data.words.length} words</span>
              </button>
              <button className="card flex flex-col items-start gap-1 p-4 text-left transition hover:-translate-y-0.5" onClick={onVault}>
                <ShieldCheck className="text-trail-600" />
                <span className="font-bold">Mistake Vault</span>
                <span className="text-sm text-slate-600">{due ? `${due} ready` : vaultSize ? `${vaultSize} waiting` : 'Empty!'}</span>
              </button>
            </section>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* Full 30-minute mission (kept for longer days) */}
          <section className="card overflow-hidden">
            <div className="bg-gradient-to-br from-sun-400 to-amber-300 p-5 text-trail-900">
              <div className="text-sm font-bold uppercase tracking-wider">Big {settings.dailyMinutes}-Minute Mission</div>
              <h2 className="mt-1 text-2xl font-bold">{doneDaily ? 'Big mission done! 🎉' : 'Got more time today?'}</h2>
              <p className="mt-1 text-trail-900/80">Warm up, build one skill, then a fast mixed sprint (Maths, English, VR & NVR).</p>
            </div>
            <div className="p-5">
              <button className={`${doneDaily ? 'btn-ghost' : 'btn-primary'} w-full py-3 text-lg`} onClick={onStartDaily}>
                {doneDaily ? (
                  <>
                    <CheckCircle2 /> Do a bonus mission
                  </>
                ) : (
                  <>
                    <Play /> Start the big mission
                  </>
                )}
              </button>
            </div>
          </section>

          <section className="card p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-trail-600">
              <Compass size={18} /> Quick 5-Question Mission
            </div>
            <h3 className="mt-2 text-xl font-bold">{mission.headline}</h3>
            <p className="mt-1 text-slate-600">{mission.detail}</p>
            <button className="btn-sun mt-4 w-full" onClick={() => onDrill(mission.subTopic)}>
              Tap to start a 5-question drill
            </button>
          </section>
        </div>

        {/* Quest map */}
        <section className="card p-5">
          <div className="mb-3 flex items-center gap-2 font-bold">
            <MapIcon size={20} className="text-trail-600" /> Explorer Map
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SUBJECTS.map((s) => {
              const sum = subjectSummary(mastery, s.id);
              const st = SUBJECT_STYLE[s.id];
              const topics = subTopicsFor(s.id, settings.stage);
              return (
                <div key={s.id} className={`rounded-2xl ${st.soft} p-4 ring-1 ${st.ring}`}>
                  <div className="flex items-center gap-2">
                    <span className="text-2xl">{s.emoji}</span>
                    <div>
                      <div className="font-bold">{s.kidName}</div>
                      <div className={`text-xs ${st.text}`}>{s.label}</div>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {topics.map((t) => {
                      const m = mastery.get(t.id);
                      const tier = m?.tier ?? 'new';
                      return (
                        <button key={t.id} title={t.label} aria-label={`${t.label}: practise`} onClick={() => onDrill(t.id)} className={`h-6 w-6 rounded-md ${TIER_STYLE[tier].cell} ring-1 ring-black/5 transition hover:scale-110`}>
                          {tier === 'strong' ? '★' : ''}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2 text-sm text-slate-600">
                    {sum.strong} of {topics.length} trails conquered
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-sm text-slate-500">Tap any square to practise that trail. ★ = conquered.</p>
        </section>
      </main>
    </div>
  );
}

function TodayCard({ suggestion, onArea }: { suggestion: ReturnType<typeof todaySuggestion>; onArea: (a: AreaId) => void }) {
  const t = suggestion.type;
  if (t === 'free' || t === 'rest') {
    return (
      <section className="card flex flex-wrap items-center gap-4 p-5">
        <div className="text-5xl">{t === 'rest' ? '🌙' : '🎯'}</div>
        <div className="min-w-0 flex-1">
          <h2 className="text-2xl font-bold">{t === 'rest' ? 'Rest day: enjoy it!' : 'Free choice day!'}</h2>
          <p className="text-slate-600">{t === 'rest' ? 'Brains grow while they rest. You can still play an adventure if you want to.' : 'Pick any adventure below. The ones marked 🧭 are ready to explore.'}</p>
        </div>
        <button className="btn-sun" onClick={() => onArea('warmup')}>
          ⚡ Quick warm-up
        </button>
      </section>
    );
  }
  const a = areaDef(t);
  const isBook = t === 'booklog';
  return (
    <section className={`card overflow-hidden ring-2 ${a.tone.ring}`}>
      <div className={`flex flex-wrap items-center gap-4 p-5 ${a.tone.bg}`}>
        <div className="text-6xl" aria-hidden>
          {suggestion.done ? '🏆' : a.emoji}
        </div>
        <div className="min-w-0 flex-1">
          <div className={`text-sm font-bold uppercase tracking-wider ${a.tone.text}`}>{isBook ? 'Today is a Book Day' : 'Today is an App Day'}</div>
          <h2 className="text-2xl font-bold">
            {suggestion.done ? (isBook ? 'Book Log done. Brilliant reading!' : `${a.name}: done! 🎉`) : isBook ? 'Read your book, then tell me about it!' : `Today’s adventure: ${a.name}`}
          </h2>
          <p className="text-slate-700">
            {suggestion.done
              ? 'You can stop here, or pick a bonus adventure below.'
              : isBook
                ? 'Read for 10–20 minutes with your grown-up. Spot a great word and chat about what might happen next. Then log it here in under 2 minutes.'
                : `${a.blurb}. About ${a.minutes} minutes. Start with a ⚡ warm-up if you like.`}
          </p>
          <p className="mt-1 text-xs text-slate-500">{suggestion.reason}</p>
        </div>
        {!suggestion.done && (
          <div className="flex w-full flex-col gap-2 sm:w-auto">
            <button className="btn-primary py-4 text-lg" onClick={() => onArea(t)}>
              <Play /> {isBook ? 'Log my reading' : 'Start adventure'}
            </button>
            {!isBook && (
              <button className="btn-ghost" onClick={() => onArea('warmup')}>
                ⚡ 5-min warm-up first
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}


