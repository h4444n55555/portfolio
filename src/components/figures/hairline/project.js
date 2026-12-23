import HL from "./kernel";

/**
 * Project: beads on pins over a plate. How high a bead floats is how much of it
 * lies along the unwanted direction; most sit low, and one group stands tall.
 * Round the pointer that height is taken out and the beads come down to the
 * plate, where nothing else about them has moved. The slider is the radius.
 */
const {
  Cam, circ, clamp, disposer, facing, fit, flatDot, mk, place, pointer, poly, prism, proj, put,
  register, ringAt, rings, seg, solid, spring, stepS, unproj,
} = HL;

const N = 7, CELL = 18, EXT = N * CELL, PB = 5, R0 = 4.6;
/** A fixed scatter: the same number between 0 and 1 for the same k, every time. */
const noise = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
/** How much of the height is left at u radii from the pointer: none well inside, all of it at the edge. */
const left = (u) => { const t = clamp((u - 0.55) / 0.45, 0, 1); return t * t * (3 - 2 * t); };

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let R = value, over = null;
  const C = Cam(45, 0.5, 1.6);
  fit(C, [[-5, -5, 0], [EXT + 5, EXT + 5, -PB], [EXT + 5, -5, 0], [-5, EXT + 5, 0], [40, 40, 72]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-5, -5, EXT + 5, EXT + 5, 11, 2.2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));
  const reach = mk("path", { class: "nf dash sil" }, g);

  const beads = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = i + j * N, x = (i + 0.5 + (noise(k) - 0.5) * 0.6) * CELL, y = (j + 0.5 + (noise(k + 99) - 0.5) * 0.6) * CELL;
    const d2 = (x / EXT - 0.4) ** 2 + (y / EXT - 0.3) ** 2;
    beads.push({ x, y, h0: 6 + noise(k + 50) * 9 + 46 * Math.exp(-d2 / 0.045) });
  }
  beads.sort((a, b) => a.x + a.y - b.x - b.y);
  for (const b of beads) place(flatDot(g, C, 0.8, "dot off"), P(b.x, b.y, 0));
  for (const b of beads) {
    b.sp = spring(b.h0, { eps: 0.03 });
    b.pin = mk("path", { class: "nf" }, g);
    b.ball = mk("ellipse", { rx: R0, ry: R0, class: "sil" }, g);
    b.drawn = NaN;
  }
  const top = beads.reduce((a, b) => (b.h0 > a.h0 ? b : a));

  const B = register(stage, (dt) => {
    let moving = false;
    for (const b of beads) {
      if (stepS(b.sp, dt)) moving = true;
      if (b.sp.x === b.drawn) continue;
      b.drawn = b.sp.x;
      const q = P(b.x, b.y, Math.max(0, b.sp.x) + R0 / C.S);
      b.pin.setAttribute("d", seg(P(b.x, b.y, 0), q));
      place(b.ball, q);
    }
    return moving;
  });
  bag.add(B.unregister);

  function aim() {
    let near = top, best = Infinity, down = 0;
    for (const b of beads) {
      const d = over ? Math.hypot(b.x - over[0], b.y - over[1]) : Infinity, k = over ? left(d / R) : 1;
      b.sp.t = b.h0 * k;
      if (k < 0.5) down++;
      if (d < best) { best = d; near = b; }
    }
    for (const b of beads) { b.ball.classList.toggle("hi", b === near); b.pin.classList.toggle("hi", b === near); }
    // the ring on the plate is as far as the projection reaches, cut at the plate's edge
    reach.setAttribute("d", over ? poly(ringAt(P, circ(R * 0.78, 64).map((q) => ({ u: clamp(q.u + over[0], -2, EXT + 2), v: clamp(q.v + over[1], -2, EXT + 2) })), 0)) : "");
    read.textContent = over ? `${down} of ${beads.length} down` : "rest";
    B.wake();
  }
  aim();
  bag.add(pointer(stage, {
    move: (p) => {
      const q = unproj(C, p[0], p[1], 0);
      over = Math.min(...q) < -20 || Math.max(...q) > EXT + 20 ? null : q.map((v) => clamp(v, 0, EXT));
      aim();
    },
    leave: () => { over = null; aim(); },
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { R = v; aim(); }, destroy: bag.dispose };
}

const figure = {
  name: "project",
  means: "Beads float on pins; round the pointer, the height is taken out of them and nothing else moves.",
  rules: [1, 3, 5, 6],
  range: [26, 44, 62],
  mount,
};

export default figure;
