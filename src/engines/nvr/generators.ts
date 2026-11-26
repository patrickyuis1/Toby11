import type { AnswerOption, CubeSymbol, Difficulty, Figure, FillStyle, NetCell, ShapeKind, ShapeSpec } from '../../types';
import type { Rng } from '../../lib/util';
import { GenerationError, type GeneratedCore, type GeneratorDef } from '../generatorTypes';
import { CUBE_NETS, allValidViews, isValidView, oppositePairs } from './cube';
import { SIDES, figureKey, gridPositions, mapShapes, mirrorFigure, rotateFigure, shape, shapes, flipVertical } from './geometry';

const fig = (f: Figure): AnswerOption => ({ kind: 'figure', figure: f });
const nvrKey = (o: AnswerOption) => (o.kind === 'figure' ? figureKey(o.figure) : o.text);

/** Fills that look the same after turning or mirroring (hatching does not). */
const TURN_SAFE_FILLS: FillStyle[] = ['white', 'black', 'grey', 'dots', 'crosshatch'];
const FILL_NAME: Record<FillStyle, string> = {
  white: 'white',
  black: 'black',
  grey: 'grey',
  hatch: 'striped',
  'hatch-back': 'striped the other way',
  crosshatch: 'checked',
  dots: 'dotted',
};
const SHAPE_NAME: Record<ShapeKind, string> = {
  circle: 'circle',
  square: 'square',
  triangle: 'triangle',
  pentagon: 'pentagon',
  hexagon: 'hexagon',
  star: 'star',
  arrow: 'arrow',
  cross: 'cross',
  diamond: 'diamond',
  semicircle: 'semicircle',
  heart: 'heart',
  lshape: 'L-shape',
};
const BASIC_SHAPES: ShapeKind[] = ['circle', 'square', 'triangle', 'pentagon', 'hexagon', 'star', 'diamond', 'cross', 'heart'];

const turnWord = (deg: number) => {
  const a = Math.abs(deg);
  const dir = deg > 0 ? 'clockwise' : 'anticlockwise';
  if (a === 90) return `a quarter turn (90°) ${dir}`;
  if (a === 45) return `an eighth of a turn (45°) ${dir}`;
  if (a === 180) return 'a half turn (180°)';
  return `${a}° ${dir}`;
};

/** An asymmetric picture that clearly shows turning and flipping. */
function chiralFigure(rng: Rng): Figure {
  const main = rng.pick<ShapeKind>(['lshape', 'arrow']);
  const parts: ShapeSpec[] = [shape(main, { x: 46, y: 52, size: 26, fill: rng.pick(['white', 'grey'] as FillStyle[]), rotation: main === 'arrow' ? 0 : 0 })];
  parts.push(shape(rng.pick<ShapeKind>(['circle', 'square', 'triangle']), { x: 74, y: 28, size: 8, fill: 'black' }));
  if (main === 'arrow' || rng.chance(0.5)) parts.push(shape('circle', { x: 26, y: 76, size: 5, fill: rng.pick(['white', 'black'] as FillStyle[]) }));
  return shapes(...parts);
}

