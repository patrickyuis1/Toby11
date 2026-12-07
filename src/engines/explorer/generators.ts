// Explorer Challenge (KS2) generators: apply Year 5 science, geography and history to unfamiliar
// maps, tables and timelines. Every item is built from data, and the same data produces the solution.
import { GenerationError, textKey, textOpt, type GeneratorDef } from '../generatorTypes';

// ------------------------------------------------------------------ map grid & compass
const LANDMARKS: Array<{ e: string; name: string }> = [
  { e: '🏰', name: 'castle' },
  { e: '🌳', name: 'wood' },
  { e: '⛪', name: 'church' },
  { e: '🏠', name: 'farmhouse' },
  { e: '🌉', name: 'bridge' },
  { e: '🗼', name: 'tower' },
  { e: '🏫', name: 'school' },
  { e: '⛺', name: 'campsite' },
  { e: '🌊', name: 'lake' },
  { e: '⛰️', name: 'hill' },
  { e: '🚉', name: 'station' },
  { e: '🎡', name: 'fairground' },
];
const COLS = ['A', 'B', 'C', 'D', 'E'];
const DIRS: Record<string, string> = { '0,1': 'north', '1,1': 'north-east', '1,0': 'east', '1,-1': 'south-east', '0,-1': 'south', '-1,-1': 'south-west', '-1,0': 'west', '-1,1': 'north-west' };
const ALL_DIRS = Object.values(DIRS);

const mapGrid: GeneratorDef = {
  key: 'explorer.map',
  subject: 'explorer',
  subTopic: 'explorer.geography',
  questionType: 'Maps & Compass',
  minStage: 1,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng, d) {
    const n = d === 1 ? 5 : 6;
    const marks = rng.shuffle(LANDMARKS).slice(0, n);
    const cells = rng.shuffle(Array.from({ length: 25 }, (_, i) => i)).slice(0, n);
    const placed = marks.map((m, i) => ({ ...m, col: cells[i] % 5, row: Math.floor(cells[i] / 5) + 1 }));
    const ref = (p: { col: number; row: number }) => `${COLS[p.col]}${p.row}`;
    const rows: string[][] = [];
    for (let r = 5; r >= 1; r--) {
      rows.push([String(r), ...COLS.map((_, c) => placed.find((p) => p.col === c && p.row === r)?.e ?? '')]);
    }
    const key = placed.map((p) => `${p.e} ${p.name}`).join('   ');
    const table = { caption: `Map of Explorer Valley (north is at the top ⬆️)\nKey: ${key}`, headers: ['', ...COLS], rows, grid: true };
    const kind = d === 1 ? rng.pick(['at', 'where']) : rng.pick(['where', 'dir', 'dir']);
    if (kind === 'at') {
      const t = rng.pick(placed);
      return {
        prompt: `What is in square ${ref(t)}?`,
        table,
        correct: textOpt(`the ${t.name}`),
        distractors: rng.shuffle(placed.filter((p) => p !== t)).map((p) => textOpt(`the ${p.name}`)),
        clue: 'Go ALONG the bottom to find the letter first, then UP the side to find the number.',
        workedSolution: [`Find column ${COLS[t.col]} along the bottom, then row ${t.row} up the side.`, `Square ${ref(t)} has ${t.e}, the ${t.name}.`],
        questionType: 'Grid References',
      };
    }
    if (kind === 'where') {
      const t = rng.pick(placed);
      const wrong = [
        `${COLS[t.row - 1] ?? 'A'}${t.col + 1}`,
        `${COLS[(t.col + 1) % 5]}${t.row}`,
        `${COLS[t.col]}${(t.row % 5) + 1}`,
        `${COLS[(t.col + 4) % 5]}${t.row}`,
        `${COLS[t.col]}${((t.row + 3) % 5) + 1}`,
      ];
      return {
        prompt: `Which square is the ${t.name} ${t.e} in?`,
        table,
        correct: textOpt(ref(t)),
        distractors: wrong.map(textOpt),
        clue: 'Grid references give the letter (along the bottom) first, then the number (up the side).',
        workedSolution: [`The ${t.name} is in column ${COLS[t.col]} and row ${t.row}.`, `Letter first, then number: ${ref(t)}.`],
        questionType: 'Grid References',
      };
    }
    // Direction between two landmarks that lie on an exact compass line.
    const pairs: Array<[typeof placed[number], typeof placed[number], string]> = [];
    for (const a of placed)
      for (const b of placed) {
        if (a === b) continue;
        const dx = b.col - a.col;
        const dy = b.row - a.row;
        if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) continue;
        pairs.push([a, b, DIRS[`${Math.sign(dx)},${Math.sign(dy)}`]]);
      }
    if (!pairs.length) throw new GenerationError('no aligned pair');
    const [from, to, dir] = rng.pick(pairs);
    return {
      prompt: `You are at the ${from.name} ${from.e}. In which direction is the ${to.name} ${to.e}?`,
      table,
      correct: textOpt(dir),
      distractors: rng.shuffle(ALL_DIRS.filter((x) => x !== dir)).map(textOpt),
      clue: 'North is up, south is down, east is right and west is left. Diagonals combine two: north-east is up and right.',
      workedSolution: [
        `The ${from.name} is in ${ref(from)} and the ${to.name} is in ${ref(to)}.`,
        `${to.row > from.row ? 'It is further up (north)' : to.row < from.row ? 'It is further down (south)' : 'It is in the same row'}${to.col > from.col ? ' and to the right (east)' : to.col < from.col ? ' and to the left (west)' : ''}.`,
        `So the ${to.name} is ${dir} of the ${from.name}.`,
      ],
      questionType: 'Compass Directions',
      targetSeconds: 45,
    };
  },
};

