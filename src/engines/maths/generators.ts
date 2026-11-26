import type { Rng } from '../../lib/util';
import { GenerationError, textKey, textOpt, type GeneratorDef } from '../generatorTypes';

const fmt = (n: number) => n.toLocaleString('en-GB');
const money = (pence: number) => (pence < 100 ? `${pence}p` : `£${(pence / 100).toFixed(2)}`);
const nums = (xs: number[]) => xs.filter((x) => Number.isFinite(x) && x >= 0);

const arithmetic: GeneratorDef = {
  key: 'maths.arithmetic',
  subject: 'maths',
  subTopic: 'maths.arithmetic',
  questionType: 'Arithmetic',
  minStage: 1,
  targetSeconds: 30,
  optionKey: textKey,
  make(rng, d) {
    const op = rng.pick(d === 1 ? ['+', '-', '×'] : ['+', '-', '×', '÷']);
    let a: number;
    let b: number;
    let ans: number;
    let steps: string[];
    let wrong: number[];
    if (op === '+') {
      a = d === 1 ? rng.int(24, 89) : d === 2 ? rng.int(146, 789) : rng.int(1234, 8765);
      b = d === 1 ? rng.int(17, 68) : d === 2 ? rng.int(158, 699) : rng.int(1456, 3999);
      ans = a + b;
      steps = [`Line up the digits by place value: ${fmt(a)} + ${fmt(b)}.`, 'Add the ones first, carry any ten into the tens column, then keep going left.', `${fmt(a)} + ${fmt(b)} = ${fmt(ans)}.`];
      wrong = [ans - 10, ans + 10, ans - 1, ans + 100, ans - 100, ans + 1];
    } else if (op === '-') {
      a = d === 1 ? rng.int(52, 98) : d === 2 ? rng.int(402, 950) : rng.int(3005, 9500);
      b = d === 1 ? rng.int(17, a - 12) : d === 2 ? rng.int(128, a - 60) : rng.int(1278, a - 400);
      ans = a - b;
      steps = [`Line up the digits: ${fmt(a)} − ${fmt(b)}.`, 'Start with the ones. If the top digit is smaller, exchange 1 ten for 10 ones.', `${fmt(a)} − ${fmt(b)} = ${fmt(ans)}. Check: ${fmt(ans)} + ${fmt(b)} = ${fmt(a)} ✓`];
      wrong = [ans + 10, ans - 10, ans + 1, ans + 100, ans - 1, ans - 100];
    } else if (op === '×') {
      a = d === 1 ? rng.int(3, 12) : d === 2 ? rng.int(13, 49) : rng.int(24, 99);
      b = d === 1 ? rng.int(3, 12) : d === 2 ? rng.int(3, 9) : rng.int(12, 25);
      ans = a * b;
      steps =
        d === 1
          ? [`This is a times-table fact: ${a} × ${b}.`, `${a} × ${b} = ${ans}.`]
          : [`Split ${a} into tens and ones: ${Math.floor(a / 10) * 10} and ${a % 10}.`, `${Math.floor(a / 10) * 10} × ${b} = ${Math.floor(a / 10) * 10 * b} and ${a % 10} × ${b} = ${(a % 10) * b}.`, `Add them: ${fmt(ans)}.`];
      wrong = [ans + a, ans - a, ans + b, ans - b, ans + 10, ans - 10];
    } else {
      b = d === 2 ? rng.int(3, 9) : rng.int(6, 12);
      ans = d === 2 ? rng.int(12, 45) : rng.int(21, 99);
      a = ans * b;
      steps = [`Ask: how many ${b}s make ${fmt(a)}?`, `${b} × ${ans} = ${fmt(a)}, so ${fmt(a)} ÷ ${b} = ${ans}.`];
      wrong = [ans + 1, ans - 1, ans + 10, ans - 10, ans + 2, ans * 2];
    }
    return {
      prompt: `What is ${fmt(a)} ${op} ${fmt(b)}?`,
      correct: textOpt(fmt(ans)),
      distractors: nums(wrong).map((w) => textOpt(fmt(w))),
      clue: op === '÷' ? 'Use the times table backwards.' : op === '×' ? 'Break the bigger number into tens and ones.' : 'Line the numbers up in columns and start with the ones.',
      workedSolution: steps,
    };
  },
};