// ------------------------------------------------------------------ Sequences
const seqRotate: GeneratorDef = {
  key: 'nvr.seq-rotate',
  subject: 'nvr',
  subTopic: 'nvr.sequences',
  questionType: 'Sequences',
  minStage: 1,
  targetSeconds: 35,
  optionKey: nvrKey,
  make(rng, d) {
    const step = (d === 1 ? 90 : 45) * rng.pick([1, -1]);
    const base: Figure =
      d === 1
        ? shapes(shape('arrow', { size: 32, fill: rng.pick(TURN_SAFE_FILLS) }))
        : shapes(shape('arrow', { size: 30, fill: 'white' }), shape('circle', { x: 50, y: 50, size: 6, fill: 'black' }), shape('square', { x: 72, y: 26, size: 6, fill: 'black' }));
    const start = rng.int(0, 7) * 45;
    const altFills: [FillStyle, FillStyle] = ['black', 'white'];
    const frame = (i: number, fillOverride?: FillStyle) => {
      let f = rotateFigure(base, start + i * step);
      if (d === 3) {
        const fl = fillOverride ?? altFills[i % 2];
        f = mapShapes(f, (s, j) => (j === 0 ? { ...s, fill: fl } : s));
      }
      return f;
    };
    const cells = [0, 1, 2, 3].map((i) => frame(i));
    const correct = frame(4);
    const distractors = [
      frame(5),
      frame(3),
      rotateFigure(base, start + 4 * -step),
      mirrorFigure(correct),
      d === 3 ? frame(4, altFills[1]) : frame(6),
      rotateFigure(correct, 180),
      frame(2),
      rotateFigure(correct, 45),
      rotateFigure(correct, -45),
    ].map(fig);
    const worked = [
      `Look at how the picture moves from one box to the next. Each time it turns ${turnWord(step)}.`,
      `Box 4 has been turned 3 times, so the next box is turned one more time: ${turnWord(step)} from box 4.`,
    ];
    if (d === 3) worked.push('The big arrow also swaps colour each step: black, white, black, white, so box 5 is black.');
    worked.push('Only one answer is turned the right amount (and coloured correctly).');
    return {
      prompt: 'Which figure comes next in the sequence?',
      visual: { layout: 'sequence', cells: [...cells, null] },
      correct: fig(correct),
      distractors,
      clue: d === 3 ? 'Two things change each step: watch the direction AND the colour.' : 'Follow the tip of the arrow. How far does it turn each time?',
      workedSolution: worked,
    };
  },
};

const seqCount: GeneratorDef = {
  key: 'nvr.seq-count',
  subject: 'nvr',
  subTopic: 'nvr.sequences',
  questionType: 'Sequences',
  minStage: 1,
  targetSeconds: 30,
  optionKey: nvrKey,
  make(rng, d) {
    const step = d === 1 ? 1 : rng.pick([1, 2]);
    const c0 = rng.int(1, Math.max(1, 9 - 4 * step));
    const kinds = rng.shuffle(BASIC_SHAPES).slice(0, 2) as [ShapeKind, ShapeKind];
    const fills: [FillStyle, FillStyle] = rng.pick([
      ['black', 'white'],
      ['grey', 'white'],
      ['black', 'grey'],
    ] as Array<[FillStyle, FillStyle]>);
    const make = (count: number, i: number, kindOverride?: ShapeKind, fillOverride?: FillStyle) => {
      const kind = kindOverride ?? (d === 3 ? kinds[i % 2] : kinds[0]);
      const fill = fillOverride ?? (d >= 2 ? fills[i % 2] : fills[0]);
      const pos = gridPositions(count);
      const size = count > 4 ? 8 : 11;
      return shapes(...pos.map(([x, y]) => shape(kind, { x, y, size, fill })));
    };
    const cells = [0, 1, 2, 3].map((i) => make(c0 + i * step, i));
    const n = c0 + 4 * step;
    const correct = make(n, 4);
    const other = BASIC_SHAPES.find((k) => !kinds.includes(k)) ?? 'circle';
    const distractors = [
      make(n - 1, 4),
      make(n + 1, 4),
      make(n, 5),
      make(n - step, 3),
      make(n + 1, 5),
      make(n - 1, 5),
      make(n, 4, d === 3 ? kinds[1] : other),
      make(n, 4, undefined, fills[1]),
      make(n + 2, 4),
      make(Math.max(1, n - 2), 4),
    ].map(fig);
    const worked = [`Count the shapes in each box: ${cells.map((_, i) => c0 + i * step).join(', ')}.`, `The number goes up by ${step} each time, so the next box has ${n}.`];
    if (d >= 2) worked.push(`The colour also takes turns: ${FILL_NAME[fills[0]]}, ${FILL_NAME[fills[1]]}, … so the 5th box is ${FILL_NAME[fills[0]]}.`);
    if (d === 3) worked.push(`The shape takes turns too: ${SHAPE_NAME[kinds[0]]}, ${SHAPE_NAME[kinds[1]]}, … so the 5th box uses ${SHAPE_NAME[kinds[0]]}s.`);
    return {
      prompt: 'Which figure comes next in the sequence?',
      visual: { layout: 'sequence', cells: [...cells, null] },
      correct: fig(correct),
      distractors,
      clue: 'Count the shapes in each box. What is happening to the number?',
      workedSolution: worked,
    };
  },
};