// ------------------------------------------------------------------ data tables (sources & science)
const TOWNS = ['Millbrook', 'Oakfield', 'Stonebridge', 'Larkhill', 'Ashton Vale'];
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const dataTable: GeneratorDef = {
  key: 'explorer.table',
  subject: 'explorer',
  subTopic: 'explorer.sources',
  questionType: 'Reading Tables',
  minStage: 1,
  targetSeconds: 45,
  optionKey: textKey,
  make(rng, d) {
    const topic = rng.pick(['temp', 'rain', 'plant']);
    if (topic === 'plant') {
      // Science: a bean plant grows by a steady amount each week; predict the next measurement.
      const start = rng.int(2, 6);
      const step = d === 1 ? rng.pick([2, 3, 5]) : rng.pick([3, 4, 6, 7]);
      const weeks = 5;
      const heights = Array.from({ length: weeks }, (_, i) => start + i * step);
      const ask = rng.pick(['predict', 'diff']);
      const table = { caption: 'Height of a bean plant measured every week', headers: ['Week', ...heights.map((_, i) => String(i + 1))], rows: [['Height (cm)', ...heights.map(String)]] };
      if (ask === 'predict') {
        const ans = start + weeks * step;
        return {
          prompt: 'Ravi measured his bean plant every week. If it keeps growing in the same way, how tall will it be in week 6?',
          table,
          correct: textOpt(`${ans} cm`),
          distractors: [ans - 1, ans + 1, ans + step, ans - step, heights[weeks - 1] + 1].map((x) => textOpt(`${x} cm`)),
          clue: 'How much does it grow each week? Look at the gaps between the numbers.',
          workedSolution: [`Each week the plant grows ${step} cm (${heights[0]} → ${heights[1]} → ${heights[2]}…).`, `Week 5 is ${heights[weeks - 1]} cm, so week 6 is ${heights[weeks - 1]} + ${step} = ${ans} cm.`],
          questionType: 'Science Data',
        };
      }
      const a = rng.int(0, 2);
      const b = rng.int(a + 2, 4);
      const ans = heights[b] - heights[a];
      return {
        prompt: `How much did the bean plant grow between week ${a + 1} and week ${b + 1}?`,
        table,
        correct: textOpt(`${ans} cm`),
        distractors: [ans + step, ans - step, heights[b], ans + 1, heights[a] + heights[b]].filter((x) => x > 0).map((x) => textOpt(`${x} cm`)),
        clue: 'Find both heights, then subtract the smaller from the bigger.',
        workedSolution: [`Week ${a + 1}: ${heights[a]} cm. Week ${b + 1}: ${heights[b]} cm.`, `${heights[b]} − ${heights[a]} = ${ans} cm.`],
        questionType: 'Science Data',
      };
    }
    const town = rng.pick(TOWNS);
    const isTemp = topic === 'temp';
    const values = isTemp ? DAYS.map(() => rng.int(d === 1 ? 8 : 4, d === 1 ? 22 : 25)) : DAYS.map(() => rng.int(0, d === 1 ? 12 : 25));
    if (new Set(values).size !== values.length) throw new GenerationError('ties');
    const unit = isTemp ? '°C' : 'mm';
    const table = { caption: isTemp ? `Midday temperature in ${town}` : `Rainfall in ${town}`, headers: ['Day', ...DAYS.map((x) => x.slice(0, 3))], rows: [[isTemp ? 'Temperature (°C)' : 'Rainfall (mm)', ...values.map(String)]] };
    const ask = d === 1 ? rng.pick(['max', 'min', 'diff']) : rng.pick(['diff', 'over', 'total', 'max']);
    const maxI = values.indexOf(Math.max(...values));
    const minI = values.indexOf(Math.min(...values));
    if (ask === 'max' || ask === 'min') {
      const i = ask === 'max' ? maxI : minI;
      const word = isTemp ? (ask === 'max' ? 'warmest' : 'coldest') : ask === 'max' ? 'wettest' : 'driest';
      return {
        prompt: `Look at the table. Which day was the ${word}?`,
        table,
        correct: textOpt(DAYS[i]),
        distractors: DAYS.filter((_, j) => j !== i).map(textOpt),
        clue: `Look for the ${ask === 'max' ? 'biggest' : 'smallest'} number in the table.`,
        workedSolution: [`The numbers are ${values.join(', ')}.`, `The ${ask === 'max' ? 'biggest' : 'smallest'} is ${values[i]} ${unit}, on ${DAYS[i]}.`],
      };
    }
    if (ask === 'diff') {
      const ans = values[maxI] - values[minI];
      return {
        prompt: `What is the difference between the ${isTemp ? 'warmest and coldest' : 'wettest and driest'} days?`,
        table,
        correct: textOpt(`${ans} ${unit}`),
        distractors: [ans + 1, ans - 1, values[maxI], values[maxI] + values[minI], ans + 2].filter((x) => x >= 0).map((x) => textOpt(`${x} ${unit}`)),
        clue: 'Find the biggest and the smallest numbers, then subtract.',
        workedSolution: [`Biggest: ${values[maxI]} ${unit} (${DAYS[maxI]}). Smallest: ${values[minI]} ${unit} (${DAYS[minI]}).`, `${values[maxI]} − ${values[minI]} = ${ans} ${unit}.`],
      };
    }
    if (ask === 'over') {
      const sorted = [...values].sort((a, b) => a - b);
      const limit = sorted[rng.int(1, 3)];
      const ans = values.filter((v) => v > limit).length;
      return {
        prompt: `On how many days was the ${isTemp ? 'temperature' : 'rainfall'} MORE than ${limit} ${unit}?`,
        table,
        correct: textOpt(ans),
        distractors: [0, 1, 2, 3, 4, 5].filter((x) => x !== ans).map(textOpt),
        clue: `"More than ${limit}" does not include ${limit} itself.`,
        workedSolution: [`Days with more than ${limit} ${unit}: ${DAYS.filter((_, j) => values[j] > limit).join(', ')}.`, `That is ${ans} day${ans === 1 ? '' : 's'}.`],
      };
    }
    const ans = values.reduce((a, b) => a + b, 0);
    return {
      prompt: `What was the total ${isTemp ? 'of the five temperatures' : 'rainfall for the week'}?`,
      table,
      correct: textOpt(`${ans} ${unit}`),
      distractors: [ans + 10, ans - 10, ans + 1, ans - 1, ans + 5].map((x) => textOpt(`${x} ${unit}`)),
      clue: 'Add the numbers in pairs to make it easier.',
      workedSolution: [`${values.join(' + ')} = ${ans} ${unit}.`],
    };
  },
};

