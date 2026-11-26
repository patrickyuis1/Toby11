import { GenerationError, textKey, textOpt, type GeneratorDef } from '../generatorTypes';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const L = (i: number) => ALPHA[((i % 26) + 26) % 26];

const numberSeries: GeneratorDef = {
  key: 'vr.number-series',
  subject: 'vr',
  subTopic: 'vr.number-series',
  questionType: 'Number Series',
  minStage: 1,
  targetSeconds: 30,
  optionKey: textKey,
  make(rng, d) {
    const type = d === 1 ? rng.pick(['add', 'sub']) : d === 2 ? rng.pick(['add', 'sub', 'growing', 'double']) : rng.pick(['growing', 'alternate', 'double', 'squares']);
    let seq: number[] = [];
    let rule = '';
    if (type === 'add' || type === 'sub') {
      const step = rng.int(2, d === 1 ? 9 : 15) * (type === 'sub' ? -1 : 1);
      const start = type === 'sub' ? rng.int(60, 99) : rng.int(1, 30);
      seq = Array.from({ length: 6 }, (_, i) => start + i * step);
      rule = `The numbers ${step > 0 ? 'go up' : 'go down'} by ${Math.abs(step)} each time.`;
    } else if (type === 'growing') {
      const start = rng.int(1, 20);
      const inc = rng.int(1, 3);
      seq = [start];
      for (let i = 1; i < 6; i++) seq.push(seq[i - 1] + inc * i);
      rule = `The gap grows each time: +${inc}, +${inc * 2}, +${inc * 3}, +${inc * 4}, +${inc * 5}.`;
    } else if (type === 'double') {
      const start = rng.int(1, 6);
      seq = Array.from({ length: 6 }, (_, i) => start * 2 ** i);
      rule = 'Each number is double the one before.';
    } else if (type === 'alternate') {
      const a = rng.int(2, 9);
      const b = rng.int(2, 9);
      const s1 = rng.int(1, 20);
      const s2 = rng.int(30, 60);
      seq = [s1, s2, s1 + a, s2 - b, s1 + 2 * a, s2 - 2 * b];
      rule = `There are two series taking turns: one goes up by ${a} (${s1}, ${s1 + a}, ${s1 + 2 * a}) and the other goes down by ${b} (${s2}, ${s2 - b}, ${s2 - 2 * b}).`;
    } else {
      const s = rng.int(1, 5);
      seq = Array.from({ length: 6 }, (_, i) => (s + i) ** 2);
      rule = `These are square numbers: ${s}×${s}, ${s + 1}×${s + 1}, ${s + 2}×${s + 2}, …`;
    }
    if (seq.some((x) => x < 0)) throw new GenerationError('negative');
    const ans = seq[5];
    const prevGap = seq[4] - seq[3];
    return {
      prompt: `Find the number that comes next: ${seq.slice(0, 5).join(', ')}, ?`,
      correct: textOpt(ans),
      distractors: [seq[4] + prevGap, ans + 1, ans - 1, ans + 2, ans - 2, ans + 10].filter((x) => x >= 0).map(textOpt),
      clue: 'Write the gaps between the numbers underneath.',
      workedSolution: [rule, `So the next number is ${ans}.`],
    };
  },
};

const letterSeries: GeneratorDef = {
  key: 'vr.letter-series',
  subject: 'vr',
  subTopic: 'vr.letter-series',
  questionType: 'Letter Series',
  minStage: 1,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng, d) {
    const len = d === 1 ? 1 : 2;
    const starts = Array.from({ length: len }, () => rng.int(0, 25));
    const steps = Array.from({ length: len }, () => rng.pick(d === 3 ? [-3, -2, 2, 3, 4, 5] : [1, 2, 3, -1, -2]));
    const term = (i: number, over: number[] = steps) => starts.map((s, j) => L(s + i * over[j])).join('');
    const seq = [0, 1, 2, 3].map((i) => term(i));
    const ans = term(4);
    const wrong = [term(4, steps.map((s) => s + 1)), term(4, steps.map((s) => s - 1)), term(5), term(3), len === 2 ? ans[1] + ans[0] : L(starts[0] + 4 * steps[0] + 2)];
    const moves = steps.map((s) => `${s > 0 ? 'forward' : 'back'} ${Math.abs(s)}`);
    return {
      prompt: `Find the next ${len === 1 ? 'letter' : 'pair of letters'} in the series: ${seq.join(', ')}, ?`,
      correct: textOpt(ans),
      distractors: wrong.map(textOpt),
      clue: 'Use the alphabet line. Count how many letters each one jumps.',
      workedSolution: [
        len === 1 ? `Each letter moves ${moves[0]} in the alphabet.` : `The first letter moves ${moves[0]} each time; the second letter moves ${moves[1]}.`,
        'If you go past Z, carry on from A (or past A, carry on from Z).',
        `So the next ${len === 1 ? 'letter is' : 'pair is'} ${ans}.`,
      ],
    };
  },
};