// ------------------------------------------------------------------ Odd one out
const oddOneOut: GeneratorDef = {
  key: 'nvr.odd',
  subject: 'nvr',
  subTopic: 'nvr.odd-one-out',
  questionType: 'Odd One Out',
  minStage: 1,
  targetSeconds: 35,
  optionKey: nvrKey,
  make(rng, d) {
    const kinds = rng.shuffle(BASIC_SHAPES).slice(0, 5);
    if (d === 1) {
      // Same inner dot position rule: all have the small dot inside, except one where it is outside.
      const fills = rng.shuffle<FillStyle>(['white', 'grey', 'hatch', 'dots', 'crosshatch']);
      const figs = kinds.map((k, i) => shapes(shape(k, { size: 26, fill: fills[i] }), shape('circle', { x: 50, y: 50, size: 5, fill: 'black' })));
      const oddIdx = rng.int(0, 4);
      const odd = shapes(shape(kinds[oddIdx], { size: 26, fill: fills[oddIdx] }), shape('circle', { x: 84, y: 16, size: 5, fill: 'black' }));
      figs[oddIdx] = odd;
      return {
        prompt: 'Which figure is the odd one out?',
        visual: undefined,
        correct: fig(odd),
        distractors: figs.filter((_, i) => i !== oddIdx).map(fig),
        clue: 'The big shapes and colours are all different, so look at the small black dot.',
        workedSolution: [
          'Every figure has a different big shape and a different pattern, so those cannot be the rule.',
          'In four figures the small black dot sits in the middle of the big shape.',
          'In the odd one out the dot is outside the shape, in the corner.',
        ],
      };
    }
    if (d === 2) {
      // Inner small shape matches the outer shape, except in one.
      const innerFill: FillStyle = rng.pick(['black', 'grey']);
      const outerFill: FillStyle = 'white';
      const figs = kinds.map((k) => shapes(shape(k, { size: 32, fill: outerFill }), shape(k, { size: 11, fill: innerFill })));
      const oddIdx = rng.int(0, 4);
      const wrongInner = kinds[(oddIdx + 1 + rng.int(0, 3)) % 5];
      const odd = shapes(shape(kinds[oddIdx], { size: 32, fill: outerFill }), shape(wrongInner, { size: 11, fill: innerFill }));
      return {
        prompt: 'Which figure is the odd one out?',
        correct: fig(odd),
        distractors: figs.filter((_, i) => i !== oddIdx).map(fig),
        clue: 'Compare the small shape with the big shape around it.',
        workedSolution: [
          'Each figure has a big shape with a small shape inside.',
          'In four figures the small shape is the SAME shape as the big one (a little square inside a square, and so on).',
          `In the odd one out a small ${SHAPE_NAME[wrongInner]} is inside a ${SHAPE_NAME[kinds[oddIdx]]}.`,
        ],
      };
    }
    // d === 3: number of dots equals number of sides
    const polys: ShapeKind[] = rng.shuffle<ShapeKind>(['triangle', 'square', 'pentagon', 'hexagon']);
    polys.push(rng.pick(polys));
    const shuffled = rng.shuffle(polys);
    const oddIdx = rng.int(0, 4);
    const dotFigure = (k: ShapeKind, dots: number) => {
      const pos = gridPositions(dots).map(([x, y]) => [50 + (x - 50) * 0.42, 52 + (y - 50) * 0.42] as [number, number]);
      return shapes(shape(k, { size: 36, fill: 'white' }), ...pos.map(([x, y]) => shape('circle', { x, y, size: 3.5, fill: 'black' })));
    };
    const figs = shuffled.map((k) => dotFigure(k, SIDES[k]!));
    const oddKind = shuffled[oddIdx];
    const sides = SIDES[oddKind]!;
    const oddDots = sides === 3 ? 4 : rng.pick([sides - 1, sides + 1]);
    const odd = dotFigure(oddKind, oddDots);
    return {
      prompt: 'Which figure is the odd one out?',
      correct: fig(odd),
      distractors: figs.filter((_, i) => i !== oddIdx).map(fig),
      clue: 'Count the sides of each shape, then count the dots.',
      workedSolution: [
        'Count the sides of each shape and the dots inside it.',
        'In four figures the number of dots is the same as the number of sides (3 dots in a triangle, 4 in a square…).',
        `The odd one out is a ${SHAPE_NAME[oddKind]} with ${sides} sides but ${oddDots} dots.`,
      ],
    };
  },
};

