import HL from "./kernel";

/**
 * Word: six bars in a tray, one for each RV64I instruction format, each 32 bits
 * long and cut where that format cuts it. The bar under the pointer rises and
 * comes apart into its fields; its neighbours follow a little, staggered. The
 * dots are the bits of a real instruction, bright for a one. The slider is the
 * gap between fields.
 */
const {
  Cam, clamp, disposer, facing, fit, flatDot, mk, place, pointer, prism, proj, put,
  register, rings, solid, tdone, tset, tval, tween, unproj,
} = HL;

const BIT = 4.7, LEN = 32 * BIT, PITCH = 16, DEEP = 11, H = 7, LIFT = 17, RESTBAR = 2, STAG = 45;
// [name, [bits, value] for each field from bit 31 down]
const WORDS = [
  ["add · R", [[7, 0], [5, 12], [5, 11], [3, 0], [5, 10], [7, 0x33]]], // add a0, a1, a2
  ["ld · I", [[12, 8], [5, 11], [3, 3], [5, 10], [7, 0x03]]], //          ld a0, 8(a1)
  ["sd · S", [[7, 0], [5, 10], [5, 11], [3, 3], [5, 8], [7, 0x23]]], //   sd a0, 8(a1)
  ["beq · B", [[7, 0], [5, 11], [5, 10], [3, 0], [5, 16], [7, 0x63]]], // beq a0, a1, 16
  ["lui · U", [[20, 0x12345], [5, 10], [7, 0x37]]], //                    lui a0, 0x12345
  ["jal · J", [[20, 0x01000], [5, 1], [7, 0x6f]]], //                     jal ra, 16
];
const N = WORDS.length, WIDE = (N - 1) * PITCH + DEEP;
const restLift = (i) => [1, 4, 9, 4, 1, 0][i], restOpen = (i) => (i === RESTBAR ? 0.55 : 0);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let gap = value;
  const C = Cam(45, 0.5, 1.54);
  fit(C, [[-9, -7, 0], [LEN + 9, WIDE + 7, -5], [LEN + 9, -7, 0], [-9, WIDE + 7, 0], [0, 0, H + LIFT]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-9, -7, LEN + 9, WIDE + 7, 9, 2.2);
  put(solid(g), prism(P, front, pr, pi, -5, 0));

  const bars = WORDS.map(([name, fields], i) => {
    const grp = mk("g", {}, g);
    let bit = 0;
    const parts = fields.map(([n, v], f) => {
      const el = solid(grp), x0 = bit * BIT;
      const dots = Array.from({ length: n }, (_, k) => {
        const one = Math.floor(v / 2 ** (n - 1 - k)) % 2 === 1;
        return { one, x: x0 + (k + 0.5) * BIT, el: flatDot(el.g, C, one ? 1.15 : 0.7, one ? "dot m" : "dot off") };
      });
      bit += n;
      return { el, x0, x1: bit * BIT, dots, off: f - (fields.length - 1) / 2 };
    });
    return { name, parts, y: i * PITCH, z: tween(restLift(i)), o: tween(restOpen(i)), key: "" };
  });

  function draw(b, now) {
    const z = Math.max(0, tval(b.z, now)), o = tval(b.o, now) * gap, key = z + "," + o;
    if (key === b.key) return;
    b.key = key;
    for (const p of b.parts) {
      const dx = p.off * o, [ring, inner] = rings(p.x0 + dx + 0.35, b.y, p.x1 + dx - 0.35, b.y + DEEP, 2, 0.9);
      put(p.el, prism(P, front, ring, inner, z, z + H));
      for (const d of p.dots) place(d.el, P(d.x + dx, b.y + DEEP / 2, z + H));
    }
  }
  const B = register(stage, (_dt, now) => {
    bars.forEach((b) => draw(b, now));
    return bars.some((b) => !tdone(b.z, now) || !tdone(b.o, now));
  });
  bag.add(B.unregister);

  let act = -1;
  /** The bits of one bar are bright: the chosen one's, or the rest bar's. Only a chosen bar has a bright edge. */
  function light() {
    const lit = act < 0 ? RESTBAR : act;
    bars.forEach((b, i) => b.parts.forEach((p) => {
      p.el.sil.classList.toggle("hi", i === act);
      for (const d of p.dots) if (d.one) d.el.classList.toggle("m", i !== lit);
    }));
  }
  function choose(a) {
    if (a === act) return;
    const now = performance.now(), from = a < 0 ? act : a;
    act = a;
    bars.forEach((b, i) => {
      const far = Math.abs(i - a), wait = Math.abs(i - from) * STAG;
      tset(b.z, a < 0 ? restLift(i) : far === 0 ? LIFT : far === 1 ? 4 : 0, now, wait);
      tset(b.o, a < 0 ? restOpen(i) : far === 0 ? 1 : 0, now, wait);
    });
    light();
    read.textContent = a < 0 ? "rest" : bars[a].name;
    B.wake();
  }

  /** The bar whose top, where it rests, has its middle nearest the pointer; -1 off the tray. */
  function hit([sx, sy]) {
    let best = -1, near = PITCH * 0.75;
    bars.forEach((b, i) => {
      const [x, y] = unproj(C, sx, sy, H + restLift(i)), d = Math.abs(y - b.y - DEEP / 2);
      if (x === clamp(x, -9, LEN + 9) && d < near) { near = d; best = i; }
    });
    return best;
  }
  light();
  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(-1) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { gap = v; B.wake(); }, destroy: bag.dispose };
}

const figure = {
  name: "word",
  means: "Six instruction formats, 32 bits each: the one under the pointer rises and comes apart into its fields.",
  rules: [1, 2, 5, 10],
  range: [1.5, 4, 6.5],
  mount,
};

export default figure;
