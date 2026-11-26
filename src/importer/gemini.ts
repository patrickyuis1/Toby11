import { SUB_TOPICS } from '../curriculum/taxonomy';
import { parseJsonImport } from './structured';
import type { ImportResult } from './drafts';

/**
 * Optional AI extraction: sends pasted paper text to Google's Gemini API using the parent's own key,
 * and asks for questions in the app's import JSON format. Output still goes through the normal
 * preview so the parent checks every question before saving.
 */
export async function extractWithGemini(apiKey: string, model: string, text: string, paperName: string): Promise<ImportResult> {
  const topics = SUB_TOPICS.map((t) => `${t.id} (${t.label})`).join('; ');
  const prompt = `You convert 11+ practice paper text into structured multiple-choice questions for the GL Assessment exam.
Return ONLY JSON with this shape:
{"paper":{"name":string},"passages":[{"id":string,"title":string,"text":string}],"questions":[{"subject":"maths"|"english"|"vr"|"nvr","subTopic":string,"passageId"?:string,"prompt":string,"options":string[],"answer":"A"|"B"|"C"|"D"|"E"|null,"difficulty":1|2|3,"clue":string,"explanation":string[]}]}
Rules:
- Keep question and option wording exactly as written. Up to 5 options, in order A–E.
- If an answer key is present use it; otherwise set answer to null. Never guess answers.
- subTopic must be one of: ${topics}
- Write a short child-friendly clue and 1–3 explanation steps for an 8-year-old. Use null-free strings.
- Skip questions that depend on pictures (non-verbal reasoning diagrams).
Paper name: ${paperName}
TEXT:
${text.slice(0, 60000)}`;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model || 'gemini-2.5-flash')}:generateContent`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.1 } }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Gemini request failed (${res.status}). ${body.slice(0, 200)}`);
  }
  const json = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const out = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  if (!out) throw new Error('Gemini returned an empty response.');
  return parseJsonImport(out.replace(/^```(json)?|```$/g, '').trim());
}