// ------------------------------------------------------------------ Analogies & 2x2 matrices
type Transform = { name: string; apply: (f: Figure) => Figure; explain: string };

function analogyBase(rng: Rng): { make: (outer: ShapeKind, inner: ShapeKind, of: FillStyle, inf: FillStyle) => Figure; outer: ShapeKind; inner: ShapeKind; of: FillStyle; inf: FillStyle } {
  const ks = rng.shuffle<ShapeKind>(['square', 'circle', 'triangle', 'pentagon', 'hexagon', 'diamond', 'star']);
  return {
    make: (outer, inner, of, inf) => shapes(shape(outer, { size: 32, fill: of }), shape(inner, { x: 66, y: 34, size: 9, fill: inf })),
    outer: ks[0],
    inner: ks[1],
    of: 'white',
    inf: 'black',
  };
}

const TRANSFORMS: Transform[] = [
  { name: 'turn', apply: (f) => rotateFigure(f, 90), explain: 'the whole picture turns a quarter turn clockwise' },
  {
    name: 'swapFill',
    apply: (f) => mapShapes(f, (s) => ({ ...s, fill: s.fill === 'black' ? 'white' : s.fill === 'white' ? 'black' : s.fill })),
    explain: 'black parts become white and white parts become black',
  },
  {
    name: 'swapShapes',
    apply: (f) => {
      if (f.type !== 'shapes' || f.shapes.length < 2) return f;
      const [a, b] = f.shapes;
      return { ...f, shapes: [{ ...a, kind: b.kind }, { ...b, kind: a.kind }, ...f.shapes.slice(2)] };
    },
    explain: 'the big shape and the small shape swap places (the small shape becomes big and the big shape becomes small)',
  },
  { name: 'mirror', apply: (f) => mirrorFigure(f), explain: 'the picture is flipped as if in a mirror standing on its side' },
];

function pickTransforms(rng: Rng, d: Difficulty): Transform[] {
  const pool = d === 1 ? TRANSFORMS.filter((t) => t.name !== 'mirror') : TRANSFORMS;
  const first = rng.pick(pool);
  if (d < 3) return [first];
  const second = rng.pick(pool.filter((t) => t.name !== first.name && !(first.name === 'turn' && t.name === 'mirror') && !(first.name === 'mirror' && t.name === 'turn')));
  return [first, second];
}

const applyAll = (ts: Transform[], f: Figure) => ts.reduce((acc, t) => t.apply(acc), f);

function analogyCore(rng: Rng, d: Difficulty) {
  const b = analogyBase(rng);
  const ts = pickTransforms(rng, d);
  const A = b.make(b.outer, b.inner, b.of, b.inf);
  const kinds = rng.shuffle<ShapeKind>(['square', 'circle', 'triangle', 'pentagon', 'hexagon', 'diamond', 'star'].filter((k) => k !== b.outer && k !== b.inner) as ShapeKind[]);
  const cOuterFill: FillStyle = rng.pick(['white', 'black']);
  const Cfixed = b.make(kinds[0], kinds[1], cOuterFill, cOuterFill === 'white' ? 'black' : 'white');
  const B = applyAll(ts, A);
  const D = applyAll(ts, Cfixed);
  const others = TRANSFORMS.filter((t) => !ts.some((x) => x.name === t.name));
  const distractors: Figure[] = [
    Cfixed,
    ...others.map((t) => applyAll([...ts.slice(1), t], Cfixed)),
    ...others.map((t) => t.apply(Cfixed)),
    ...ts.map((t) => t.apply(Cfixed)),
    rotateFigure(D, 90),
    rotateFigure(D, 180),
    mirrorFigure(D),
  ];
  return { A, B, C: Cfixed, D, ts, distractors };
}

