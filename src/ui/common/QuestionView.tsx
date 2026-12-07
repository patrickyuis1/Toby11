import { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import type { AnswerOption, DataTable, Figure, NvrStem, Passage, Question } from '../../types';
import { FigureView } from '../../engines/nvr/FigureView';
import { LETTERS } from '../../lib/util';

function Box({ children, highlight }: { children: React.ReactNode; highlight?: boolean }) {
  return (
    <div className={`aspect-square w-full rounded-xl bg-white ring-2 ${highlight ? 'ring-sun-400 bg-amber-50' : 'ring-slate-300'} flex items-center justify-center p-1`}>{children}</div>
  );
}

const Q = () => <span className="text-3xl font-bold text-sun-500">?</span>;

function Cell({ f }: { f: Figure | null }) {
  return <Box highlight={!f}>{f ? <FigureView figure={f} /> : <Q />}</Box>;
}

export function StemView({ stem }: { stem: NvrStem }) {
  switch (stem.layout) {
    case 'sequence':
      return (
        <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${stem.cells.length}, minmax(0, 1fr))` }}>
          {stem.cells.map((c, i) => (
            <Cell key={i} f={c} />
          ))}
        </div>
      );
    case 'matrix':
      return (
        <div className="mx-auto grid gap-2" style={{ gridTemplateColumns: `repeat(${stem.cols}, minmax(0, 1fr))`, maxWidth: stem.cols * 130 }}>
          {stem.cells.map((c, i) => (
            <Cell key={i} f={c} />
          ))}
        </div>
      );
    case 'analogy':
      return (
        <div className="mx-auto grid max-w-xl grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-center gap-2">
          <Cell f={stem.a} />
          <span className="text-2xl text-slate-400">→</span>
          <Cell f={stem.b} />
          <span className="px-1 text-xl text-slate-300">|</span>
          <Cell f={stem.c} />
          <span className="text-2xl text-slate-400">→</span>
          <Cell f={null} />
        </div>
      );
    case 'single':
      return (
        <div className="mx-auto flex max-w-[220px] flex-col items-center gap-1">
          <Box>
            <FigureView figure={stem.figure} />
          </Box>
          {stem.caption && <span className="text-sm text-slate-500">{stem.caption}</span>}
        </div>
      );
    case 'reflection':
      return (
        <div className="mx-auto flex max-w-[260px] items-center gap-3">
          <Box>
            <FigureView figure={stem.figure} />
          </Box>
          <div className="h-36 border-l-4 border-dashed border-sky-500" aria-label="mirror line" />
        </div>
      );
    case 'similar':
      return (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {stem.figures.map((f, i) => (
            <Cell key={i} f={f} />
          ))}
        </div>
      );
    case 'codes':
      return (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-5">
          {stem.examples.map((e, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <Box>
                <FigureView figure={e.figure} />
              </Box>
              <span className="font-mono text-lg font-bold tracking-widest">{e.code}</span>
            </div>
          ))}
          <div className="flex flex-col items-center gap-1">
            <Box highlight>
              <FigureView figure={stem.target} />
            </Box>
            <span className="font-mono text-lg font-bold text-sun-500">??</span>
          </div>
        </div>
      );
  }
}

export function PassagePanel({ passage }: { passage: Passage }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="rounded-2xl bg-emerald-50/70 ring-1 ring-emerald-200">
      <button className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left font-medium text-emerald-900" onClick={() => setOpen((o) => !o)}>
        <span className="flex items-center gap-2">
          <BookOpen size={18} /> {passage.title}
        </span>
        {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
      </button>
      {open && (
        <div className="max-h-[42vh] overflow-y-auto whitespace-pre-line px-4 pb-4 text-[1.05rem] leading-8 text-slate-800">{passage.text}</div>
      )}
    </div>
  );
}

interface OptionsProps {
  options: AnswerOption[];
  chosen: number | null;
  answerIndex: number;
  revealed: boolean;
  onChoose: (i: number) => void;
  disabled?: boolean;
}

export function OptionsView({ options, chosen, answerIndex, revealed, onChoose, disabled }: OptionsProps) {
  const figures = options.every((o) => o.kind === 'figure');
  const state = (i: number) => {
    if (!revealed) return chosen === i ? 'chosen' : 'idle';
    if (i === answerIndex) return 'correct';
    if (i === chosen) return 'wrong';
    return 'faded';
  };
  const ring: Record<string, string> = {
    idle: 'ring-slate-200 hover:ring-trail-500 hover:bg-trail-50',
    chosen: 'ring-trail-600 bg-trail-50',
    correct: 'ring-emerald-500 bg-emerald-50',
    wrong: 'ring-rose-400 bg-rose-50',
    faded: 'ring-slate-200 opacity-60',
  };
  const bubble: Record<string, string> = {
    idle: 'bg-white text-slate-600 ring-2 ring-slate-300',
    chosen: 'bg-trail-600 text-white',
    correct: 'bg-emerald-500 text-white',
    wrong: 'bg-rose-500 text-white',
    faded: 'bg-white text-slate-400 ring-2 ring-slate-200',
  };
  if (figures) {
    return (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5" role="radiogroup">
        {options.map((o, i) => (
          <button
            key={i}
            role="radio"
            aria-checked={chosen === i}
            aria-label={`Option ${LETTERS[i]}`}
            disabled={disabled}
            onClick={() => onChoose(i)}
            className={`flex flex-col items-center gap-2 rounded-2xl bg-white p-2 ring-2 transition ${ring[state(i)]}`}
          >
            <div className="aspect-square w-full">{o.kind === 'figure' && <FigureView figure={o.figure} label={`Option ${LETTERS[i]}`} />}</div>
            <span className={`flex h-9 w-9 items-center justify-center rounded-full text-base font-bold ${bubble[state(i)]}`}>{LETTERS[i]}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="grid gap-2.5" role="radiogroup">
      {options.map((o, i) => (
        <button
          key={i}
          role="radio"
          aria-checked={chosen === i}
          disabled={disabled}
          onClick={() => onChoose(i)}
          className={`flex min-h-[56px] items-center gap-4 rounded-2xl bg-white px-4 py-3 text-left text-lg ring-2 transition ${ring[state(i)]}`}
        >
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base font-bold ${bubble[state(i)]}`}>{LETTERS[i]}</span>
          <span>{o.kind === 'text' ? o.text : ''}</span>
        </button>
      ))}
    </div>
  );
}

