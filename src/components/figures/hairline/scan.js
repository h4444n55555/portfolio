import HL from "./kernel";

/**
 * Scan: a head built from twenty stacked slices, looked at by a small screen
 * on a mast that never touches it. The pointer's height sets the screen's; the
 * slices level with it part, the farther the less, and the one it reads is
 * bright. The slider is how far they part.
 */
const {
  Cam, clamp, disposer, facing, fit, hull, mk, pointer, poly, prism, proj, put,
  open, register, ringAt, rings, run, seg, solid, spring, stepS,
} = HL;

const T = 3.3, SEAM = 0.7, Z0 = 0, REACH = 5, RESTAT = 15, MY = 72;
// each slice from the shoulders up: half width, how far the face comes forward, how far the skull goes back, nose, ears
const HEAD = [
  [25, 11, 14, 0, 0], [20, 10, 13.5, 0, 0], [10.5, 8.5, 12.5, 0, 0], [9.8, 8, 12, 0, 0], [9.8, 8, 12, 0, 0],
  [10.5, 20, 11, 0, 0], [13.2, 21.5, 15, 0, 0], [15, 21, 19, 0, 0], [16, 21.5, 21.5, 0, 0], [16.8, 20.5, 23, 8.5, 2.4],
  [17, 20, 24, 6.5, 3.6], [17.4, 19, 24.5, 4.5, 4], [17.6, 17.8, 25, 2.6, 3], [18, 21.8, 25.5, 0, 0], [18, 22, 25.5, 0, 0],
  [17.6, 21, 25, 0, 0], [16.6, 19.5, 23.5, 0, 0], [14.6, 17, 21, 0, 0], [11.5, 13, 17, 0, 0], [7, 8, 11, 0, 0],
];
const N = HEAD.length;

/** One slice's outline, inset by b: two half ellipses, a nose on the front one and an ear on each side. The face looks towards +y. */
function slice([a, f, k, nose, ear], b) {
  return Array.from({ length: 96 }, (_, i) => {
    const t = (i / 96) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), d = (s > 0 ? f : k) - b;
    const nu = c / (a - b), nv = s / d, n = Math.hypot(nu, nv);
    return {
      u: (a - b) * c + Math.sign(c) * ear * Math.exp(-(((s + 0.12) / 0.15) ** 2)),
      v: d * s + (s > 0 ? nose * Math.exp(-((c / 0.17) ** 2)) : 0), nu: nu / n, nv: nv / n,
    };
  });
}