const placeValue: GeneratorDef = {
  key: 'maths.place-value',
  subject: 'maths',
  subTopic: 'maths.place-value',
  questionType: 'Place Value',
  minStage: 1,
  targetSeconds: 25,
  optionKey: textKey,
  make(rng, d) {
    if (rng.chance(0.5)) {
      const digits = d === 1 ? 4 : d === 2 ? 5 : 6;
      const n = rng.int(10 ** (digits - 1), 10 ** digits - 1);
      const s = String(n);
      const pos = rng.int(0, digits - 2);
      const dig = Number(s[pos]);
      if (dig === 0 || s.indexOf(s[pos]) !== pos || s.lastIndexOf(s[pos]) !== pos) throw new GenerationError('ambiguous digit');
      const value = dig * 10 ** (digits - 1 - pos);
      const names = ['ones', 'tens', 'hundreds', 'thousands', 'ten thousands', 'hundred thousands'];
      return {
        prompt: `What is the value of the digit ${dig} in ${fmt(n)}?`,
        correct: textOpt(fmt(value)),
        distractors: [value / 10, value * 10, value / 100, value * 100, dig].filter((x) => Number.isInteger(x) && x >= 1).map((x) => textOpt(fmt(x))),
        clue: 'Say the number out loud. Which column is the digit in?',
        workedSolution: [`In ${fmt(n)}, the ${dig} is in the ${names[digits - 1 - pos]} column.`, `So it is worth ${dig} × ${fmt(10 ** (digits - 1 - pos))} = ${fmt(value)}.`],
      };
    }
    const to = d === 1 ? 10 : d === 2 ? 100 : 1000;
    const n = rng.int(to * 3, to * 99) + rng.int(1, to - 1);
    if (n % to === to / 2) throw new GenerationError('tie');
    const ans = Math.round(n / to) * to;
    const down = Math.floor(n / to) * to;
    const up = down + to;
    return {
      prompt: `Round ${fmt(n)} to the nearest ${fmt(to)}.`,
      correct: textOpt(fmt(ans)),
      distractors: [down, up, ans + to, ans - to, Math.round(n / (to * 10)) * to * 10, Math.round(n / (to / 10 || 1)) * (to / 10 || 1)].filter((x) => x > 0).map((x) => textOpt(fmt(x))),
      clue: `Which two multiples of ${fmt(to)} is it between? Which is it closer to?`,
      workedSolution: [`${fmt(n)} is between ${fmt(down)} and ${fmt(up)}.`, `Look at the digit to the right of the rounding column: ${n - down >= to / 2 ? 'it is 5 or more, so round up' : 'it is less than 5, so round down'}.`, `Answer: ${fmt(ans)}.`],
    };
  },
};

const fractions: GeneratorDef = {
  key: 'maths.fdp',
  subject: 'maths',
  subTopic: 'maths.fdp',
  questionType: 'Fractions of Amounts',
  minStage: 1,
  targetSeconds: 35,
  optionKey: textKey,
  make(rng, d) {
    if (d === 3 && rng.chance(0.5)) {
      const p = rng.pick([10, 20, 25, 50, 75, 5, 15]);
      const whole = rng.pick([40, 60, 80, 120, 160, 200, 240, 360]);
      const ans = (p * whole) / 100;
      if (!Number.isInteger(ans)) throw new GenerationError('non-integer');
      return {
        prompt: `What is ${p}% of ${whole}?`,
        correct: textOpt(ans),
        distractors: [whole / 10, whole - ans, ans * 2, ans / 2, ans + 10, p].filter((x) => Number.isInteger(x) && x > 0).map(textOpt),
        clue: '10% means divide by 10. Can you build the percentage from 10%, 5% or 50%?',
        workedSolution: [`10% of ${whole} is ${whole / 10}.`, `${p}% is ${p / 10} lots of 10%, so ${p / 10} × ${whole / 10} = ${ans}.`],
      };
    }
    const den = rng.pick(d === 1 ? [2, 3, 4, 5, 10] : [3, 4, 5, 6, 8, 10, 12]);
    const num = d === 1 ? rng.int(1, Math.min(3, den - 1)) : rng.int(2, den - 1);
    const unit = rng.int(2, d === 1 ? 10 : 15);
    const whole = den * unit;
    const ans = num * unit;
    return {
      prompt: `What is ${num}/${den} of ${whole}?`,
      correct: textOpt(ans),
      distractors: [unit, whole - ans, ans + unit, ans - unit, whole / num, num * den].filter((x) => Number.isInteger(x) && x > 0).map(textOpt),
      clue: 'First find ONE part by dividing by the bottom number.',
      workedSolution: [`Divide by the denominator to find one part: ${whole} ÷ ${den} = ${unit}.`, `Multiply by the numerator to get ${num} parts: ${unit} × ${num} = ${ans}.`],
    };
  },
};

