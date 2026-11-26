import type { Figure, FillStyle, LineSpec, PolygonSpec, ShapeKind, ShapeSpec } from '../../types';

/** Points of a regular polygon centred on 0,0 with the first vertex pointing up. */
export function regularPolygon(sides: number, r: number, offsetDeg = 0): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const a = ((-90 + offsetDeg + (i * 360) / sides) * Math.PI) / 180;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  return pts;
}

const toD = (pts: Array<[number, number]>, close = true) =>
  pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ') + (close ? ' Z' : '');

/** SVG path for a shape of radius r centred at the origin, before rotation. */
export function shapePath(kind: ShapeKind, r: number): string {
  switch (kind) {
    case 'circle':
      return `M ${-r} 0 A ${r} ${r} 0 1 0 ${r} 0 A ${r} ${r} 0 1 0 ${-r} 0 Z`;
    case 'square':
      return toD(regularPolygon(4, r * 1.15, 45));
    case 'triangle':
      return toD(regularPolygon(3, r * 1.1).map(([x, y]) => [x, y + r * 0.12] as [number, number]));
    case 'pentagon':
      return toD(regularPolygon(5, r));
    case 'hexagon':
      return toD(regularPolygon(6, r));
    case 'diamond':
      return toD([
        [0, -r],
        [r * 0.62, 0],
        [0, r],
        [-r * 0.62, 0],
      ]);
    case 'star': {
      const pts: Array<[number, number]> = [];
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.45;
        const a = ((-90 + i * 36) * Math.PI) / 180;
        pts.push([rad * Math.cos(a), rad * Math.sin(a)]);
      }
      return toD(pts);
    }
    case 'arrow':
      return toD([
        [0, -r],
        [r * 0.65, -r * 0.15],
        [r * 0.24, -r * 0.15],
        [r * 0.24, r],
        [-r * 0.24, r],
        [-r * 0.24, -r * 0.15],
        [-r * 0.65, -r * 0.15],
      ]);
    case 'cross': {
      const a = r * 0.32;
      return toD([
        [-a, -r],
        [a, -r],
        [a, -a],
        [r, -a],
        [r, a],
        [a, a],
        [a, r],
        [-a, r],
        [-a, a],
        [-r, a],
        [-r, -a],
        [-a, -a],
      ]);
    }
    case 'semicircle':
      return `M ${-r} ${r * 0.4} A ${r} ${r} 0 0 1 ${r} ${r * 0.4} Z`;
    case 'heart':
      return `M 0 ${r * 0.85} C ${-r * 1.3} ${-r * 0.1} ${-r * 0.55} ${-r * 1.05} 0 ${-r * 0.4} C ${r * 0.55} ${-r * 1.05} ${r * 1.3} ${-r * 0.1} 0 ${r * 0.85} Z`;
    case 'lshape':
      return toD([
        [-r * 0.55, -r],
        [-r * 0.05, -r],
        [-r * 0.05, r * 0.45],
        [r * 0.6, r * 0.45],
        [r * 0.6, r],
        [-r * 0.55, r],
      ]);
  }
}

/** Rotational symmetry order in degrees (rotations by this amount look identical). */
export const ROTATION_PERIOD: Record<ShapeKind, number> = {
  circle: 1,
  square: 90,
  triangle: 120,
  pentagon: 72,
  hexagon: 60,
  star: 72,
  cross: 90,
  diamond: 180,
  arrow: 360,
  semicircle: 360,
  heart: 360,
  lshape: 360,
};

/** Shapes whose mirror image equals a rotation of themselves are "achiral"; only lshape is chiral here. */
export const isChiral = (k: ShapeKind) => k === 'lshape';

export const SIDES: Partial<Record<ShapeKind, number>> = { triangle: 3, square: 4, pentagon: 5, hexagon: 6 };

const norm = (deg: number, period: number) => {
  if (period <= 1) return 0;
  const r = ((Math.round(deg) % period) + period) % period;
  return Math.abs(r - period) < 1 ? 0 : r;
};

/** Hatch direction is fixed in figure space, so it changes under a quarter-turn or mirror. */
const FILL_UNDER_TURN: Record<FillStyle, FillStyle> = {
  white: 'white',
  black: 'black',
  grey: 'grey',
  hatch: 'hatch-back',
  'hatch-back': 'hatch',
  crosshatch: 'crosshatch',
  dots: 'dots',
};