/** A slice's silhouette: the near half of its outline at the foot, the far half at the top. Not a hull, which would fill in beside the nose. */
function outline(P, ring, z0, z1) {
  const lo = ringAt(P, ring, z0), hi = ringAt(P, ring, z1), n = ring.length;
  let l = 0, r = 0;
  lo.forEach((p, i) => { if (p[0] < lo[l][0]) l = i; if (p[0] > lo[r][0]) r = i; });
  const walk = (pts, from, to) => Array.from({ length: ((to - from + n) % n) + 1 }, (_, i) => pts[(from + i) % n]);
  return poly([...walk(lo, r, l), ...walk(hi, l, r)]);
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let part = value;
  const C = Cam(45, 0.5, 1.9);
  const TOP = Z0 + N * (T + SEAM) + 14;
  fit(C, [[-30, -32, 0], [30, MY + 14, -5], [-30, MY + 14, 0], [30, -32, 0], [0, 0, TOP]], 200, 164);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-30, -32, 30, MY + 14, 12, 2);
  put(solid(g), prism(P, front, pr, pi, -5, 0));

  const slices = HEAD.map((h) => ({ el: solid(g), ring: slice(h, 0), inner: slice(h, 1.2), gap: spring(0, { eps: 0.02 }) }));
  const beam = mk("path", { class: "nf dash sil" }, g);
  // the mast, and the screen that rides it with its lens towards the face
  const foot = solid(g), mast = solid(g);
  const [fr, fi] = rings(-9, MY - 7, 9, MY + 7, 7, 1.4), [mr, mi] = rings(-1.6, MY - 1.6, 1.6, MY + 1.6, 1.6, 0.6);
  put(foot, prism(P, front, fr, fi, 0, 2.4));
  put(mast, prism(P, front, mr, mi, 2.4, TOP - 12));
  const lens = mk("path", { class: "sil" }, g), screen = mk("path", { class: "sil" }, g), rim = mk("path", { class: "nf lo" }, g);
  const plate = (y) => (w, h, r) => rings(-w, -h, w, h, r, 0.5)[0].map((q) => [q.u, y, q.v]);

  const restZ = (i) => Z0 + i * (T + SEAM);
  const share = (d) => (d >= REACH ? 0 : (1 - d / REACH) ** 1.5);
  // at rest the forehead, where a face is read, is already a little open
  const cam = spring(0, { eps: 0.02 });
  const tip = (i) => HEAD[i][1] + HEAD[i][3] + 2.5, end = spring(tip(RESTAT), { eps: 0.02 });
  let at = -1, drawn = "";
  const aim = () => slices.forEach((s, i) => {
    const m = at < 0 ? RESTAT : at;
    s.gap.t = part * (at < 0 ? 0.4 : 1) * share(Math.abs(i + 0.5 - m));
  });
  aim();
  slices.forEach((s) => { s.gap.x = s.gap.t; });

  function draw() {
    const key = slices.map((s) => s.gap.x).join() + cam.x + end.x;
    if (key === drawn) return;
    drawn = key;
    let z = Z0;
    slices.forEach((s) => { put(s.el, { sil: outline(P, s.ring, z, z + T), crease: open(ringAt(P, run(s.inner, front), z + T)) }); z += T + SEAM + s.gap.x; });
    const c = cam.x, on = (pts) => pts.map(([x, y, v]) => P(x, y, v + c));
    const barrel = (y, r) => Array.from({ length: 20 }, (_, k) => [r * Math.cos(k * Math.PI / 10), y, r * Math.sin(k * Math.PI / 10)]);
    beam.setAttribute("d", seg(P(0, end.x, c), P(0, MY - 12, c)));
    lens.setAttribute("d", poly(hull(on(barrel(MY - 11, 3).concat(barrel(MY - 3, 3))))));
    screen.setAttribute("d", poly(hull(on(plate(MY - 4)(13, 9, 2.4).concat(plate(MY - 1)(13, 9, 2.4))))));
    rim.setAttribute("d", poly(on(plate(MY - 1)(11.2, 7.2, 1.4))));
  }
  const B = register(stage, (dt) => {
    let moving = stepS(cam, dt);
    if (stepS(end, dt)) moving = true;
    for (const s of slices) if (stepS(s.gap, dt)) moving = true;
    draw();
    return moving;
  });
  bag.add(B.unregister);

  const light = () => slices.forEach((s, i) => s.el.sil.classList.toggle("hi", i === (at < 0 ? RESTAT : at)));
  function look(i) {
    if (i === at) return;
    at = i;
    aim();
    light();
    // the screen goes level with where the slice will be once the ones under it have parted
    const n = i < 0 ? RESTAT : i;
    cam.t = restZ(n) + T / 2 + slices.slice(0, n).reduce((sum, s) => sum + s.gap.t, 0);
    end.t = tip(n);
    read.textContent = i < 0 ? "rest" : "slice " + String(i + 1).padStart(2, "0");
    B.wake();
  }
  // the slice whose middle, closed up, is nearest the pointer's height
  const y0 = P(0, 0, restZ(0) + T / 2)[1], dy = P(0, 0, restZ(1) + T / 2)[1] - y0;
  bag.add(pointer(stage, { move: (p) => look(clamp(Math.round((p[1] - y0) / dy), 0, N - 1)), leave: () => look(-1) }));
  bag.add(() => svg.replaceChildren());
  light();
  cam.x = cam.t = restZ(RESTAT) + T / 2 + slices.slice(0, RESTAT).reduce((sum, s) => sum + s.gap.t, 0);
  drawn = ""; B.wake();
  return { set: (v) => { part = v; aim(); B.wake(); }, destroy: bag.dispose };
}

const figure = {
  name: "scan",
  means: "A screen on a mast reads a head without touching it, one slice at a time, level with the pointer.",
  rules: [1, 3, 5, 6],
  range: [1.6, 3, 4.6],
  mount,
};

export default figure;