const ratio: GeneratorDef = {
  key: 'maths.ratio',
  subject: 'maths',
  subTopic: 'maths.ratio',
  questionType: 'Ratio',
  minStage: 2,
  targetSeconds: 45,
  optionKey: textKey,
  make(rng) {
    const a = rng.int(1, 5);
    const b = rng.int(2, 7);
    if (a === b) throw new GenerationError('equal parts');
    const k = rng.int(2, 8);
    const total = (a + b) * k;
    const thing = rng.pick(['beads', 'marbles', 'stickers', 'cards']);
    const [c1, c2] = rng.pick([
      ['red', 'blue'],
      ['green', 'yellow'],
      ['gold', 'silver'],
    ]);
    const ans = a * k;
    return {
      prompt: `A bag holds ${c1} and ${c2} ${thing} in the ratio ${a} : ${b}. There are ${total} ${thing} altogether. How many are ${c1}?`,
      correct: textOpt(ans),
      distractors: [b * k, k, a * b, total - a, ans + k, Math.round(total / a)].filter((x) => x > 0).map(textOpt),
      clue: `How many parts are there altogether? (${a} + ${b})`,
      workedSolution: [`Total parts: ${a} + ${b} = ${a + b}.`, `One part is ${total} ÷ ${a + b} = ${k}.`, `${c1} has ${a} parts: ${a} × ${k} = ${ans}.`],
    };
  },
};

const algebra: GeneratorDef = {
  key: 'maths.algebra',
  subject: 'maths',
  subTopic: 'maths.algebra',
  questionType: 'Missing Numbers',
  minStage: 1,
  targetSeconds: 35,
  optionKey: textKey,
  make(rng, d) {
    if (d === 1) {
      const x = rng.int(3, 12);
      const m = rng.int(3, 9);
      const useMult = rng.chance(0.5);
      const res = useMult ? x * m : x + m * 7;
      const add = m * 7;
      return {
        prompt: useMult ? `? × ${m} = ${res}. What is the missing number?` : `? + ${add} = ${res}. What is the missing number?`,
        correct: textOpt(x),
        distractors: (useMult ? [res - m, res + m, x + 1, x - 1, m] : [res + add, x + 1, x - 1, x + 10, add]).filter((v) => v > 0).map(textOpt),
        clue: 'Undo it! Use the opposite operation.',
        workedSolution: useMult ? [`The opposite of × ${m} is ÷ ${m}.`, `${res} ÷ ${m} = ${x}.`] : [`The opposite of + ${add} is − ${add}.`, `${res} − ${add} = ${x}.`],
      };
    }
    const a = rng.int(2, 9);
    const x = rng.int(2, 15);
    const b = rng.int(1, 20);
    const res = a * x + b;
    return {
      prompt: `${a}n + ${b} = ${res}. What is n?`,
      correct: textOpt(x),
      distractors: [(res + b) / a, res - b, x + 1, x - 1, Math.floor(res / a)].filter((v) => Number.isInteger(v) && v > 0).map(textOpt),
      clue: `Take away ${b} from both sides first.`,
      workedSolution: [`Subtract ${b}: ${a}n = ${res - b}.`, `Divide by ${a}: n = ${(res - b) / a}.`, `Check: ${a} × ${x} + ${b} = ${res} ✓`],
    };
  },
};

