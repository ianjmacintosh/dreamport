/**
 * The footer's still polar star chart (#300): centred on Polaris, the Big
 * Dipper's bowl pointing at it, 14 constellations with no names. Laid out
 * in viewBox units (1.25× screen px at 1280 wide) so that on desktop no
 * line runs behind the footer's text. Decorative, so hidden from assistive
 * tech.
 */

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

type Pt = [number, number];
// A constellation: its stars, and the pairs of them joined by lines.
type Figure = { stars: Pt[]; lines: [number, number][] };
const chain = (n: number): [number, number][] =>
  Array.from({ length: n - 1 }, (_, i) => [i, i + 1]);

const POLARIS: Pt = [762, 140];
const FIGURES: Figure[] = [
  // Ursa Minor: Polaris at the tip of the Little Dipper's handle.
  {
    stars: [
      [762, 140],
      [780, 152],
      [794, 166],
      [808, 177],
      [829, 183],
      [834, 201],
      [813, 199],
    ],
    lines: [...chain(5), [4, 5], [5, 6], [6, 3]],
  },
  // Ursa Major: the bowl's outer edge points at Polaris.
  {
    stars: [
      [847, 237],
      [838, 275],
      [886, 282],
      [895, 247],
      [932, 241],
      [967, 228],
      [1006, 233],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 0],
      [3, 4],
      [4, 5],
      [5, 6],
    ],
  },
  // Draco, winding between the Dippers.
  {
    stars: [
      [800, 70],
      [840, 62],
      [872, 80],
      [860, 110],
      [890, 125],
    ],
    lines: chain(5),
  },
  // Cepheus.
  {
    stars: [
      [700, 100],
      [720, 88],
      [740, 104],
      [728, 124],
      [706, 122],
    ],
    lines: [...chain(5), [4, 0]],
  },
  // Cassiopeia, across the pole from the Dipper.
  {
    stars: [
      [640, 60],
      [658, 76],
      [680, 64],
      [700, 80],
      [722, 60],
    ],
    lines: chain(5),
  },
  // Perseus.
  {
    stars: [
      [470, 20],
      [500, 30],
      [530, 38],
      [560, 30],
      [520, 52],
    ],
    lines: [...chain(4), [2, 4]],
  },
  // Cygnus, the Northern Cross.
  {
    stars: [
      [240, 8],
      [240, 26],
      [240, 46],
      [214, 24],
      [266, 30],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [3, 1],
      [1, 4],
    ],
  },
  // Lyra.
  {
    stars: [
      [160, 14],
      [166, 28],
      [180, 30],
      [176, 46],
      [162, 44],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
      [4, 1],
    ],
  },
  // Auriga.
  {
    stars: [
      [1260, 30],
      [1290, 20],
      [1310, 45],
      [1290, 65],
      [1262, 58],
    ],
    lines: [...chain(5), [4, 0]],
  },
  // Taurus.
  {
    stars: [
      [1410, 40],
      [1430, 60],
      [1450, 80],
      [1470, 72],
      [1452, 100],
    ],
    lines: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
    ],
  },
  // Orion, on the right edge.
  {
    stars: [
      [1497, 144],
      [1475, 165],
      [1521, 161],
      [1486, 196],
      [1496, 194],
      [1506, 191],
      [1478, 233],
      [1523, 229],
    ],
    lines: [
      [0, 1],
      [0, 2],
      [1, 3],
      [2, 5],
      [3, 4],
      [4, 5],
      [3, 6],
      [5, 7],
    ],
  },
  // Gemini.
  {
    stars: [
      [1545, 250],
      [1570, 300],
      [1565, 245],
      [1590, 295],
    ],
    lines: [
      [0, 1],
      [2, 3],
      [0, 2],
    ],
  },
  // Leo, low on the left.
  {
    stars: [
      [380, 330],
      [395, 300],
      [418, 290],
      [432, 300],
      [470, 312],
      [500, 330],
    ],
    lines: [...chain(6), [1, 4]],
  },
  // Boötes.
  {
    stars: [
      [150, 330],
      [140, 300],
      [152, 282],
      [170, 296],
      [165, 330],
    ],
    lines: [...chain(5), [4, 0]],
  },
];

const STARFIELD = Array.from({ length: 700 }, (_, i) => ({
  x: hash(i + 1) * 1600,
  y: hash(i + 501) * 700,
  r: 0.3 + hash(i + 901) * 0.6,
  o: 0.18 + hash(i + 1301) * 0.5,
}));

function Constellation({ figure }: { figure: Figure }) {
  return (
    <g>
      {figure.lines.map(([a, b]) => (
        <line
          key={`${a}-${b}`}
          className="star-chart-line"
          x1={figure.stars[a][0]}
          y1={figure.stars[a][1]}
          x2={figure.stars[b][0]}
          y2={figure.stars[b][1]}
          strokeOpacity="0.32"
          strokeWidth="0.8"
        />
      ))}
      {figure.stars.map(([x, y], i) => (
        <g key={i}>
          <circle
            className="star-chart-glow"
            cx={x}
            cy={y}
            r="3"
            opacity="0.14"
          />
          <circle className="star-chart-star" cx={x} cy={y} r="1.2" />
        </g>
      ))}
    </g>
  );
}

export function StarChart() {
  const [cx, cy] = POLARIS;
  return (
    <svg
      className="star-chart"
      viewBox="0 0 1600 700"
      preserveAspectRatio="xMidYMin slice"
      aria-hidden="true"
    >
      <g className="star-chart-grid" fill="none">
        {[60, 130, 210, 300, 400, 510, 630, 760, 900, 1050, 1220].map((r) => (
          <circle key={r} cx={cx} cy={cy} r={r} strokeOpacity="0.1" />
        ))}
        {Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12).map((a) => (
          <line
            key={a}
            x1={cx + Math.cos(a) * 25}
            y1={cy + Math.sin(a) * 25}
            x2={cx + Math.cos(a) * 1500}
            y2={cy + Math.sin(a) * 1500}
            strokeOpacity="0.06"
          />
        ))}
        <path
          d="M0 520 Q800 330 1600 480"
          strokeOpacity="0.22"
          strokeDasharray="4 6"
        />
      </g>
      {STARFIELD.map((star, i) => (
        <circle
          key={i}
          className="star-chart-star"
          cx={star.x}
          cy={star.y}
          r={star.r}
          opacity={star.o}
        />
      ))}
      {FIGURES.map((figure, i) => (
        <Constellation key={i} figure={figure} />
      ))}
      <circle className="star-chart-star" cx={cx} cy={cy} r="2" />
    </svg>
  );
}