const analogy: GeneratorDef = {
  key: 'nvr.analogy',
  subject: 'nvr',
  subTopic: 'nvr.analogies',
  questionType: 'Analogies',
  minStage: 1,
  targetSeconds: 40,
  optionKey: nvrKey,
  make(rng, d) {
    const { A, B, C, D, ts, distractors } = analogyCore(rng, d);
    if (figureKey(A) === figureKey(B)) throw new GenerationError('no visible change');
    return {
      prompt: 'The first picture changes into the second. Which answer changes in the same way from the third picture?',
      visual: { layout: 'analogy', a: A, b: B, c: C },
      correct: fig(D),
      distractors: distractors.map(fig),
      clue: ts.length > 1 ? 'Two things change. Find both before you look at the answers.' : 'Say out loud what changes from the first picture to the second.',
      workedSolution: [
        `From the first picture to the second, ${ts.map((t) => t.explain).join(', and ')}.`,
        'Do exactly the same to the third picture.',
        'The correct answer is the only one where every change has been made, and nothing else.',
      ],
    };
  },
};

const matrix2: GeneratorDef = {
  key: 'nvr.matrix2',
  subject: 'nvr',
  subTopic: 'nvr.matrices',
  questionType: 'Matrices 2×2',
  minStage: 1,
  targetSeconds: 40,
  optionKey: nvrKey,
  make(rng, d) {
    const { A, B, C, D, ts, distractors } = analogyCore(rng, d);
    if (figureKey(A) === figureKey(B)) throw new GenerationError('no visible change');
    return {
      prompt: 'Which figure completes the grid?',
      visual: { layout: 'matrix', rows: 2, cols: 2, cells: [A, B, C, null] },
      correct: fig(D),
      distractors: distractors.map(fig),
      clue: 'Look along the top row. What happens from left to right?',
      workedSolution: [
        `Along the top row, ${ts.map((t) => t.explain).join(', and ')}.`,
        'The bottom row follows the same rule, so do the same to the bottom-left picture.',
      ],
    };
  },
};

const matrix3: GeneratorDef = {
  key: 'nvr.matrix3',
  subject: 'nvr',
  subTopic: 'nvr.matrices',
  questionType: 'Matrices 3×3',
  minStage: 2,
  targetSeconds: 50,
  optionKey: nvrKey,
  make(rng, d) {
    const kinds = rng.shuffle(BASIC_SHAPES).slice(0, 3);
    const fills = rng.shuffle<FillStyle>(['white', 'black', 'grey', 'dots']).slice(0, 3);
    // Latin square of shapes; fill fixed per column; count fixed per row (hard only).
    const shift = rng.pick([1, 2]);
    const cellFig = (r: number, c: number, kOverride?: ShapeKind, fOverride?: FillStyle, nOverride?: number) => {
      const k = kOverride ?? kinds[(c + r * shift) % 3];
      const f = fOverride ?? fills[c];
      const count = nOverride ?? (d === 3 ? r + 1 : 1);
      const pos = gridPositions(count);
      return shapes(...pos.map(([x, y]) => shape(k, { x, y, size: count === 1 ? 26 : 13, fill: f })));
    };
    const missing = d === 1 ? 8 : rng.int(0, 8);
    const mr = Math.floor(missing / 3);
    const mc = missing % 3;
    const cells: Array<Figure | null> = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) cells.push(r === mr && c === mc ? null : cellFig(r, c));
    const correct = cellFig(mr, mc);
    const ck = kinds[(mc + mr * shift) % 3];
    const distractors: Figure[] = [];
    for (const k of kinds) for (const f of fills) distractors.push(cellFig(mr, mc, k, f));
    if (d === 3) distractors.unshift(cellFig(mr, mc, undefined, undefined, mr === 2 ? 2 : mr + 2), cellFig(mr, mc, undefined, undefined, mr === 0 ? 2 : mr));
    const ordered = rng.shuffle(distractors);
    const worked = [
      'Each row and each column contains each shape exactly once.',
      `Row ${mr + 1} is missing a ${SHAPE_NAME[ck]}, which also isn't in column ${mc + 1} yet.`,
      `Every picture in column ${mc + 1} is ${FILL_NAME[fills[mc]]}, so the missing shape is ${FILL_NAME[fills[mc]]}.`,
    ];
    if (d === 3) worked.push(`Row ${mr + 1} has ${mr + 1} shape${mr ? 's' : ''} in every box.`);
    return {
      prompt: 'Which figure completes the grid?',
      visual: { layout: 'matrix', rows: 3, cols: 3, cells },
      correct: fig(correct),
      distractors: (d === 3 ? [...distractors.slice(0, 2), ...ordered] : ordered).map(fig),
      clue: 'Check the row AND the column of the empty box.',
      workedSolution: worked,
    };
  },
};

