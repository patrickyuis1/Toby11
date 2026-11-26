import { Flame, Lock, Star, Compass, ShieldCheck, Award, Play, CheckCircle2, Map as MapIcon } from 'lucide-react';
import { useStore } from '../../data/store';
import { SUBJECTS, subTopicsFor } from '../../curriculum/taxonomy';
import { kidMission } from '../../engines/coach';
import { levelFor, levelTitle, liveStreak } from '../../engines/rewards';
import { dueVaultItems, activeVaultItems } from '../../engines/srs';
import { subjectSummary } from '../../engines/mastery';
import { SUBJECT_STYLE, TIER_STYLE } from '../common/subjectStyle';
import { dateKey } from '../../lib/util';
import type { SubTopicId } from '../../types';

interface Props {
  onStartDaily: () => void;
  onDrill: (subTopic: SubTopicId) => void;
  onVault: () => void;
  onBadges: () => void;
  onParent: () => void;
}

export function KidHome({ onStartDaily, onDrill, onVault, onBadges, onParent }: Props) {
  const { data, mastery } = useStore();
  const { settings, rewards } = data;
  const today = dateKey();
  const doneToday = data.sessions.some((s) => s.date === today && s.kind === 'daily');
  const streak = liveStreak(rewards, today);
  const lvl = levelFor(rewards.xp);
  const mission = kidMission(mastery, data.attempts, settings.stage);
  const due = dueVaultItems(data.vault).length;
  const vaultSize = activeVaultItems(data.vault).length;
  const minutesToday = data.sessions.filter((s) => s.date === today).reduce((s, x) => s + x.minutes, 0);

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
            <span className="chip bg-white/10 px-3 py-1.5 text-base text-white" title="Days in a row">
              <Flame className="text-sun-400" size={18} /> {streak} day{streak === 1 ? '' : 's'}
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

      <main className="mx-auto mt-5 grid max-w-5xl gap-5 px-4 lg:grid-cols-[1.4fr_1fr]">
        {/* Hero: today's mission */}
        <section className="card overflow-hidden">
          <div className="bg-gradient-to-br from-sun-400 to-amber-300 p-6 text-trail-900">
            <div className="text-sm font-bold uppercase tracking-wider">Today’s {settings.dailyMinutes}-Minute Mission</div>
            <h2 className="mt-1 text-3xl font-bold">{doneToday ? 'Mission complete! 🎉' : 'Ready for today’s expedition?'}</h2>
            <p className="mt-1 text-trail-900/80">{doneToday ? `You practised ${minutesToday} minutes today. Come back tomorrow to grow your streak!` : 'Three short legs: warm up, build a skill, then a fast mixed sprint.'}</p>
          </div>
          <div className="grid gap-3 p-5 sm:grid-cols-3">
            {[
              { t: 'Warm-Up', m: Math.round((settings.dailyMinutes * 5) / 30), d: due ? `${due} from your Vault` : 'Quick review', e: '🔥' },
              { t: 'Core Skill', m: Math.round((settings.dailyMinutes * 15) / 30), d: 'Level up one skill', e: '🧗' },
              { t: 'GL Sprint', m: Math.round((settings.dailyMinutes * 10) / 30), d: 'Shapes, words & numbers', e: '⚡' },
            ].map((b) => (
              <div key={b.t} className="rounded-2xl bg-trail-50 p-4">
                <div className="text-2xl">{b.e}</div>
                <div className="font-bold">{b.t}</div>
                <div className="text-sm text-slate-600">
                  {b.m} min · {b.d}
                </div>
              </div>
            ))}
          </div>
          <div className="px-5 pb-5">
            <button className={`${doneToday ? 'btn-ghost' : 'btn-primary'} w-full py-4 text-xl`} onClick={onStartDaily}>
              {doneToday ? (
                <>
                  <CheckCircle2 /> Do a bonus mission
                </>
              ) : (
                <>
                  <Play /> Start today’s mission
                </>
              )}
            </button>
          </div>
        </section>

        <div className="grid content-start gap-5">
          {/* Next micro-mission */}
          <section className="card p-5">
            <div className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-trail-600">
              <Compass size={18} /> Next 10-Min Mission
            </div>
            <h3 className="mt-2 text-xl font-bold">{mission.headline}</h3>
            <p className="mt-1 text-slate-600">{mission.detail}</p>
            <button className="btn-sun mt-4 w-full" onClick={() => onDrill(mission.subTopic)}>
              Tap to start a 5-question drill
            </button>
          </section>

          <section className="grid grid-cols-2 gap-3">
            <button className="card flex flex-col items-start gap-1 p-4 text-left transition hover:-translate-y-0.5" onClick={onVault}>
              <ShieldCheck className="text-trail-600" />
              <span className="font-bold">Mistake Vault</span>
              <span className="text-sm text-slate-600">{due ? `${due} ready to fix today` : vaultSize ? `${vaultSize} waiting` : 'Empty — nice!'}</span>
            </button>
            <button className="card flex flex-col items-start gap-1 p-4 text-left transition hover:-translate-y-0.5" onClick={onBadges}>
              <Award className="text-sun-500" />
              <span className="font-bold">Badges</span>
              <span className="text-sm text-slate-600">{rewards.badges.length} earned</span>
            </button>
          </section>
        </div>

        {/* Quest map */}
        <section className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center gap-2 font-bold">
            <MapIcon size={20} className="text-trail-600" /> Explorer Map
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
