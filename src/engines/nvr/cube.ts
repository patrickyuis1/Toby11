import type { CubeSymbol, NetCell } from '../../types';

export type Vec3 = [number, number, number];

const neg = (v: Vec3): Vec3 => [-v[0], -v[1], -v[2]];
const eq = (a: Vec3, b: Vec3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const det3 = (a: Vec3, b: Vec3, c: Vec3) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

/** The 11 distinct nets of a cube, as [col,row] cells. */
export const CUBE_NETS: Array<Array<[number, number]>> = [
  // 1-4-1 family
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [0, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [0, 1], [1, 1], [2, 1], [3, 1], [3, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [1, 2]],
  [[1, 0], [0, 1], [1, 1], [2, 1], [3, 1], [2, 2]],
  // 2-3-1 family
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [2, 2]],
  [[0, 0], [1, 0], [1, 1], [2, 1], [3, 1], [1, 2]],
  // 2-2-2 and 3-3
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2]],
  [[0, 0], [1, 0], [2, 0], [2, 1], [3, 1], [4, 1]],
];

/**
 * Fold a net into a cube by "rolling": each cell gets the outward normal of the cube face it becomes.
 * The first cell faces the viewer; moving east/west/north/south folds the next face away along that edge.
 */
export function foldNet(cells: Array<[number, number]>): Vec3[] | null {
  const idx = new Map(cells.map(([c, r], i) => [`${c},${r}`, i]));
  const normals: Array<Vec3 | null> = cells.map(() => null);
  type State = { n: Vec3; e: Vec3; u: Vec3 };
  const states: Array<State | null> = cells.map(() => null);
  // The printed side faces the viewer and must end up outside, so faces fold away from the viewer.
  states[0] = { n: [0, 0, 1], e: [1, 0, 0], u: [0, 1, 0] };
  normals[0] = states[0].n;
  const queue = [0];
  while (queue.length) {
    const i = queue.shift()!;
    const s = states[i]!;
    const [c, r] = cells[i];
    // rows grow downwards on screen, so "north" is row - 1
    const moves: Array<[number, number, State]> = [
      [c + 1, r, { n: s.e, e: neg(s.n), u: s.u }],
      [c - 1, r, { n: neg(s.e), e: s.n, u: s.u }],
      [c, r - 1, { n: s.u, e: s.e, u: neg(s.n) }],
      [c, r + 1, { n: neg(s.u), e: s.e, u: s.n }],
    ];
    for (const [nc, nr, ns] of moves) {
      const j = idx.get(`${nc},${nr}`);
      if (j === undefined || states[j]) continue;
      states[j] = ns;
      normals[j] = ns.n;
      queue.push(j);
    }
  }
  if (normals.some((v) => v === null)) return null;
  const ns = normals as Vec3[];
  for (let i = 0; i < ns.length; i++) for (let j = i + 1; j < ns.length; j++) if (eq(ns[i], ns[j])) return null;
  return ns;
}

export interface CubeView {
  top: CubeSymbol;
  left: CubeSymbol;
  right: CubeSymbol;
}

/**
 * A view (top, front-left, front-right) is physically possible when the three faces meet at one corner
 * (mutually perpendicular) and appear in the right-handed order. det(left, right, top) = +1 for a real cube.
 */
export function isValidView(net: NetCell[], view: CubeView): boolean {
  const normals = foldNet(net.map((c) => [c.col, c.row]));
  if (!normals) return false;
  const find = (sym: CubeSymbol) => {
    const i = net.findIndex((c) => c.symbol === sym);
    return i < 0 ? null : normals[i];
  };
  const t = find(view.top);
  const l = find(view.left);
  const r = find(view.right);
  if (!t || !l || !r) return false;
  if (dot(t, l) !== 0 || dot(t, r) !== 0 || dot(l, r) !== 0) return false;
  return det3(l, r, t) === 1;
}

/** Every possible corner view of the folded cube (8 corners x 3 orientations = 24). */
export function allValidViews(net: NetCell[]): CubeView[] {
  const views: CubeView[] = [];
  for (const top of net) for (const left of net) for (const right of net) {
    if (top === left || top === right || left === right) continue;
    const v = { top: top.symbol, left: left.symbol, right: right.symbol };
    if (isValidView(net, v)) views.push(v);
  }
  return views;
}

/** Pairs of symbols on opposite faces. */
export function oppositePairs(net: NetCell[]): Array<[CubeSymbol, CubeSymbol]> {
  const normals = foldNet(net.map((c) => [c.col, c.row]));
  if (!normals) return [];
  const out: Array<[CubeSymbol, CubeSymbol]> = [];
  for (let i = 0; i < net.length; i++)
    for (let j = i + 1; j < net.length; j++) if (eq(normals[i], neg(normals[j]))) out.push([net[i].symbol, net[j].symbol]);
  return out;
}