// ------------------------------------------------------------------ Rotations & reflections
const reflection: GeneratorDef = {
  key: 'nvr.reflect',
  subject: 'nvr',
  subTopic: 'nvr.rotations-reflections',
  questionType: 'Reflections',
  minStage: 1,
  targetSeconds: 30,
  optionKey: nvrKey,
  make(rng) {
    const f = chiralFigure(rng);
    const correct = mirrorFigure(f);
    return {
      prompt: 'Which answer shows the figure reflected in the dashed mirror line?',
      visual: { layout: 'reflection', figure: f },
      correct: fig(correct),
      distractors: [f, rotateFigure(f, 180), flipVertical(f), rotateFigure(f, 90), rotateFigure(correct, 90), rotateFigure(f, -90)].map(fig),
      clue: 'In a mirror, things on the left appear on the right, but top stays at the top.',
      workedSolution: [
        'A mirror line standing up flips the picture left-to-right.',
        'Anything on the right of the figure moves to the left, and anything at the top stays at the top.',
        'The small black shape was top-right, so in the reflection it is top-left.',
      ],
    };
  },
};

const rotationOdd: GeneratorDef = {
  key: 'nvr.rotate-odd',
  subject: 'nvr',
  subTopic: 'nvr.rotations-reflections',
  questionType: 'Rotations',
  minStage: 1,
  targetSeconds: 40,
  optionKey: nvrKey,
  make(rng, d) {
    const f = chiralFigure(rng);
    const angles = d === 1 ? [90, 180, 270, 0] : rng.shuffle([45, 90, 135, 180, 225, 270, 315]).slice(0, 4);
    const rotations = angles.map((a) => rotateFigure(f, a));
    const odd = rotateFigure(mirrorFigure(f), rng.pick([90, 180, 270]));
    return {
      prompt: 'Four of these are the same figure, just turned. Which one has been flipped over instead?',
      visual: { layout: 'single', figure: f, caption: 'The figure' },
      correct: fig(odd),
      distractors: rotations.map(fig),
      clue: 'Turn the page in your head. Which one can you NOT make just by turning?',
      workedSolution: [
        'Turning a picture never changes which side things are on relative to each other.',
        'Follow the small black shape: in four answers it sits in the same place relative to the big shape once you turn it.',
        'In the odd one out it is on the other side, which only happens with a flip (a mirror image).',
      ],
    };
  },
};

// ------------------------------------------------------------------ Code breaking
const LETTER_SETS = [
  ['A', 'B', 'C'],
  ['L', 'M', 'N'],
  ['P', 'Q', 'R'],
  ['F', 'G', 'H'],
];
const LETTER_SETS_2 = [
  ['X', 'Y', 'Z'],
  ['S', 'T', 'U'],
  ['J', 'K', 'W'],
];