export function TableView({ table }: { table: DataTable }) {
  return (
    <figure className="overflow-x-auto rounded-2xl bg-orange-50/60 p-3 ring-1 ring-orange-200">
      {table.caption && <figcaption className="mb-2 whitespace-pre-line text-sm font-medium text-orange-900">{table.caption}</figcaption>}
      <table className={`mx-auto border-collapse text-center ${table.grid ? 'text-2xl' : 'text-base'}`}>
        <thead>
          <tr>
            {table.headers.map((h, i) => (
              <th key={i} className="px-3 py-1.5 font-bold text-slate-700">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) =>
                ci === 0 ? (
                  <th key={ci} scope="row" className={`px-3 py-1.5 text-left font-bold text-slate-700 ${table.grid ? 'text-base' : 'text-sm'}`}>
                    {c}
                  </th>
                ) : (
                  <td key={ci} className={`border border-slate-300 bg-white ${table.grid ? 'h-12 w-12 sm:h-14 sm:w-14' : 'px-3 py-1.5'}`}>
                    {c}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function QuestionStem({ q, passage }: { q: Question; passage?: Passage }) {
  return (
    <div className="space-y-4">
      {passage && <PassagePanel passage={passage} />}
      <p className="whitespace-pre-line text-xl font-medium leading-relaxed text-ink sm:text-2xl">{q.prompt}</p>
      {q.table && <TableView table={q.table} />}
      {q.visual && <StemView stem={q.visual} />}
    </div>
  );
}
