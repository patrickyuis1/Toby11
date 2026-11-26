import { useMemo, useState } from 'react';
import { BookOpen, Play, Timer, Trash2, Eye, EyeOff, RefreshCw } from 'lucide-react';
import type { DailyPlan, Question, Subject } from '../../types';
import { store, useStore } from '../../data/store';
import { SUBJECTS, subTopicLabel, subTopicsFor, subjectDef } from '../../curriculum/taxonomy';
import { buildPaperPractice, buildDrill } from '../../engines/planner';
import { generatorsFor } from '../../bank';
import { runGenerator } from '../../engines/generatorTypes';
import { OptionsView, QuestionStem } from '../common/QuestionView';
import { SUBJECT_STYLE } from '../common/subjectStyle';
import { LETTERS, randomSeed } from '../../lib/util';

export function BankTab({ onLaunch }: { onLaunch: (p: DailyPlan) => void }) {
  const state = useStore();
  const { bank, papers, passages } = state;
  const [subject, setSubject] = useState<Subject | 'all'>('all');
  const [paper, setPaper] = useState<string>('all');
  const [topic, setTopic] = useState<string>('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const [limit, setLimit] = useState(40);
  const [preview, setPreview] = useState<Question | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const ctx = { data: state.data, bank, passages, mastery: state.mastery };

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of bank) m.set(q.sourcePaperId, (m.get(q.sourcePaperId) ?? 0) + 1);
    return m;
  }, [bank]);

  const filtered = bank.filter(
    (q) =>
      (subject === 'all' || q.subject === subject) &&
      (paper === 'all' || q.sourcePaperId === paper) &&
      (topic === 'all' || q.subTopic === topic) &&
      (!query || q.prompt.toLowerCase().includes(query.toLowerCase())),
  );

  const sampleGenerated = (subTopic: string) => {
    const defs = generatorsFor(subTopic, 3);
    if (!defs.length) return;
    setPreview(runGenerator(defs[randomSeed() % defs.length], randomSeed(), (1 + (randomSeed() % 3)) as 1 | 2 | 3));
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-bold">Paper Library</h2>
        <p className="text-sm text-slate-500">Every source in the amalgamated bank. Practise a paper in order, or run it as a timed GL-style mock.</p>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {papers.map((p) => {
            const n = p.kind === 'generated' ? null : (counts.get(p.id) ?? 0);
            return (
              <div key={p.id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-slate-50 p-4">
                <div className="flex items-start gap-2">
                  <BookOpen size={18} className="mt-0.5 text-trail-600" />
                  <div className="flex-1">
                    <div className="font-medium">{p.name}</div>
                    <div className="text-xs text-slate-500">{p.kind === 'generated' ? p.description : `${n} questions · ${p.kind === 'built-in' ? 'built in' : 'imported'}`}</div>
                  </div>
                  {p.kind === 'imported' && (
                    <button className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600" aria-label={`Delete ${p.name}`} onClick={() => setConfirmDelete(p.id)}>
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                {confirmDelete === p.id && (
                  <div className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 p-2 text-sm">
                    <span className="flex-1">Delete this paper and its {n} questions?</span>
                    <button className="btn-ghost !min-h-0 !py-1 text-sm" onClick={() => setConfirmDelete(null)}>
                      Cancel
                    </button>
                    <button className="btn-danger !min-h-0 !py-1 text-sm" onClick={() => { store.deletePaper(p.id); setConfirmDelete(null); }}>
                      Delete
                    </button>
                  </div>
                )}
                {p.kind !== 'generated' ? (
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-ghost !min-h-0 !py-1.5 text-sm" disabled={!n} onClick={() => onLaunch(buildPaperPractice(ctx, p.id, p.name, false))}>
                      <Play size={14} /> Practise
                    </button>
                    <button className="btn-ghost !min-h-0 !py-1.5 text-sm" disabled={!n} onClick={() => onLaunch(buildPaperPractice(ctx, p.id, p.name, true))}>
                      <Timer size={14} /> Timed mock
                    </button>
                    <button className="btn-ghost !min-h-0 !py-1.5 text-sm" onClick={() => setPaper(p.id)}>
                      Browse
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="text-slate-500">Preview a generated puzzle:</span>
                    {['nvr.sequences', 'nvr.matrices', 'nvr.cubes-nets', 'nvr.codes', 'nvr.rotations-reflections', 'maths.fdp'].map((t) => (
                      <button key={t} className="chip bg-white px-2 py-1 ring-1 ring-slate-200 hover:bg-trail-50" onClick={() => sampleGenerated(t)}>
                        {subTopicLabel(t)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {preview && (
          <div className="mt-4 rounded-xl p-4 ring-1 ring-slate-200">
            <div className="mb-2 flex items-center gap-2">
              <span className="font-medium">Generated preview — {subTopicLabel(preview.subTopic)} (difficulty {preview.difficulty})</span>
              <button className="ml-auto btn-ghost !min-h-0 !py-1.5 text-sm" onClick={() => sampleGenerated(preview.subTopic)}>
                <RefreshCw size={14} /> Another
              </button>
              <button className="btn-ghost !min-h-0 !py-1.5 text-sm" onClick={() => setPreview(null)}>
                Close
              </button>
            </div>
            <QuestionStem q={preview} />
            <div className="mt-3">
              <OptionsView options={preview.options} chosen={null} answerIndex={preview.answerIndex} revealed onChoose={() => undefined} disabled />
            </div>
            <ol className="mt-3 list-decimal pl-6 text-sm text-slate-700">
              {preview.workedSolution.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-wrap items-end gap-3">
          <h2 className="mr-auto text-lg font-bold">
            Questions <span className="text-sm font-normal text-slate-500">({filtered.length} of {bank.length} saved, plus endless generated)</span>
          </h2>
          <select className="input !w-auto max-w-full" value={subject} onChange={(e) => { setSubject(e.target.value as Subject | 'all'); setTopic('all'); }} aria-label="Subject filter">
            <option value="all">All subjects</option>
            {SUBJECTS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <select className="input !w-auto max-w-full" value={topic} onChange={(e) => setTopic(e.target.value)} aria-label="Topic filter">
            <option value="all">All topics</option>
            {(subject === 'all' ? SUBJECTS.flatMap((s) => subTopicsFor(s.id)) : subTopicsFor(subject)).map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <select className="input !w-auto max-w-full" value={paper} onChange={(e) => setPaper(e.target.value)} aria-label="Source filter">
            <option value="all">All sources</option>
            {papers
              .filter((p) => p.kind !== 'generated')
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <input className="input !w-48" placeholder="Search…" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        {topic !== 'all' && (
          <div className="mt-3">
            <button className="btn-primary !min-h-0 !py-2 text-sm" onClick={() => onLaunch(buildDrill(ctx, topic, 8))}>
              <Play size={14} /> Practise this topic now (8 questions)
            </button>
          </div>
        )}
        <div className="mt-4 divide-y divide-slate-100">
          {filtered.slice(0, limit).map((q) => {
            const isOpen = open === q.id;
            const passage = q.passageId ? passages.find((p) => p.id === q.passageId) : undefined;
            return (
              <div key={q.id} className="py-2">
                <div className="flex items-center gap-3">
                  <span className={`chip ${SUBJECT_STYLE[q.subject].soft} ${SUBJECT_STYLE[q.subject].text}`}>{subjectDef(q.subject).short}</span>
                  <button className="min-w-0 flex-1 truncate text-left text-sm" onClick={() => setOpen(isOpen ? null : q.id)}>
                    {q.prompt}
                  </button>
                  <span className="hidden text-xs text-slate-400 sm:inline">{subTopicLabel(q.subTopic)}</span>
                  <span className="text-xs text-slate-400">ans {LETTERS[q.answerIndex]}</span>
                  <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100" onClick={() => setOpen(isOpen ? null : q.id)} aria-label="Preview">
                    {isOpen ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                  {q.origin === 'imported' && (
                    <button className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600" onClick={() => store.deleteQuestion(q.id)} aria-label="Delete question">
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
                {isOpen && (
                  <div className="mt-3 rounded-xl bg-slate-50 p-4">
                    <QuestionStem q={q} passage={passage} />
                    <div className="mt-3">
                      <OptionsView options={q.options} chosen={null} answerIndex={q.answerIndex} revealed onChoose={() => undefined} disabled />
                    </div>
                    <div className="mt-3 text-sm">
                      <b>Clue:</b> {q.clue}
                    </div>
                    <ol className="mt-1 list-decimal pl-6 text-sm text-slate-700">
                      {q.workedSolution.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        {filtered.length > limit && (
          <button className="btn-ghost mt-3 w-full" onClick={() => setLimit((l) => l + 40)}>
            Show more
          </button>
        )}
      </section>
    </div>
  );
}
