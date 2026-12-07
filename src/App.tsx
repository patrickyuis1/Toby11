import { useEffect, useState } from 'react';
import type { AreaId, DailyPlan, SubTopicId } from './types';
import { useStore } from './data/store';
import { buildAreaSession, buildDailyPlan, buildDrill, buildVaultReview, buildWarmup, type PlanContext } from './engines/planner';
import { KidHome } from './ui/kid/KidHome';
import { SessionPlayer, type SessionResult } from './ui/kid/SessionPlayer';
import { SessionSummary } from './ui/kid/SessionSummary';
import { BadgesView, VaultView } from './ui/kid/VaultAndBadges';
import { ParentHub } from './ui/parent/ParentHub';
import { BookLogView, WordVaultView } from './ui/kid/BookLog';
import { PinGate } from './ui/parent/PinGate';

type View =
  | { name: 'home' }
  | { name: 'session'; plan: DailyPlan; from: 'home' | 'parent' }
  | { name: 'summary'; result: SessionResult; from: 'home' | 'parent' }
  | { name: 'vault' }
  | { name: 'badges' }
  | { name: 'booklog' }
  | { name: 'words' }
  | { name: 'parent' };

export default function App() {
  const state = useStore();
  const [view, setView] = useState<View>({ name: 'home' });
  const [pin, setPin] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [view.name]);

  if (!state.ready) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="text-center">
          <div className="animate-pulse text-5xl">🧭</div>
          <p className="mt-2 text-slate-500">Packing the rucksack…</p>
        </div>
      </div>
    );
  }

  const ctx = (): PlanContext => ({ data: state.data, bank: state.bank, passages: state.passages, mastery: state.mastery });
  const launch = (plan: DailyPlan, from: 'home' | 'parent' = 'home') => setView({ name: 'session', plan, from });

  switch (view.name) {
    case 'session':
      return (
        <SessionPlayer
          key={view.plan.id}
          plan={view.plan}
          onExit={() => setView(view.from === 'parent' ? { name: 'parent' } : { name: 'home' })}
          onComplete={(result) => setView({ name: 'summary', result, from: view.from })}
        />
      );
    case 'summary':
      return <SessionSummary result={view.result} onHome={() => setView(view.from === 'parent' ? { name: 'parent' } : { name: 'home' })} />;
    case 'vault':
      return <VaultView onBack={() => setView({ name: 'home' })} onReview={() => launch(buildVaultReview(ctx()))} />;
    case 'badges':
      return <BadgesView onBack={() => setView({ name: 'home' })} />;
    case 'booklog':
      return <BookLogView onBack={() => setView({ name: 'home' })} onWordVault={() => setView({ name: 'words' })} />;
    case 'words':
      return <WordVaultView onBack={() => setView({ name: 'home' })} />;
    case 'parent':
      return <ParentHub onExit={() => setView({ name: 'home' })} onLaunch={(p) => launch(p, 'parent')} />;
    default:
      return (
        <>
          <KidHome
            onStartDaily={() => launch(buildDailyPlan(ctx()))}
            onArea={(a: AreaId) => (a === 'booklog' ? setView({ name: 'booklog' }) : launch(a === 'warmup' ? buildWarmup(ctx()) : buildAreaSession(ctx(), a)))}
            onWordVault={() => setView({ name: 'words' })}
            onDrill={(t: SubTopicId) => launch(buildDrill(ctx(), t, 5))}
            onVault={() => setView({ name: 'vault' })}
            onBadges={() => setView({ name: 'badges' })}
            onParent={() => setPin(true)}
          />
          {pin && (
            <PinGate
              onCancel={() => setPin(false)}
              onUnlock={() => {
                setPin(false);
                setView({ name: 'parent' });
              }}
            />
          )}
        </>
      );
  }
}