// ------------------------------------------------------------------ timelines
const EVENTS: Array<{ year: number; text: string }> = [
  { year: 43, text: 'The Romans invade Britain' },
  { year: 793, text: 'Vikings raid the monastery at Lindisfarne' },
  { year: 1066, text: 'The Battle of Hastings' },
  { year: 1086, text: 'The Domesday Book is completed' },
  { year: 1215, text: 'King John agrees to Magna Carta' },
  { year: 1605, text: 'The Gunpowder Plot' },
  { year: 1666, text: 'The Great Fire of London' },
  { year: 1829, text: 'Stephenson’s Rocket wins the Rainhill Trials' },
  { year: 1830, text: 'The Liverpool and Manchester Railway opens' },
  { year: 1837, text: 'Victoria becomes queen' },
  { year: 1903, text: 'The first powered aeroplane flight' },
  { year: 1914, text: 'The First World War begins' },
  { year: 1922, text: 'Tutankhamun’s tomb is discovered' },
  { year: 1945, text: 'The Second World War ends' },
  { year: 1969, text: 'People walk on the Moon for the first time' },
];
const yearLabel = (y: number) => (y < 1000 ? `AD ${y}` : String(y));

const timeline: GeneratorDef = {
  key: 'explorer.timeline',
  subject: 'explorer',
  subTopic: 'explorer.history',
  questionType: 'Timelines',
  minStage: 1,
  targetSeconds: 40,
  optionKey: textKey,
  make(rng, d) {
    const pick = rng.shuffle(EVENTS).slice(0, 5);
    const ask = d === 1 ? rng.pick(['first', 'last']) : rng.pick(['between', 'between', 'first', 'order']);
    if (ask === 'first' || ask === 'last') {
      // Show the events with their dates in a table, shuffled.
      const table = { caption: 'Events and their dates', headers: ['Event', 'Year'], rows: pick.map((e) => [e.text, yearLabel(e.year)]) };
      const target = [...pick].sort((a, b) => (ask === 'first' ? a.year - b.year : b.year - a.year))[0];
      return {
        prompt: `Which of these events happened ${ask === 'first' ? 'FIRST (longest ago)' : 'MOST RECENTLY'}?`,
        table,
        correct: textOpt(target.text),
        distractors: pick.filter((e) => e !== target).map((e) => textOpt(e.text)),
        clue: ask === 'first' ? 'The smallest year number is the longest ago.' : 'The biggest year number is the most recent.',
        workedSolution: [`In order: ${[...pick].sort((a, b) => a.year - b.year).map((e) => `${yearLabel(e.year)}`).join(', ')}.`, `${ask === 'first' ? 'The earliest' : 'The latest'} is ${yearLabel(target.year)}: ${target.text}.`],
      };
    }
    if (ask === 'order') {
      const four = pick.slice(0, 4);
      const sorted = [...four].sort((a, b) => a.year - b.year);
      const names = (xs: typeof four) => xs.map((e) => e.text).join(' → ');
      const wrongs = [
        [sorted[1], sorted[0], sorted[2], sorted[3]],
        [sorted[0], sorted[2], sorted[1], sorted[3]],
        [sorted[0], sorted[1], sorted[3], sorted[2]],
        [...sorted].reverse(),
        [sorted[3], sorted[0], sorted[1], sorted[2]],
      ];
      return {
        prompt: 'Which shows these events in the correct order, from longest ago to most recent?',
        table: { caption: 'Events and their dates', headers: ['Event', 'Year'], rows: four.map((e) => [e.text, yearLabel(e.year)]) },
        correct: textOpt(names(sorted)),
        distractors: wrongs.map((w) => textOpt(names(w))),
        clue: 'Put the years in order from smallest to biggest first.',
        workedSolution: [`Years from smallest to biggest: ${sorted.map((e) => yearLabel(e.year)).join(', ')}.`, `So the order is: ${names(sorted)}.`],
        targetSeconds: 60,
      };
    }
    const [a, b] = [...pick.slice(0, 2)].sort((x, y) => x.year - y.year);
    const ans = b.year - a.year;
    if (ans < 5) throw new GenerationError('too close');
    return {
      prompt: `${a.text} happened in ${yearLabel(a.year)}. ${b.text} happened in ${yearLabel(b.year)}. How many years apart are they?`,
      correct: textOpt(ans),
      distractors: [ans + 1, ans - 1, ans + 10, ans - 10, ans + 100].filter((x) => x > 0).map(textOpt),
      clue: 'Subtract the earlier year from the later year. Counting on in jumps can help.',
      workedSolution: [`${b.year} − ${a.year} = ${ans}.`, `They are ${ans} years apart.`],
      questionType: 'Timelines',
    };
  },
};

