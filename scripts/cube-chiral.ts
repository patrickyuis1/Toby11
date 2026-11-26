import { isValidView } from '../src/engines/nvr/cube';
import type { NetCell } from '../src/types';
const net: NetCell[] = [
  { col: 1, row: 0, symbol: 'dot' },     // U
  { col: 0, row: 1, symbol: 'ring' },    // L
  { col: 1, row: 1, symbol: 'plus' },    // C front
  { col: 2, row: 1, symbol: 'cross' },   // R
  { col: 3, row: 1, symbol: 'square' },  // back
  { col: 1, row: 2, symbol: 'fourdots' },// D
];
console.log('U,C,R expected true:', isValidView(net, { top: 'dot', left: 'plus', right: 'cross' }));
console.log('U,R,C expected false:', isValidView(net, { top: 'dot', left: 'cross', right: 'plus' }));
console.log('U,L,C expected true:', isValidView(net, { top: 'dot', left: 'ring', right: 'plus' }));