const pad = (n: number) => String(n).padStart(2, '0');
const clock = (mins: number) => {
  const h24 = Math.floor(mins / 60) % 24;
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${pad(mins % 60)} ${h24 < 12 ? 'am' : 'pm'}`;
};

const measurement: GeneratorDef = {
  key: 'maths.measurement',
  subject: 'maths',
  subTopic: 'maths.measurement',
  questionType: 'Time & Units',
  minStage: 1,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng, d) {
    if (rng.chance(0.55)) {
      const start = rng.int(9 * 12, 17 * 12) * 5; // between 9:00 and 17:00 in 5 min steps
      const dur = d === 1 ? rng.pick([30, 45, 50, 75, 90]) : rng.int(7, 30) * 5 + (d === 3 ? 60 : 0);
      const end = start + dur;
      const wrongs = [end - 10, end + 10, end - 60, end + 60, end - 20];
      const durText = dur >= 60 ? `${Math.floor(dur / 60)} hour${dur >= 120 ? 's' : ''}${dur % 60 ? ` ${dur % 60} minutes` : ''}` : `${dur} minutes`;
      return {
        prompt: `A film starts at ${clock(start)} and lasts ${durText}. What time does it finish?`,
        correct: textOpt(clock(end)),
        distractors: [...wrongs, end - 40].map((t) => textOpt(clock(t))),
        clue: 'Count on to the next o’clock first, then add what is left.',
        workedSolution: [`Start at ${clock(start)}.`, `Count on ${60 - (start % 60) === 60 ? 'in hours' : `${60 - (start % 60)} minutes to ${clock(start + (60 - (start % 60)))}`}, then add the rest.`, `${clock(start)} + ${durText} = ${clock(end)}. Remember: there are 60 minutes in an hour, not 100.`],
      };
    }
    const conv = rng.pick([
      { from: 'litres', to: 'millilitres', f: 1000 },
      { from: 'kilograms', to: 'grams', f: 1000 },
      { from: 'metres', to: 'centimetres', f: 100 },
      { from: 'kilometres', to: 'metres', f: 1000 },
      { from: 'centimetres', to: 'millimetres', f: 10 },
    ]);
    const v = d === 1 ? rng.int(2, 9) : rng.int(11, 95) / 10;
    const ans = Math.round(v * conv.f);
    return {
      prompt: `How many ${conv.to} are there in ${v} ${conv.from}?`,
      correct: textOpt(fmt(ans)),
      distractors: [ans / 10, ans * 10, v * (conv.f === 1000 ? 100 : 1000), ans + conv.f, ans / 100].filter((x) => x > 0 && Number.isInteger(x)).map((x) => textOpt(fmt(x))),
      clue: `1 ${conv.from.replace(/s$/, '')} = ${fmt(conv.f)} ${conv.to}.`,
      workedSolution: [`There are ${fmt(conv.f)} ${conv.to} in 1 ${conv.from.replace(/s$/, '')}.`, `${v} × ${fmt(conv.f)} = ${fmt(ans)}.`],
    };
  },
};

const geometry: GeneratorDef = {
  key: 'maths.geometry',
  subject: 'maths',
  subTopic: 'maths.geometry',
  questionType: 'Geometry',
  minStage: 1,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng, d) {
    const kind = rng.pick(d === 1 ? ['perimeter', 'area', 'straight'] : ['perimeter', 'area', 'straight', 'triangle', 'around']);
    if (kind === 'perimeter' || kind === 'area') {
      const w = rng.int(3, d === 1 ? 9 : 15);
      const h = rng.int(2, w - 1);
      const per = 2 * (w + h);
      const area = w * h;
      const isPer = kind === 'perimeter';
      return {
        prompt: `A rectangle is ${w} cm long and ${h} cm wide. What is its ${isPer ? 'perimeter' : 'area'}?`,
        correct: textOpt(isPer ? `${per} cm` : `${area} cm²`),
        distractors: (isPer ? [area, w + h, per + 2, per - 2, 4 * w] : [per, w + h, area + w, area - h, 2 * area]).map((x) => textOpt(isPer ? `${x} cm` : `${x} cm²`)),
        clue: isPer ? 'Perimeter is the distance all the way round the edge.' : 'Area is the space inside: length × width.',
        workedSolution: isPer ? [`Add all four sides: ${w} + ${h} + ${w} + ${h}.`, `= ${per} cm.`] : [`Area = length × width = ${w} × ${h}.`, `= ${area} cm².`],
      };
    }
    if (kind === 'straight' || kind === 'around') {
      const total = kind === 'straight' ? 180 : 360;
      const a = rng.int(2, 15) * 5 + (d === 3 ? rng.int(1, 4) : 0);
      const b = kind === 'around' ? rng.int(8, 20) * 5 : 0;
      const ans = total - a - b;
      return {
        prompt:
          kind === 'straight'
            ? `Two angles sit together on a straight line. One is ${a}°. What is the other?`
            : `Three angles meet at a point. Two of them are ${a}° and ${b}°. What is the third?`,
        correct: textOpt(`${ans}°`),
        distractors: [360 - a - b === ans ? 180 - a : 360 - a - b, 90 - a > 0 ? 90 - a : ans + 20, ans + 10, ans - 10, ans + 5].map((x) => textOpt(`${x}°`)),
        clue: kind === 'straight' ? 'Angles on a straight line add up to 180°.' : 'Angles around a point add up to 360°.',
        workedSolution: [`Angles ${kind === 'straight' ? 'on a straight line' : 'around a point'} add up to ${total}°.`, `${total} − ${a}${b ? ` − ${b}` : ''} = ${ans}°.`],
      };
    }
    const a = rng.int(5, 14) * 5;
    const b = rng.int(5, 14) * 5;
    const ans = 180 - a - b;
    if (ans <= 10) throw new GenerationError('degenerate');
    return {
      prompt: `A triangle has angles of ${a}° and ${b}°. What is the third angle?`,
      correct: textOpt(`${ans}°`),
      distractors: [360 - a - b, ans + 10, ans - 10, 90 - Math.min(a, b) > 0 ? 90 - Math.min(a, b) : ans + 15, ans + 5].map((x) => textOpt(`${x}°`)),
      clue: 'The angles inside a triangle add up to 180°.',
      workedSolution: ['The three angles of any triangle add up to 180°.', `${a} + ${b} = ${a + b}.`, `180 − ${a + b} = ${ans}°.`],
    };
  },
};

const wordProblems: GeneratorDef = {
  key: 'maths.word',
  subject: 'maths',
  subTopic: 'maths.data',
  questionType: 'Word Problems',
  minStage: 1,
  targetSeconds: 50,
  optionKey: textKey,
  make(rng: Rng, d) {
    const item = rng.pick(['pencils', 'stickers', 'apples', 'comics', 'badges']);
    const name = rng.pick(['Sam', 'Aisha', 'Leo', 'Priya', 'Max', 'Ella']);
    const price = d === 1 ? rng.int(2, 9) * 5 : rng.int(11, 49) * 5;
    const qty = rng.int(2, d === 1 ? 4 : 6);
    const cost = price * qty;
    const paid = d === 1 ? 100 : cost < 500 ? 500 : 1000;
    if (paid <= cost) throw new GenerationError('not enough money');
    const change = paid - cost;
    return {
      prompt: `${name} buys ${qty} ${item} costing ${money(price)} each and pays with ${money(paid)}. How much change does ${name} get?`,
      correct: textOpt(money(change)),
      distractors: [cost, paid - price, change + price, change - 5, change + 10].filter((x) => x > 0).map((x) => textOpt(money(x))),
      clue: 'Two steps: first find the total cost, then take it away from the money paid.',
      workedSolution: [`Total cost: ${qty} × ${money(price)} = ${money(cost)}.`, `Change: ${money(paid)} − ${money(cost)} = ${money(change)}.`],
    };
  },
};

export const MATHS_GENERATORS: GeneratorDef[] = [arithmetic, placeValue, fractions, ratio, algebra, measurement, geometry, wordProblems];
