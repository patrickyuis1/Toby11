import type { MasteryTier, Subject } from '../../types';

export const SUBJECT_STYLE: Record<Subject, { bg: string; soft: string; text: string; ring: string; bar: string }> = {
  maths: { bg: 'bg-sky-500', soft: 'bg-sky-50', text: 'text-sky-700', ring: 'ring-sky-200', bar: 'bg-sky-500' },
  english: { bg: 'bg-emerald-500', soft: 'bg-emerald-50', text: 'text-emerald-700', ring: 'ring-emerald-200', bar: 'bg-emerald-500' },
  vr: { bg: 'bg-amber-500', soft: 'bg-amber-50', text: 'text-amber-700', ring: 'ring-amber-200', bar: 'bg-amber-500' },
  nvr: { bg: 'bg-violet-500', soft: 'bg-violet-50', text: 'text-violet-700', ring: 'ring-violet-200', bar: 'bg-violet-500' },
  explorer: { bg: 'bg-orange-500', soft: 'bg-orange-50', text: 'text-orange-700', ring: 'ring-orange-200', bar: 'bg-orange-500' },
};

export const TIER_STYLE: Record<MasteryTier, { cell: string; chip: string }> = {
  strong: { cell: 'bg-emerald-500 text-white', chip: 'bg-emerald-100 text-emerald-800' },
  developing: { cell: 'bg-amber-300 text-amber-950', chip: 'bg-amber-100 text-amber-800' },
  focus: { cell: 'bg-rose-400 text-white', chip: 'bg-rose-100 text-rose-800' },
  new: { cell: 'bg-slate-100 text-slate-500', chip: 'bg-slate-100 text-slate-600' },
};
