import HL from "./kernel";

/**
 * Traces: four recorded signals cut from sheet and stood in slots, one for each
 * kind of data in the study: thermal in square pixels, an ECG with its spikes,
 * an rPPG in soft waves, an EMG in bursts. The one under the pointer slides up
 * out of its slot, the others sink, staggered; a bead rides its edge where the
 * pointer is. The slider is how far it rises.
 */
const {
  Cam, clamp, disposer, facing, fit, mk, place, pointer, poly, prism, proj, put,
  register, rings, rrect, ringAt, solid, spring, stepS, tdone, tset, tval, tween, unproj,
} = HL;

const L = 132, PITCH = 31, BASE = 12, TK = 2.2, SINK = -7, STAG = 50, RESTONE = 1;
const bump = (t, at, w, h) => h * Math.exp(-(((t - at) / w) ** 2));
const beat = (t) => bump(t, 0.2, 0.035, 3) + bump(t, 0.375, 0.012, -3.5) + bump(t, 0.42, 0.017, 27) + bump(t, 0.468, 0.013, -5) + bump(t, 0.68, 0.055, 6);
const WARM = [2, 4, 5, 9, 14, 19, 22, 20, 23, 17, 12, 13, 8, 5, 3, 2];
// each signal's height over the base, along t from 0 to 1, and how many samples draw it
const SIGNALS = [
  { name: "thermal", f: (t) => WARM[clamp(Math.floor(t * 16), 0, 15)], step: 16 },
  { name: "ecg", f: (t) => beat((t * 3) % 1), n: 240 },
  { name: "rppg", f: (t) => { const u = (t * 4.5) % 1; return 1 + bump(u, 0.35, 0.17, 13) + bump(u, 0.68, 0.13, 5); }, n: 120 },
  { name: "emg", f: (t) => 3 + (2 + bump(t, 0.3, 0.11, 13) + bump(t, 0.74, 0.08, 10)) * Math.abs(Math.sin(t * 131) * Math.cos(t * 47)), n: 90 },
];
const restLift = (i) => [-1, 5, 1, -3][i];
const PEAK = ((1 + 0.42) / 3) * L; // the middle beat's spike

/** A signal's top edge as [x, height], left to right. */
function edge(s) {
  const out = [];
  if (s.step) for (let k = 0; k < s.step; k++) out.push([(k / s.step) * L, s.f((k + 0.5) / s.step)], [((k + 1) / s.step) * L, s.f((k + 0.5) / s.step)]);
  else for (let k = 0; k <= s.n; k++) out.push([(k / s.n) * L, s.f(Math.min(k / s.n, 0.99999))]);
  return out;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let rise = value;
  const C = Cam(45, 0.5, 1.6), Y1 = 3 * PITCH;
  fit(C, [[-9, -14, 0], [L + 9, Y1 + 12, -6], [L + 9, -14, 0], [-9, Y1 + 12, 0], [L / 2, 0, BASE + 44]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-9, -14, L + 9, Y1 + 12, 10, 2.2);
  put(solid(g), prism(P, front, pr, pi, -6, 0));

  const sheets = SIGNALS.map((s, i) => {
    const y = i * PITCH, grp = mk("g", {}, g);
    mk("path", { class: "nf lo", d: poly(ringAt(P, rrect(-3, y - TK - 2.4, L + 3, y + 2.4, 2.4), 0)) }, grp);
    return { ...s, y, top: edge(s), back: mk("path", {}, grp), face: mk("path", { class: "sil" }, grp), grp, z: tween(restLift(i)), drawn: NaN };
  });
  const bead = mk("ellipse", { rx: 3.4, ry: 3.4, class: "dot" }, sheets[RESTONE].grp);
  const X = spring(PEAK);
  let act = -1;

  function draw(s, now) {
    const z = tval(s.z, now) + BASE;
    if (z === s.drawn) return;
    s.drawn = z;
    // the foot is in its slot, so only the top edge moves
    const cut = (y) => poly([P(0, y, 0), ...s.top.map(([x, h]) => P(x, y, Math.max(1, h + z))), P(L, y, 0)]);
    s.back.setAttribute("d", cut(s.y - TK));
    s.face.setAttribute("d", cut(s.y));
  }
  const B = register(stage, (dt, now) => {
    const sliding = stepS(X, dt), on = sheets[act < 0 ? RESTONE : act];
    sheets.forEach((s) => draw(s, now));
    place(bead, P(X.x, on.y, on.f(clamp(X.x / L, 0, 0.99999)) + on.drawn));
    return sliding || sheets.some((s) => !tdone(s.z, now));
  });
  bag.add(B.unregister);

  function choose(a) {
    if (a === act) return;
    const now = performance.now(), from = a < 0 ? act : a;
    act = a;
    sheets.forEach((s, i) => {
      tset(s.z, a < 0 ? restLift(i) : i === a ? rise : SINK, now, Math.abs(i - from) * STAG);
      s.face.classList.toggle("hi", i === a);
    });
    sheets[a < 0 ? RESTONE : a].grp.appendChild(bead);
    read.textContent = a < 0 ? "rest" : sheets[a].name;
  }

  /** The sheet whose face, where it rests, is nearest the pointer; -1 off the tray. */
  function hit([sx, sy]) {
    let best = -1, near = PITCH * 0.8;
    sheets.forEach((s, i) => {
      const [x, y] = unproj(C, sx, sy, BASE + restLift(i)), d = Math.abs(y - s.y);
      if (x === clamp(x, -14, L + 14) && d < near) { near = d; best = i; }
    });
    return best;
  }
  bag.add(pointer(stage, {
    move: (p) => {
      choose(hit(p));
      // where the pointer's upright line crosses the chosen sheet
      const a = P(0, act < 0 ? 0 : sheets[act].y, 0)[0], b = P(1, act < 0 ? 0 : sheets[act].y, 0)[0];
      X.t = act < 0 ? PEAK : clamp((p[0] - a) / (b - a), 2, L - 2);
      B.wake();
    },
    leave: () => { choose(-1); X.t = PEAK; B.wake(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { rise = v; if (act >= 0) { tset(sheets[act].z, rise, performance.now(), 0); B.wake(); } }, destroy: bag.dispose };
}

const figure = {
  name: "traces",
  means: "Four signals cut from sheet: the one under the pointer slides up, and a bead reads along its edge.",
  rules: [1, 2, 5, 10],
  range: [8, 15, 22],
  mount,
};

export default figure;