const codes: GeneratorDef = {
  key: 'nvr.codes',
  subject: 'nvr',
  subTopic: 'nvr.codes',
  questionType: 'Code Breaking',
  minStage: 2,
  targetSeconds: 50,
  optionKey: (o) => (o.kind === 'text' ? o.text : JSON.stringify(o)),
  make(rng, d) {
    const kinds = rng.shuffle<ShapeKind>(['circle', 'square', 'triangle', 'star', 'hexagon', 'diamond']).slice(0, 3);
    const nFills = d === 1 ? 2 : 3;
    const fills = rng.shuffle<FillStyle>(['white', 'black', 'grey', 'dots']).slice(0, nFills);
    const L1 = rng.pick(LETTER_SETS);
    const L2 = rng.pick(LETTER_SETS_2);
    const figOf = (k: number, f: number) => shapes(shape(kinds[k], { size: 30, fill: fills[f] }));
    const code = (k: number, f: number) => `${L1[k]}${L2[f]}`;
    // examples cover every shape and fill, with a repeated shape and a repeated fill so the code can be decoded.
    const pairs: Array<[number, number]> =
      nFills === 2
        ? [
            [0, 0],
            [1, 1],
            [2, 0],
            [0, 1],
          ]
        : [
            [0, 0],
            [1, 1],
            [2, 2],
            [0, 1],
          ];
    const target: [number, number] = nFills === 2 ? [1, 0] : [2, 1];
    const examples = rng.shuffle(pairs).map(([k, f]) => ({ figure: figOf(k, f), code: code(k, f) }));
    const correct = code(target[0], target[1]);
    const cands: string[] = [];
    for (let k = 0; k < 3; k++) for (let f = 0; f < nFills; f++) cands.push(code(k, f));
    cands.push(`${L2[target[1]]}${L1[target[0]]}`);
    return {
      prompt: 'Each figure has a code. The first letter stands for one feature and the second letter for another. Which code belongs to the last figure?',
      visual: { layout: 'codes', examples, target: figOf(target[0], target[1]) },
      correct: { kind: 'text', text: correct },
      distractors: rng.shuffle(cands).map((t) => ({ kind: 'text', text: t })),
      clue: 'Find two figures that share a letter. What else do they share?',
      workedSolution: [
        'Find figures that have the same first letter: they all have the same SHAPE, so the first letter is for the shape.',
        'Figures with the same second letter have the same PATTERN, so the second letter is for the pattern.',
        `The last figure is a ${SHAPE_NAME[kinds[target[0]]]} (${L1[target[0]]}) that is ${FILL_NAME[fills[target[1]]]} (${L2[target[1]]}), so its code is ${correct}.`,
      ],
    };
  },
};

// ------------------------------------------------------------------ Cubes & nets
const CUBE_SYMBOLS: CubeSymbol[] = ['dot', 'ring', 'plus', 'cross', 'square', 'fourdots'];
const SYMBOL_NAME: Record<CubeSymbol, string> = { dot: 'black dot', ring: 'circle', plus: 'plus', cross: 'cross', square: 'black square', fourdots: 'four dots' };

const cubeNet: GeneratorDef = {
  key: 'nvr.cube',
  subject: 'nvr',
  subTopic: 'nvr.cubes-nets',
  questionType: '2D-to-3D Nets',
  minStage: 2,
  targetSeconds: 50,
  optionKey: nvrKey,
  make(rng, d) {
    const netCells = rng.pick(CUBE_NETS);
    const syms = rng.shuffle(CUBE_SYMBOLS);
    const net: NetCell[] = netCells.map(([col, row], i) => ({ col, row, symbol: syms[i] }));
    const views = allValidViews(net);
    if (views.length !== 24) throw new GenerationError('net did not fold');
    const correct = rng.pick(views);
    const opp = oppositePairs(net);
    const distractors: Figure[] = [];
    // mirror image (left/right swapped) — impossible on the real cube
    for (const v of rng.shuffle(views)) {
      const mirrored = { top: v.top, left: v.right, right: v.left };
      if (!isValidView(net, mirrored)) distractors.push({ type: 'cube', ...mirrored });
      if (distractors.length >= (d === 1 ? 1 : 3)) break;
    }
    // views showing two opposite faces together — impossible
    for (const [a, b] of rng.shuffle(opp)) {
      const third = rng.pick(CUBE_SYMBOLS.filter((s) => s !== a && s !== b));
      const arr = rng.shuffle([a, b, third]);
      distractors.push({ type: 'cube', top: arr[0], left: arr[1], right: arr[2] });
    }
    const all = distractors.filter((f) => f.type === 'cube' && !isValidView(net, f));
    return {
      prompt: 'Which cube can be made by folding this net?',
      visual: { layout: 'single', figure: { type: 'net', cells: net }, caption: 'The net' },
      correct: fig({ type: 'cube', ...correct }),
      distractors: all.map(fig),
      clue: 'Find faces that are opposite each other on the net: they can never be seen together.',
      workedSolution: [
        'On a net, two squares with exactly one square between them in a straight line end up on opposite sides of the cube.',
        `Here these pairs are opposite: ${opp.map(([a, b]) => `${SYMBOL_NAME[a]} & ${SYMBOL_NAME[b]}`).join('; ')}. A cube can never show both of a pair at once.`,
        'For the cubes that are left, check the order of the three faces around the corner: a mirror-image order is impossible.',
        'Only the correct answer passes both checks.',
      ],
    };
  },
};