const letterConnections: GeneratorDef = {
  key: 'vr.letter-connections',
  subject: 'vr',
  subTopic: 'vr.letter-connections',
  questionType: 'Letter Connections',
  minStage: 2,
  targetSeconds: 45,
  optionKey: textKey,
  make(rng, d) {
    const s1 = rng.int(1, 3) * (rng.chance(0.5) ? 1 : -1);
    const s2 = d === 1 ? s1 : rng.int(1, 4) * (rng.chance(0.5) ? 1 : -1);
    const a = rng.int(0, 25);
    const b = rng.int(0, 25);
    const c = rng.int(0, 25);
    const e = rng.int(0, 25);
    const p1 = L(a) + L(b);
    const p2 = L(a + s1) + L(b + s2);
    const q1 = L(c) + L(e);
    const ans = L(c + s1) + L(e + s2);
    return {
      prompt: `${p1} is to ${p2} as ${q1} is to ?`,
      correct: textOpt(ans),
      distractors: [L(c + s2) + L(e + s1), L(c + s1 + 1) + L(e + s2), L(c + s1) + L(e + s2 - 1), L(c - s1) + L(e - s2), L(e + s2) + L(c + s1)].map(textOpt),
      clue: 'Work out how far the FIRST letter moves, then the SECOND letter, separately.',
      workedSolution: [
        `${L(a)} → ${L(a + s1)} is ${s1 > 0 ? 'forward' : 'back'} ${Math.abs(s1)}; ${L(b)} → ${L(b + s2)} is ${s2 > 0 ? 'forward' : 'back'} ${Math.abs(s2)}.`,
        `Do the same to ${q1}: ${L(c)} → ${L(c + s1)}, ${L(e)} → ${L(e + s2)}.`,
        `Answer: ${ans}.`,
      ],
    };
  },
};

const completeSum: GeneratorDef = {
  key: 'vr.complete-sum',
  subject: 'vr',
  subTopic: 'vr.complete-the-sum',
  questionType: 'Complete the Sum',
  minStage: 2,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng) {
    const a = rng.int(3, 12);
    const b = rng.int(2, 9);
    const left = a * b;
    const form = rng.pick(['minus', 'plus', 'div']);
    let prompt = '';
    let ans = 0;
    let step = '';
    if (form === 'minus') {
      const c = left + rng.int(3, 30);
      ans = c - left;
      prompt = `${a} × ${b} = ${c} − ?`;
      step = `${c} − ? = ${left}, so ? = ${c} − ${left} = ${ans}.`;
    } else if (form === 'plus') {
      const c = rng.int(1, left - 1);
      ans = left - c;
      prompt = `${a} × ${b} = ${c} + ?`;
      step = `${c} + ? = ${left}, so ? = ${left} − ${c} = ${ans}.`;
    } else {
      const k = rng.pick([2, 3, 4, 5]);
      ans = left * k;
      prompt = `${a} × ${b} = ? ÷ ${k}`;
      step = `? ÷ ${k} = ${left}, so ? = ${left} × ${k} = ${ans}.`;
    }
    return {
      prompt: `Find the number that completes the sum: ${prompt}`,
      correct: textOpt(ans),
      distractors: [left, ans + 1, ans - 1, ans + 10, Math.max(1, ans - 10), ans * 2].filter((x) => x > 0).map(textOpt),
      clue: 'Work out the complete side first.',
      workedSolution: [`Work out the left side: ${a} × ${b} = ${left}.`, `Both sides must be equal. ${step}`],
    };
  },
};