// ------------------------------------------------------------------ food chains
const CHAINS: string[][] = [
  ['grass', 'rabbit', 'fox'],
  ['leaves', 'caterpillar', 'blue tit', 'sparrowhawk'],
  ['grass', 'grasshopper', 'frog', 'heron'],
  ['algae', 'tadpole', 'stickleback', 'kingfisher'],
  ['seaweed', 'periwinkle', 'crab', 'gull'],
  ['oak leaves', 'aphid', 'ladybird', 'swallow'],
  ['nectar', 'bee', 'spider', 'robin'],
];
const EXTRA = ['sunflower', 'owl', 'worm', 'snail', 'hedgehog', 'badger', 'mouse', 'beetle'];

const foodChain: GeneratorDef = {
  key: 'explorer.foodchain',
  subject: 'explorer',
  subTopic: 'explorer.science',
  questionType: 'Food Chains',
  minStage: 1,
  targetSeconds: 35,
  optionKey: textKey,
  make(rng, d) {
    const chain = rng.pick(d === 1 ? CHAINS.slice(0, 3) : CHAINS);
    const fill = (exclude: string) => rng.shuffle([...chain.filter((x) => x !== exclude), ...EXTRA]).map(textOpt);
    const shown = chain.join(' → ');
    const ask = rng.pick(['producer', 'top', 'eats', 'eatenBy']);
    if (ask === 'producer') {
      return {
        prompt: `Look at this food chain: ${shown}. Which living thing is the PRODUCER?`,
        correct: textOpt(chain[0]),
        distractors: fill(chain[0]),
        clue: 'A producer makes its own food using sunlight. It is always at the start of a food chain.',
        workedSolution: ['Food chains always start with a plant (or algae), which makes food from sunlight.', `So the producer is the ${chain[0]}.`],
      };
    }
    if (ask === 'top') {
      const top = chain[chain.length - 1];
      return {
        prompt: `Look at this food chain: ${shown}. According to this food chain, which animal is the top predator?`,
        correct: textOpt(top),
        distractors: fill(top),
        clue: 'The arrows point to the animal that does the eating. Which animal is not eaten by anything in this chain?',
        workedSolution: ['An arrow means "is eaten by".', `The ${top} is at the end of the chain, so nothing in this chain eats it: it is the top predator.`],
      };
    }
    const i = rng.int(1, chain.length - 1);
    if (ask === 'eats') {
      return {
        prompt: `Look at this food chain: ${shown}. According to this food chain, what does the ${chain[i]} eat?`,
        correct: textOpt(chain[i - 1]),
        distractors: fill(chain[i - 1]).filter((o) => o.kind === 'text' && o.text !== chain[i]),
        clue: 'The arrow points FROM the food TO the animal that eats it.',
        workedSolution: [`The arrow goes ${chain[i - 1]} → ${chain[i]}.`, `So the ${chain[i]} eats the ${chain[i - 1]}.`],
      };
    }
    const j = rng.int(0, chain.length - 2);
    return {
      prompt: `Look at this food chain: ${shown}. According to this food chain, which animal eats the ${chain[j]}?`,
      correct: textOpt(chain[j + 1]),
      distractors: fill(chain[j + 1]).filter((o) => o.kind === 'text' && o.text !== chain[j]),
      clue: 'Follow the arrow from the living thing to the animal that eats it.',
      workedSolution: [`The arrow goes ${chain[j]} → ${chain[j + 1]}.`, `So the ${chain[j + 1]} eats the ${chain[j]}.`],
    };
  },
};

export const EXPLORER_GENERATORS: GeneratorDef[] = [mapGrid, dataTable, timeline, foodChain];
