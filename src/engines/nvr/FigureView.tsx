import { useId } from 'react';
import type { CubeSymbol, Figure, FillStyle, ShapeSpec } from '../../types';
import { shapePath } from './geometry';

interface Props {
  figure: Figure;
  size?: number | string;
  className?: string;
  label?: string;
}

const INK = '#1f2937';

function fillRef(fill: FillStyle, pid: string): string {
  switch (fill) {
    case 'white':
      return '#ffffff';
    case 'black':
      return INK;
    case 'grey':
      return '#9ca3af';
    default:
      return `url(#${pid}-${fill})`;
  }
}

function Patterns({ pid }: { pid: string }) {
  return (
    <defs>
      <pattern id={`${pid}-hatch`} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#fff" />
        <path d="M-1 7 L7 -1 M-4 4 L4 -4 M2 10 L10 2" stroke={INK} strokeWidth="1.1" />
      </pattern>
      <pattern id={`${pid}-hatch-back`} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#fff" />
        <path d="M-1 -1 L7 7 M-4 2 L4 10 M2 -4 L10 4" stroke={INK} strokeWidth="1.1" />
      </pattern>
      <pattern id={`${pid}-crosshatch`} width="6" height="6" patternUnits="userSpaceOnUse">
        <rect width="6" height="6" fill="#fff" />
        <path d="M0 3 H6 M3 0 V6" stroke={INK} strokeWidth="1" />
      </pattern>
      <pattern id={`${pid}-dots`} width="5" height="5" patternUnits="userSpaceOnUse">
        <rect width="5" height="5" fill="#fff" />
        <circle cx="2.5" cy="2.5" r="1.1" fill={INK} />
      </pattern>
    </defs>
  );
}

function ShapeEl({ s, pid }: { s: ShapeSpec; pid: string }) {
  const t = `translate(${s.x.toFixed(2)} ${s.y.toFixed(2)}) rotate(${s.rotation.toFixed(2)})${s.flipped ? ' scale(-1 1)' : ''}`;
  return (
    <path
      d={shapePath(s.kind, s.size)}
      transform={t}
      fill={fillRef(s.fill, pid)}
      stroke={INK}
      strokeWidth={s.strokeWidth ?? 2}
      strokeDasharray={s.dashed ? '4 3' : undefined}
      strokeLinejoin="round"
    />
  );
}

/** Draws one cube-face symbol centred at 0,0 inside a unit face of half-width h. */
function Symbol({ sym, h }: { sym: CubeSymbol; h: number }) {
  const r = h * 0.45;
  switch (sym) {
    case 'dot':
      return <circle r={r * 0.75} fill={INK} />;
    case 'ring':
      return <circle r={r} fill="none" stroke={INK} strokeWidth={h * 0.12} />;
    case 'plus':
      return <path d={`M${-r} 0 H${r} M0 ${-r} V${r}`} stroke={INK} strokeWidth={h * 0.16} />;
    case 'cross':
      return <path d={`M${-r * 0.8} ${-r * 0.8} L${r * 0.8} ${r * 0.8} M${r * 0.8} ${-r * 0.8} L${-r * 0.8} ${r * 0.8}`} stroke={INK} strokeWidth={h * 0.16} />;
    case 'square':
      return <rect x={-r * 0.75} y={-r * 0.75} width={r * 1.5} height={r * 1.5} fill={INK} />;
    case 'fourdots':
      return (
        <g fill={INK}>
          {[-1, 1].flatMap((dx) => [-1, 1].map((dy) => <circle key={`${dx}${dy}`} cx={dx * r * 0.6} cy={dy * r * 0.6} r={r * 0.25} />))}
        </g>
      );
  }
}

function NetView({ figure }: { figure: Extract<Figure, { type: 'net' }> }) {
  const maxC = Math.max(...figure.cells.map((c) => c.col)) + 1;
  const maxR = Math.max(...figure.cells.map((c) => c.row)) + 1;
  const cell = Math.min(92 / maxC, 92 / maxR);
  const ox = 50 - (maxC * cell) / 2;
  const oy = 50 - (maxR * cell) / 2;
  return (
    <g>
      {figure.cells.map((c) => (
        <g key={`${c.col},${c.row}`} transform={`translate(${ox + c.col * cell} ${oy + c.row * cell})`}>
          <rect width={cell} height={cell} fill="#fff" stroke={INK} strokeWidth="1.5" />
          <g transform={`translate(${cell / 2} ${cell / 2})`}>
            <Symbol sym={c.symbol} h={cell / 2} />
          </g>
        </g>
      ))}
    </g>
  );
}

function CubeView({ figure }: { figure: Extract<Figure, { type: 'cube' }> }) {
  // Isometric cube: top rhombus plus left and right faces. Each face is an affine image of a unit square.
  const s = 30;
  const cx = 50;
  const cy = 52;
  const ix = s * Math.cos(Math.PI / 6);
  const iy = s * Math.sin(Math.PI / 6);
  // basis vectors
  const right: [number, number] = [ix, iy];
  const left: [number, number] = [-ix, iy];
  const down: [number, number] = [0, s];
  const top = [cx, cy - s];
  const face = (o: number[], a: [number, number], b: [number, number], sym: CubeSymbol, shade: string, key: string) => {
    const pts = [o, [o[0] + a[0], o[1] + a[1]], [o[0] + a[0] + b[0], o[1] + a[1] + b[1]], [o[0] + b[0], o[1] + b[1]]];
    // matrix mapping unit square [-1,1]^2 to the face
    const m = `matrix(${a[0] / 2} ${a[1] / 2} ${b[0] / 2} ${b[1] / 2} ${o[0] + (a[0] + b[0]) / 2} ${o[1] + (a[1] + b[1]) / 2})`;
    return (
      <g key={key}>
        <polygon points={pts.map((p) => p.join(',')).join(' ')} fill={shade} stroke={INK} strokeWidth="1.6" strokeLinejoin="round" />
        <g transform={m}>
          <Symbol sym={sym} h={1} />
        </g>
      </g>
    );
  };
  return (
    <g>
      {face(top, right, left, figure.top, '#ffffff', 't')}
      {face([cx - ix, cy - s + iy], right, down, figure.left, '#f3f4f6', 'l')}
      {face([cx, cy], [ix, -iy], down, figure.right, '#e5e7eb', 'r')}
    </g>
  );
}

/** Renders any NVR figure into a crisp, scalable SVG. */
export function FigureView({ figure, size = '100%', className, label }: Props) {
  const pid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={label ?? 'Puzzle figure'}
      style={{ display: 'block' }}
    >
      <Patterns pid={pid} />
      {figure.type === 'shapes' && (
        <g>
          {(figure.polygons ?? []).map((p, i) => (
            <path
              key={`p${i}`}
              d={p.points.map(([x, y], j) => `${j === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`).join(' ') + (p.closed ? ' Z' : '')}
              fill={p.closed ? fillRef(p.fill, pid) : 'none'}
              stroke={INK}
              strokeWidth="2"
              strokeLinejoin="round"
            />
          ))}
          {figure.shapes.map((s, i) => (
            <ShapeEl key={i} s={s} pid={pid} />
          ))}
          {(figure.lines ?? []).map((l, i) => (
            <line key={`l${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke={INK} strokeWidth="2" strokeDasharray={l.dashed ? '4 3' : undefined} strokeLinecap="round" />
          ))}
        </g>
      )}
      {figure.type === 'net' && <NetView figure={figure} />}
      {figure.type === 'cube' && <CubeView figure={figure} />}
    </svg>
  );
}
