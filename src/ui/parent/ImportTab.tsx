import { useState } from 'react';
import { FileJson, FileSpreadsheet, FileText, Sparkles, Download, Upload, CheckCircle2, AlertTriangle, Trash2 } from 'lucide-react';
import type { Difficulty, Subject } from '../../types';
import { store, useStore } from '../../data/store';
import { SUBJECTS, subTopicsFor } from '../../curriculum/taxonomy';
import { CSV_TEMPLATE, JSON_TEMPLATE, parseCsvImport, parseJsonImport } from '../../importer/structured';
import { parseQuestionText } from '../../importer/textParser';
import { extractPdfText } from '../../importer/pdf';
import { extractWithGemini } from '../../importer/gemini';
import { defaultSubTopic, draftProblems, draftsToQuestions, slug, type ImportDraft, type ImportResult } from '../../importer/drafts';
import { LETTERS, downloadFile, uid } from '../../lib/util';

type Mode = 'file' | 'text' | 'ai';

export function ImportTab({ onDone }: { onDone: () => void }) {
  const { data } = useStore();
  const [mode, setMode] = useState<Mode>('text');
  const [paperName, setPaperName] = useState('');
  const [fallback, setFallback] = useState<Subject>('english');
  const [raw, setRaw] = useState('');
  const [answerKey, setAnswerKey] = useState('');
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState('');

  const accept = (r: ImportResult) => {
    setResult(r);
    setError(r.errors.join(' '));
    if (r.paperName && !paperName) setPaperName(r.paperName);
    setSaved('');
  };

  const onFile = async (file: File) => {
    setError('');
    setSaved('');
    const name = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
    if (!paperName) setPaperName(name);
    try {
      if (/\.json$/i.test(file.name)) accept(parseJsonImport(await file.text()));
      else if (/\.csv$/i.test(file.name)) accept(parseCsvImport(await file.text()));
      else if (/\.pdf$/i.test(file.name)) {
        setBusy('Reading PDF…');
        const text = await extractPdfText(file, (p, n) => setBusy(`Reading PDF page ${p} of ${n}…`));
        setRaw(text);
        setMode('text');
        setBusy('');
        accept(parseQuestionText(text, { answerKey, fallbackSubject: fallback }));
      } else if (/\.txt$/i.test(file.name)) {
        const text = await file.text();
        setRaw(text);
        setMode('text');
        accept(parseQuestionText(text, { answerKey, fallbackSubject: fallback }));
      } else setError('Please choose a .json, .csv, .pdf or .txt file.');
    } catch (e) {
      setBusy('');
      setError(`Could not read that file: ${(e as Error).message}`);
    }
  };

  const onKeyFile = async (file: File) => {
    try {
      const text = /\.pdf$/i.test(file.name) ? await extractPdfText(file) : await file.text();
      setAnswerKey(text);
    } catch (e) {
      setError(`Could not read the answer key: ${(e as Error).message}`);
    }
  };

  const runAi = async () => {
    setBusy('Asking Gemini to structure the questions…');
    setError('');
    try {
      accept(await extractWithGemini(data.settings.geminiApiKey, data.settings.geminiModel, `${raw}\n\nANSWER KEY (if any):\n${answerKey}`, paperName || 'Imported paper'));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy('');
  };

  const update = (key: string, patch: Partial<ImportDraft>) => setResult((r) => (r ? { ...r, drafts: r.drafts.map((d) => (d.key === key ? { ...d, ...patch } : d)) } : r));

  const ready = result?.drafts.filter((d) => d.include && draftProblems(d).length === 0) ?? [];
  const save = () => {
    if (!result || !ready.length) return;
    const name = paperName.trim() || 'Custom Imported Paper';
    const existing = data.papers.find((p) => p.name.toLowerCase() === name.toLowerCase());
    const paperId = existing?.id ?? `paper-${slug(name)}-${uid('').slice(-5)}`;
    const { questions, passages } = draftsToQuestions(result.drafts, result.passages, paperId);
    store.importQuestions({ id: paperId, name, kind: 'imported', createdAt: Date.now(), description: `${questions.length} imported questions` }, questions, passages);
    setSaved(`Saved ${questions.length} questions to “${name}”. They are now part of the daily bursts, drills and mocks.`);
    setResult(null);
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-5">
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-bold">Import practice papers</h2>
        <p className="text-sm text-slate-500">Add questions from GL familiarisation packs, Bond or CGP-style practice books, or your own papers. Everything is checked in a preview before it joins the bank. Files are read on this device.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_220px]">
          <div>
            <label className="label" htmlFor="paper-name">
              Source paper name
            </label>
            <input id="paper-name" className="input" placeholder="e.g. GL Familiarisation Pack 1" value={paperName} onChange={(e) => setPaperName(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="fallback">
              Default subject
            </label>
            <select id="fallback" className="input" value={fallback} onChange={(e) => setFallback(e.target.value as Subject)}>
              {SUBJECTS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {(
            [
              ['text', 'Paste text or PDF', FileText],
              ['file', 'JSON / CSV bulk upload', FileJson],
              ['ai', 'AI extraction (Gemini)', Sparkles],
            ] as const
          ).map(([m, label, Icon]) => (
            <button key={m} className={`btn !min-h-0 !py-2 text-sm ${mode === m ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`} onClick={() => setMode(m)}>
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        {mode === 'file' && (
          <div className="mt-4 grid gap-3">
            <div className="flex flex-wrap gap-2">
              <button className="btn-ghost text-sm" onClick={() => downloadFile('toby-11plus-template.json', JSON_TEMPLATE)}>
                <Download size={16} /> JSON template
              </button>
              <button className="btn-ghost text-sm" onClick={() => downloadFile('toby-11plus-template.csv', CSV_TEMPLATE, 'text/csv')}>
                <FileSpreadsheet size={16} /> CSV template
              </button>
            </div>
            <FileDrop label="Choose a .json or .csv file" accept=".json,.csv,application/json,text/csv" onFile={onFile} />
            <p className="text-xs text-slate-500">
              Required: prompt, 2–5 options and the answer (A–E). Optional: subject (maths/english/vr/nvr), subTopic (e.g. vr.compound-words), difficulty 1–3, clue, explanation (use | between steps in CSV), passage.
            </p>
          </div>
        )}

        {(mode === 'text' || mode === 'ai') && (
          <div className="mt-4 grid gap-3">
            <FileDrop label="Upload a PDF or .txt (text is extracted on this device)" accept=".pdf,.txt,application/pdf,text/plain" onFile={onFile} />
            <div className="grid gap-3 lg:grid-cols-[2fr_1fr]">
              <div>
                <label className="label" htmlFor="raw">
                  …or paste the questions
                </label>
                <textarea
                  id="raw"
                  className="input min-h-[220px] font-mono text-sm"
                  placeholder={'1  Which word means the same as "rapid"?\nA slow\nB quick\nC heavy\nD loud\nE bright\n\n2  ...'}
                  value={raw}
                  onChange={(e) => setRaw(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="key">
                  Answer key (optional)
                </label>
                <textarea id="key" className="input min-h-[160px] font-mono text-sm" placeholder={'1. B  2. C  3. E\nor paste the answer page'} value={answerKey} onChange={(e) => setAnswerKey(e.target.value)} />
                <label className="mt-2 inline-flex cursor-pointer items-center gap-1 text-sm text-trail-700 underline">
                  <Upload size={14} /> load answer sheet file
                  <input type="file" className="hidden" accept=".pdf,.txt" onChange={(e) => e.target.files?.[0] && onKeyFile(e.target.files[0])} />
                </label>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {mode === 'text' ? (
                <button className="btn-primary" disabled={!raw.trim()} onClick={() => accept(parseQuestionText(raw, { answerKey, fallbackSubject: fallback }))}>
                  Split into questions
                </button>
              ) : data.settings.geminiApiKey ? (
                <button className="btn-primary" disabled={!raw.trim() || !!busy} onClick={runAi}>
                  <Sparkles size={16} /> Convert with Gemini
                </button>
              ) : (
                <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Add your Gemini API key in Settings to use AI extraction. The built-in parser (“Paste text or PDF”) works without it.</p>
              )}
            </div>
            <p className="text-xs text-slate-500">Tip: questions should start with their number and options with A–E. Text before question 1 is kept as the reading passage. Picture-based NVR questions can’t be imported from text; the built-in SVG engine covers NVR instead.</p>
          </div>
        )}
        {busy && <p className="mt-3 text-sm text-trail-700">{busy}</p>}
        {error && (
          <p className="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
            <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
        {saved && (
          <p className="mt-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-900">
            <CheckCircle2 size={16} /> {saved}{' '}
            <button className="underline" onClick={onDone}>
              View in bank
            </button>
          </p>
        )}
      </section>

      {result && <Preview result={result} setResult={setResult} update={update} ready={ready.length} onSave={save} />}
    </div>
  );
}

function FileDrop({ label, accept, onFile }: { label: string; accept: string; onFile: (f: File) => void }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-6 text-center ${over ? 'border-trail-500 bg-trail-50' : 'border-slate-300 bg-slate-50'}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onFile(f);
      }}
    >
      <Upload className="text-slate-400" />
      <span className="font-medium">{label}</span>
      <span className="text-xs text-slate-500">or drag and drop</span>
      <input
        type="file"
        accept={accept}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </label>
  );
}

function Preview({
  result,
  setResult,
  update,
  ready,
  onSave,
}: {
  result: ImportResult;
  setResult: React.Dispatch<React.SetStateAction<ImportResult | null>>;
  update: (key: string, patch: Partial<ImportDraft>) => void;
  ready: number;
  onSave: () => void;
}) {
  const [bulkSubject, setBulkSubject] = useState<Subject>('english');
  const applyAll = (patch: (d: ImportDraft) => Partial<ImportDraft>) => setResult((r) => (r ? { ...r, drafts: r.drafts.map((d) => ({ ...d, ...patch(d) })) } : r));
  return (
    <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-bold">Check and tag {result.drafts.length} questions</h2>
        <span className="chip bg-emerald-100 text-emerald-800">{ready} ready</span>
        {result.drafts.length - ready > 0 && <span className="chip bg-amber-100 text-amber-800">{result.drafts.length - ready} need attention or are skipped</span>}
        <button className="btn-primary ml-auto" disabled={!ready} onClick={onSave}>
          Save {ready} to Question Bank
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 text-sm">
        <span>Set all to</span>
        <select className="input !min-h-0 !w-auto !py-1" value={bulkSubject} onChange={(e) => setBulkSubject(e.target.value as Subject)}>
          {SUBJECTS.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <button className="btn-ghost !min-h-0 !py-1 text-sm" onClick={() => applyAll((d) => (d.subject === bulkSubject ? {} : { subject: bulkSubject, subTopic: defaultSubTopic(bulkSubject) }))}>
          Apply
        </button>
        <span className="ml-4">Skip questions with problems</span>
        <button className="btn-ghost !min-h-0 !py-1 text-sm" onClick={() => applyAll((d) => ({ include: draftProblems(d).length === 0 }))}>
          Untick them
        </button>
      </div>
      {result.passages.map((p, i) => (
        <div key={p.key} className="mt-3 rounded-xl bg-emerald-50 p-3 ring-1 ring-emerald-200">
          <input className="input !min-h-0 mb-2 !py-1 font-medium" value={p.title} onChange={(e) => setResult((r) => (r ? { ...r, passages: r.passages.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)) } : r))} aria-label="Passage title" />
          <textarea className="input min-h-[120px] text-sm" value={p.text} onChange={(e) => setResult((r) => (r ? { ...r, passages: r.passages.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)) } : r))} aria-label="Passage text" />
          <p className="mt-1 text-xs text-emerald-800">Reading passage — linked to {result.drafts.filter((d) => d.passageKey === p.key).length} questions.</p>
        </div>
      ))}
      <div className="mt-4 grid gap-3">
        {result.drafts.map((d, i) => {
          const problems = draftProblems(d);
          return (
            <div key={d.key} className={`rounded-xl p-3 ring-1 ${!d.include ? 'bg-slate-50 opacity-60 ring-slate-200' : problems.length ? 'ring-amber-300' : 'ring-slate-200'}`}>
              <div className="flex flex-wrap items-start gap-2">
                <label className="flex items-center gap-2 pt-2 text-sm font-medium">
                  <input type="checkbox" checked={d.include} onChange={(e) => update(d.key, { include: e.target.checked })} className="h-4 w-4" /> #{d.number ?? i + 1}
                </label>
                <textarea className="input min-h-[44px] flex-1 text-sm" rows={2} value={d.prompt} onChange={(e) => update(d.key, { prompt: e.target.value })} aria-label="Question text" />
                <button className="rounded-lg p-2 text-slate-400 hover:text-rose-600" onClick={() => setResult((r) => (r ? { ...r, drafts: r.drafts.filter((x) => x.key !== d.key) } : r))} aria-label="Remove">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
                {Array.from({ length: Math.max(5, d.options.length) }, (_, j) => j)
                  .slice(0, 5)
                  .map((j) => (
                    <label key={j} className={`flex items-center gap-1.5 rounded-lg px-2 py-1 text-sm ring-1 ${d.answer === j ? 'bg-emerald-50 ring-emerald-400' : 'ring-slate-200'}`}>
                      <input type="radio" name={`ans-${d.key}`} checked={d.answer === j} onChange={() => update(d.key, { answer: j })} aria-label={`Answer ${LETTERS[j]}`} />
                      <span className="font-bold">{LETTERS[j]}</span>
                      <input
                        className="min-w-0 flex-1 bg-transparent outline-none"
                        value={d.options[j] ?? ''}
                        onChange={(e) => {
                          const options = [...d.options];
                          while (options.length <= j) options.push('');
                          options[j] = e.target.value;
                          update(d.key, { options });
                        }}
                        aria-label={`Option ${LETTERS[j]}`}
                      />
                    </label>
                  ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <select className="input !min-h-0 !w-auto !py-1 text-sm" value={d.subject} onChange={(e) => update(d.key, { subject: e.target.value as Subject, subTopic: defaultSubTopic(e.target.value as Subject) })} aria-label="Subject">
                  {SUBJECTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.short}
                    </option>
                  ))}
                </select>
                <select className="input !min-h-0 !w-auto !py-1 text-sm" value={d.subTopic} onChange={(e) => update(d.key, { subTopic: e.target.value })} aria-label="Sub-topic">
                  {subTopicsFor(d.subject).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <select className="input !min-h-0 !w-auto !py-1 text-sm" value={d.difficulty} onChange={(e) => update(d.key, { difficulty: Number(e.target.value) as Difficulty })} aria-label="Difficulty">
                  <option value={1}>Easy</option>
                  <option value={2}>Medium</option>
                  <option value={3}>Hard</option>
                </select>
                <input className="input !min-h-0 flex-1 !py-1 text-sm" placeholder="Clue (optional)" value={d.clue} onChange={(e) => update(d.key, { clue: e.target.value })} />
                <input className="input !min-h-0 flex-1 !py-1 text-sm" placeholder="Worked explanation (optional)" value={d.explanation} onChange={(e) => update(d.key, { explanation: e.target.value })} />
              </div>
              {problems.length > 0 && d.include && <p className="mt-1.5 text-xs text-amber-700">⚠ {problems.join(' · ')}</p>}
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex justify-end">
        <button className="btn-primary" disabled={!ready} onClick={onSave}>
          Save {ready} to Question Bank
        </button>
      </div>
    </section>
  );
}
