type Path = {
  moveTo(x: number, y: number): unknown;
  lineTo(x: number, y: number): unknown;
  bezierCurveTo(a: number, b: number, c: number, d: number, x: number, y: number): unknown;
};

/** Corner of an iPhone screen: it starts to turn well before the round part, so nothing looks clipped. */
const CORNER = [
  [1.08849, 0, 0.86841, 0, 0.63149, 0.07491],
  [0.37282, 0.16906, 0.16906, 0.37282, 0.07491, 0.63149],
  [0, 0.86841, 0, 1.08849, 0, 1.52866],
];

/** Rectangle with smooth corners, centred on x, y. */
export function smoothRect(path: Path, x: number, y: number, halfW: number, halfH: number, radius: number) {
  const r = Math.min(radius, halfW / 1.52866, halfH / 1.52866);
  // each corner is the first one turned: u runs along the side we arrive on, v along the one we leave on
  const corners = [
    { cx: halfW, cy: -halfH, u: [-1, 0], v: [0, 1] },
    { cx: halfW, cy: halfH, u: [0, -1], v: [-1, 0] },
    { cx: -halfW, cy: halfH, u: [1, 0], v: [0, -1] },
    { cx: -halfW, cy: -halfH, u: [0, 1], v: [1, 0] },
  ];
  corners.forEach(({ cx, cy, u, v }, i) => {
    const at = (a: number, b: number): [number, number] => [x + cx + (u[0] * a + v[0] * b) * r, y + cy + (u[1] * a + v[1] * b) * r];
    const start = at(1.52866, 0);
    if (i === 0) path.moveTo(...start);
    else path.lineTo(...start);
    for (const [a, b, c, d, e, f] of CORNER) path.bezierCurveTo(...at(a, b), ...at(c, d), ...at(e, f));
  });
  const [sx, sy] = [x + halfW - 1.52866 * r, y - halfH];
  path.lineTo(sx, sy);
}

type Edge = -1 | 0 | 1;

/** One jigsaw piece on a w by h cell. Edges run top, right, bottom, left: 1 has a tab, -1 a hole, 0 is straight. */
export function jigsaw(path: Path, w: number, h: number, edges: [Edge, Edge, Edge, Edge]) {
  const tab = Math.min(w, h) * 0.24;
  const side = (x0: number, y0: number, x1: number, y1: number, edge: Edge) => {
    if (edge === 0) {
      path.lineTo(x1, y1);
      return;
    }
    const length = Math.hypot(x1 - x0, y1 - y0);
    const dx = (x1 - x0) / length;
    const dy = (y1 - y0) / length;
    // outward is to the left of the direction of travel, which is clockwise here
    const at = (along: number, out: number): [number, number] => [
      (x0 + x1) / 2 + dx * along * tab - dy * out * tab * edge,
      (y0 + y1) / 2 + dy * along * tab + dx * out * tab * edge,
    ];
    path.lineTo(...at(-0.62, 0));
    path.bezierCurveTo(...at(-0.28, 0.02), ...at(-0.36, 0.3), ...at(-0.5, 0.46));
    path.bezierCurveTo(...at(-0.86, 0.94), ...at(-0.42, 1.24), ...at(0, 1.24));
    path.bezierCurveTo(...at(0.42, 1.24), ...at(0.86, 0.94), ...at(0.5, 0.46));
    path.bezierCurveTo(...at(0.36, 0.3), ...at(0.28, 0.02), ...at(0.62, 0));
    path.lineTo(x1, y1);
  };
  const [top, right, bottom, left] = edges;
  path.moveTo(-w / 2, h / 2);
  side(-w / 2, h / 2, w / 2, h / 2, top);
  side(w / 2, h / 2, w / 2, -h / 2, right);
  side(w / 2, -h / 2, -w / 2, -h / 2, bottom);
  side(-w / 2, -h / 2, -w / 2, h / 2, left);
}