const shapeKey = (s: ShapeSpec): string => {
  // Mirror-symmetric shapes ignore the flip flag; a flip is the same as a reflection about the vertical axis.
  // Every non-chiral shape here is mirror-symmetric about its own vertical axis, so a flip changes nothing.
  const rot = s.rotation;
  const flipped = isChiral(s.kind) && !!s.flipped;
  return [s.kind, Math.round(s.x), Math.round(s.y), Math.round(s.size), norm(rot, ROTATION_PERIOD[s.kind]), s.fill, flipped ? 'f' : '', s.dashed ? 'd' : ''].join('|');
};

const lineKey = (l: LineSpec) => {
  const a = `${Math.round(l.x1)},${Math.round(l.y1)}`;
  const b = `${Math.round(l.x2)},${Math.round(l.y2)}`;
  return (a < b ? `${a}-${b}` : `${b}-${a}`) + (l.dashed ? 'd' : '');
};

const polyKey = (p: PolygonSpec) => p.points.map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(';') + p.fill;

/** Canonical key so two figures that look identical compare equal. */
export function figureKey(f: Figure): string {
  switch (f.type) {
    case 'shapes':
      return [
        'S',
        [...f.shapes.map(shapeKey)].sort().join('/'),
        [...(f.lines ?? []).map(lineKey)].sort().join('/'),
        [...(f.polygons ?? []).map(polyKey)].sort().join('/'),
      ].join('#');
    case 'cube':
      return `C${f.top}|${f.left}|${f.right}`;
    case 'net':
      return 'N' + f.cells.map((c) => `${c.col},${c.row},${c.symbol}`).sort().join('/');
  }
}

// ---------- Whole-figure transforms ----------

const rotPoint = (x: number, y: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  const cx = x - 50;
  const cy = y - 50;
  return [50 + cx * Math.cos(a) - cy * Math.sin(a), 50 + cx * Math.sin(a) + cy * Math.cos(a)];
};

/** Rotate a shapes figure clockwise about its centre. */
export function rotateFigure(f: Figure, deg: number): Figure {
  if (f.type !== 'shapes') return f;
  const quarter = deg % 90 === 0 && Math.abs(Math.round(deg / 90)) % 2 === 1;
  return {
    type: 'shapes',
    shapes: f.shapes.map((s) => {
      const [x, y] = rotPoint(s.x, s.y, deg);
      return { ...s, x, y, rotation: s.rotation + deg, fill: quarter ? FILL_UNDER_TURN[s.fill] : s.fill };
    }),
    lines: f.lines?.map((l) => {
      const [x1, y1] = rotPoint(l.x1, l.y1, deg);
      const [x2, y2] = rotPoint(l.x2, l.y2, deg);
      return { ...l, x1, y1, x2, y2 };
    }),
    polygons: f.polygons?.map((p) => ({ ...p, points: p.points.map(([x, y]) => rotPoint(x, y, deg)) })),
  };
}

/** Reflect a shapes figure in a vertical mirror line through its centre. */
export function mirrorFigure(f: Figure): Figure {
  if (f.type !== 'shapes') return f;
  return {
    type: 'shapes',
    shapes: f.shapes.map((s) => ({ ...s, x: 100 - s.x, rotation: -s.rotation, flipped: !s.flipped, fill: FILL_UNDER_TURN[s.fill] })),
    lines: f.lines?.map((l) => ({ ...l, x1: 100 - l.x1, x2: 100 - l.x2 })),
    polygons: f.polygons?.map((p) => ({ ...p, points: p.points.map(([x, y]) => [100 - x, y] as [number, number]) })),
  };
}

/** Reflect in a horizontal mirror line (top-to-bottom flip). */
export function flipVertical(f: Figure): Figure {
  return rotateFigure(mirrorFigure(f), 180);
}

export const mapShapes = (f: Figure, fn: (s: ShapeSpec, i: number) => ShapeSpec): Figure =>
  f.type === 'shapes' ? { ...f, shapes: f.shapes.map(fn) } : f;

export const shapes = (...s: ShapeSpec[]): Figure => ({ type: 'shapes', shapes: s });

export const shape = (kind: ShapeKind, opts: Partial<ShapeSpec> = {}): ShapeSpec => ({
  kind,
  x: 50,
  y: 50,
  size: 30,
  rotation: 0,
  fill: 'white',
  ...opts,
});

/** Grid positions for n small items inside the figure box. */
export function gridPositions(count: number): Array<[number, number]> {
  const cols = count <= 1 ? 1 : count <= 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);
  const gap = cols === 3 ? 27 : 32;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const inRow = r === rows - 1 ? count - r * cols : cols;
    const x0 = 50 - ((inRow - 1) * gap) / 2;
    out.push([x0 + c * gap, 50 - ((rows - 1) * gap) / 2 + r * gap]);
  }
  return out;
}
