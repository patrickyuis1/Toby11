import { useState } from 'react';
import { Delete, Lock, X } from 'lucide-react';
import { store, useStore } from '../../data/store';

/** 4-digit PIN pad that keeps the Parent Hub out of Kid Mode. */
export function PinGate({ onUnlock, onCancel }: { onUnlock: () => void; onCancel: () => void }) {
  const { data } = useStore();
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [answer, setAnswer] = useState('');

  const press = (d: string) => {
    if (pin.length >= 4) return;
    const next = pin + d;
    setPin(next);
    setError(false);
    if (next.length === 4) {
      if (next === data.settings.pin) setTimeout(onUnlock, 120);
      else
        setTimeout(() => {
          setError(true);
          setPin('');
        }, 250);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Parent PIN">
      <div className="card animate-pop w-full max-w-xs p-6 text-center">
        <div className="flex justify-end">
          <button className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" onClick={onCancel} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        <Lock className="mx-auto text-trail-600" />
        <h2 className="mt-2 text-xl font-bold">Grown-ups only</h2>
        {!forgot ? (
          <>
            <p className="text-sm text-slate-500">Enter the 4-digit parent PIN</p>
            <div className={`mt-4 flex justify-center gap-3 ${error ? 'animate-pulse' : ''}`}>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-4 w-4 rounded-full ${i < pin.length ? 'bg-trail-600' : error ? 'bg-rose-300' : 'bg-slate-200'}`} />
              ))}
            </div>
            {error && <p className="mt-2 text-sm text-rose-600">That PIN isn’t right.</p>}
            <div className="mt-5 grid grid-cols-3 gap-2">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                <button key={d} className="h-14 rounded-2xl bg-slate-100 text-xl font-bold hover:bg-slate-200" onClick={() => press(d)} aria-label={`Digit ${d}`}>
                  {d}
                </button>
              ))}
              <span />
              <button className="h-14 rounded-2xl bg-slate-100 text-xl font-bold hover:bg-slate-200" onClick={() => press('0')} aria-label="Digit 0">
                0
              </button>
              <button className="flex h-14 items-center justify-center rounded-2xl text-slate-500 hover:bg-slate-100" onClick={() => setPin((p) => p.slice(0, -1))} aria-label="Delete digit">
                <Delete />
              </button>
            </div>
            <button className="mt-4 text-xs text-slate-400 underline" onClick={() => setForgot(true)}>
              Forgot PIN?
            </button>
          </>
        ) : (
          <div className="mt-3 text-left">
            <p className="text-sm text-slate-600">Answer this grown-up question to reset the PIN to 1234:</p>
            <p className="mt-2 text-center text-lg font-bold">What is 37 × 24?</p>
            <input className="input mt-2 text-center" inputMode="numeric" value={answer} onChange={(e) => setAnswer(e.target.value)} />
            <button
              className="btn-primary mt-3 w-full"
              onClick={() => {
                if (answer.trim() === '888') {
                  store.updateSettings({ pin: '1234' });
                  setForgot(false);
                  setAnswer('');
                } else setAnswer('');
              }}
            >
              Reset PIN
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
