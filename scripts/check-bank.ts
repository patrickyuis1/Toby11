import { ALL_GENERATORS, STARTER_QUESTIONS } from '../src/bank/index';
import { runGenerator } from '../src/engines/generatorTypes';
import { CUBE_NETS, foldNet, allValidViews, isValidView } from '../src/engines/nvr/cube';
import type { Difficulty, NetCell } from '../src/types';

let fail = 0;
CUBE_NETS.forEach((n, i) => { const f = foldNet(n); if (!f) { console.log('net does not fold', i); fail++; } });
// sanity: known net, cross shape: centre (1,1); opposite faces must be (1,0)/(1,2), (0,1)/(2,1), (1,1)/(3,1)
const cross: NetCell[] = [[1,0],[0,1],[1,1],[2,1],[3,1],[1,2]].map(([col,row],i)=>({col,row,symbol:(['dot','ring','plus','cross','square','fourdots'] as const)[i]}));
console.log('views', allValidViews(cross).length);
console.log('starter', STARTER_QUESTIONS.length);
const counts: Record<string, number> = {};
for (const q of STARTER_QUESTIONS) counts[q.subject] = (counts[q.subject] ?? 0) + 1;
console.log(counts);
for (const g of ALL_GENERATORS) {
  for (const d of [1,2,3] as Difficulty[]) {
    for (let s = 0; s < 300; s++) {
      try {
        const q = runGenerator(g, s, d);
        if (q.options.length !== 5) throw new Error('opts');
        const keys = new Set(q.options.map(g.optionKey));
        if (keys.size !== 5) throw new Error('dup');
        const ans = q.options[q.answerIndex];
        if (g.key === 'nvr.cube' && q.visual?.layout === 'single' && q.visual.figure.type === 'net') {
          const net = q.visual.figure.cells;
          q.options.forEach((o, i) => {
            if (o.kind !== 'figure' || o.figure.type !== 'cube') throw new Error('cube opt');
            const ok = isValidView(net, o.figure);
            if (ok !== (i === q.answerIndex)) throw new Error('cube validity mismatch');
          });
        }
        if (!ans) throw new Error('ans');
      } catch (e) { fail++; if (fail < 15) console.log(g.key, d, s, (e as Error).message); }
    }
  }
}
console.log('failures', fail);