const lettersForNumbers: GeneratorDef = {
  key: 'vr.letters-numbers',
  subject: 'vr',
  subTopic: 'vr.letters-for-numbers',
  questionType: 'Letters for Numbers',
  minStage: 2,
  targetSeconds: 50,
  optionKey: textKey,
  make(rng) {
    const letters = ['P', 'Q', 'R', 'S', 'T'];
    const values = rng.shuffle([1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20]).slice(0, 5);
    const map = Object.fromEntries(letters.map((l, i) => [l, values[i]])) as Record<string, number>;
    type Cand = { x: string; y: string; z: string; op: string; res: number };
    const cands: Cand[] = [];
    for (const x of letters) for (const y of letters) for (const z of letters) {
      if (x === y || y === z || x === z) continue;
      for (const op of ['+', '-', '×']) {
        const res = op === '+' ? map[x] + map[y] - map[z] : op === '-' ? map[x] - map[y] + map[z] : map[x] * map[y] - map[z];
        if (letters.some((l) => map[l] === res)) cands.push({ x, y, z, op, res });
      }
    }
    if (!cands.length) throw new GenerationError('no matching letter');
    const { x, y, z, op, res } = rng.pick(cands);
    const hit = letters.find((l) => map[l] === res)!;
    const expr = op === '+' ? `${x} + ${y} − ${z}` : op === '-' ? `${x} − ${y} + ${z}` : `${x} × ${y} − ${z}`;
    return {
      prompt: `If ${letters.map((l) => `${l} = ${map[l]}`).join(', ')}, what is the answer to ${expr}? Give your answer as a letter.`,
      correct: textOpt(hit),
      distractors: letters.filter((l) => l !== hit).map(textOpt),
      clue: 'Swap each letter for its number, do the sum, then swap back.',
      workedSolution: [
        `Swap letters for numbers: ${expr.replace(/[P-T]/g, (m) => String(map[m]))}.`,
        `That equals ${res}.`,
        `${res} is the value of ${hit}, so the answer is ${hit}.`,
      ],
    };
  },
};

const relatedNumbers: GeneratorDef = {
  key: 'vr.related-numbers',
  subject: 'vr',
  subTopic: 'vr.related-numbers',
  questionType: 'Related Numbers',
  minStage: 2,
  targetSeconds: 45,
  optionKey: textKey,
  make(rng, d) {
    type Rule = { f: (a: number, b: number) => number; text: string; ok: (a: number, b: number) => boolean };
    const rules: Rule[] = [
      { f: (a, b) => a * b, text: 'multiply the two outside numbers', ok: () => true },
      { f: (a, b) => a + b, text: 'add the two outside numbers', ok: () => true },
      { f: (a, b) => a - b, text: 'take the right number away from the left', ok: (a, b) => a > b },
      { f: (a, b) => a * b + 1, text: 'multiply the outside numbers, then add 1', ok: () => true },
      { f: (a, b) => (a + b) * 2, text: 'add the outside numbers, then double', ok: () => true },
      { f: (a, b) => a / b, text: 'divide the left number by the right number', ok: (a, b) => a % b === 0 },
    ];
    const pool = d === 1 ? rules.slice(0, 3) : d === 2 ? rules.slice(0, 5) : rules;
    const rule = rng.pick(pool);
    const groups: Array<[number, number]> = [];
    let guard = 0;
    while (groups.length < 3 && guard++ < 200) {
      const a = rule === rules[5] ? rng.int(2, 9) * rng.int(2, 9) : rng.int(2, 15);
      const b = rng.int(2, 9);
      if (rule.ok(a, b) && !groups.some((g) => g[0] === a && g[1] === b)) groups.push([a, b]);
    }
    if (groups.length < 3) throw new GenerationError('no groups');
    // The rule must be the only one in the pool that fits both example groups.
    const fits = rules.filter((r) => groups.slice(0, 2).every(([a, b]) => r.ok(a, b) && r.f(a, b) === rule.f(a, b)));
    if (fits.length !== 1) throw new GenerationError('ambiguous rule');
    const [a, b] = groups[2];
    const ans = rule.f(a, b);
    const others = rules.filter((r) => r !== rule && r.ok(a, b)).map((r) => r.f(a, b));
    return {
      prompt: `Find the number that completes the last group in the same way: ${groups
        .slice(0, 2)
        .map(([x, y]) => `(${x} [${rule.f(x, y)}] ${y})`)
        .join(' ')} (${a} [ ? ] ${b})`,
      correct: textOpt(ans),
      distractors: [...others, ans + 1, ans - 1, ans + 2, ans + 10].filter((x) => Number.isInteger(x) && x >= 0).map(textOpt),
      clue: 'Try +, −, × and ÷ on the first group. Then check the same rule works for the second group.',
      workedSolution: [`The rule is: ${rule.text}.`, `Check: ${groups.slice(0, 2).map(([x, y]) => `${x} and ${y} give ${rule.f(x, y)}`).join('; ')}.`, `So ${a} and ${b} give ${ans}.`],
    };
  },
};

export const VR_GENERATORS: GeneratorDef[] = [relatedNumbers, numberSeries, letterSeries, letterConnections, completeSum, lettersForNumbers];