// ------------------------------------------------------------------ Hidden shapes
const HIDDEN_TARGETS: Array<Array<[number, number]>> = [
  [[0, 0], [12, 0], [12, 22], [30, 22], [30, 34], [0, 34]],
  [[0, 0], [14, 0], [14, 12], [28, 12], [28, 26], [0, 26]],
  [[0, 0], [30, 12], [0, 26], [10, 12]],
  [[0, 0], [26, 8], [9, 14], [9, 34], [0, 34]],
  [[0, 0], [10, 0], [18, 12], [30, 12], [30, 22], [14, 22], [6, 10], [0, 10]],
  [[6, 0], [24, 0], [30, 14], [16, 30], [0, 18]],
];

function placePoly(pts: Array<[number, number]>, ox: number, oy: number): Array<[number, number]> {
  return pts.map(([x, y]) => [x + ox, y + oy]);
}

function clutter(rng: Rng): Figure {
  const lines = [];
  const n = rng.int(3, 4);
  for (let i = 0; i < n; i++) {
    const horizontal = rng.chance(0.5);
    const p = rng.int(18, 82);
    const a = rng.int(6, 30);
    const b = rng.int(70, 94);
    lines.push(horizontal ? { x1: a, y1: p, x2: b, y2: p + rng.int(-14, 14) } : { x1: p, y1: a, x2: p + rng.int(-14, 14), y2: b });
  }
  return { type: 'shapes', shapes: [shape('circle', { x: rng.int(25, 75), y: rng.int(25, 75), size: rng.int(10, 16), fill: 'white' })], lines };
}

const hiddenShape: GeneratorDef = {
  key: 'nvr.hidden',
  subject: 'nvr',
  subTopic: 'nvr.hidden-shapes',
  questionType: 'Hidden Shapes',
  minStage: 2,
  targetSeconds: 45,
  optionKey: nvrKey,
  make(rng) {
    const target = rng.pick(HIDDEN_TARGETS);
    const w = Math.max(...target.map((p) => p[0]));
    const h = Math.max(...target.map((p) => p[1]));
    const centred = placePoly(target, 50 - w / 2, 50 - h / 2);
    const variants: Array<Array<[number, number]>> = [
      target.map(([x, y]) => [w - x, y] as [number, number]), // mirror
      target.map(([x, y]) => [h - y, x] as [number, number]), // quarter turn
      target.map(([x, y], i) => (i === 1 ? [x + 9, y + 4] : [x, y]) as [number, number]), // stretched corner
      target.map(([x, y]) => [x * 1.35, y * 1.35] as [number, number]), // bigger
      target.map(([x, y]) => [x, h - y] as [number, number]), // upside-down mirror
    ];
    const build = (poly: Array<[number, number]>) => {
      const pw = Math.max(...poly.map((p) => p[0]));
      const ph = Math.max(...poly.map((p) => p[1]));
      const ox = rng.int(6, Math.max(6, 94 - pw - 6));
      const oy = rng.int(6, Math.max(6, 94 - ph - 6));
      const c = clutter(rng);
      return c.type === 'shapes' ? { ...c, polygons: [{ points: placePoly(poly, ox, oy), fill: 'white' as FillStyle, closed: true }] } : c;
    };
    const correct = build(target);
    return {
      prompt: 'The shape on the left is hidden in one of the answers. It is the same size and the same way round. Which one?',
      visual: { layout: 'single', figure: { type: 'shapes', shapes: [], polygons: [{ points: centred, fill: 'white', closed: true }] }, caption: 'Find this shape' },
      correct: fig(correct),
      distractors: rng.shuffle(variants).map((v) => fig(build(v))),
      clue: 'Look for the most unusual corner of the shape first, then check the rest.',
      workedSolution: [
        'Pick out a special part of the shape, like a sharp point or a step.',
        'Look for that part in each answer, then check every side matches in length and direction.',
        'Some answers hide a flipped, turned or stretched copy. Those do not count: it must be identical.',
      ],
    };
  },
};

export const NVR_GENERATORS: GeneratorDef[] = [seqRotate, seqCount, oddOneOut, analogy, matrix2, matrix3, reflection, rotationOdd, codes, cubeNet, hiddenShape];

export type { GeneratedCore };
