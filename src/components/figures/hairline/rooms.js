import HL from "./kernel";

/**
 * Rooms: a roofless floor with four partitions, a small round robot and a goal
 * pad. The pointer puts the pad down; the robot works out a way round the walls
 * and takes it one action at a time, the way a navigation agent does: forward,
 * turn left, turn right, stop. The read-out names the action being taken. On
 * leaving, the robot drives home. The slider is the length of one action, in ms.
 */
const {
  Cam, circ, clamp, facing, fit, flatDot, open, place, poly, prism, proj, put, rad, reducedMotion,
  ringAt, rings, run, solid, tdone, tset, tval, tween, unproj, disposer, mk, pointer, register,
} = HL;

const N = 6, CELL = 20, EXT = N * CELL, PB = 6, WH = 15, TH = 3.2;
const HOME = { x: 0, y: 4, dir: 3 }, GOAL = [4, 0];
// partitions, in cell edges: [x0, y0, x1, y1]; the gaps between them are the doors
const WALLS = [[0, 2, 3, 2], [4, 1, 4, 3], [1, 4, 4, 4], [5, 4, 5, 6]];
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const mid = (c) => (c + 0.5) * CELL;

/** Whether a partition stands between cell (x, y) and the next one in direction d. */
function blocked(x, y, d) {
  const [dx, dy] = DIRS[d], nx = x + dx, ny = y + dy;
  if (nx < 0 || ny < 0 || nx >= N || ny >= N) return true;
  return WALLS.some(([a, b, c, e]) => (dx
    ? a === c && a === Math.max(x, nx) && y >= b && y < e
    : b === e && b === Math.max(y, ny) && x >= a && x < c));
}

/** The cells from one to another, the first left out: the shortest way round. */
function route(x, y, gx, gy) {
  const from = new Map([[x + y * N, -1]]), queue = [[x, y]];
  for (const [cx, cy] of queue) for (let d = 0; d < 4; d++) {
    const nx = cx + DIRS[d][0], ny = cy + DIRS[d][1];
    if (blocked(cx, cy, d) || from.has(nx + ny * N)) continue;
    from.set(nx + ny * N, cx + cy * N);
    queue.push([nx, ny]);
  }
  const out = [];
  for (let k = gx + gy * N; k !== x + y * N; k = from.get(k)) out.unshift([k % N, Math.floor(k / N)]);
  return out;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let step = value;
  const C = Cam(45, 0.5, 1.66);
  fit(C, [[-5, -5, WH], [EXT + 5, EXT + 5, -PB], [EXT + 5, -5, 0], [-5, EXT + 5, 0]], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-5, -5, EXT + 5, EXT + 5, 11, 2.2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));

  // the way still to go, then the goal: both flat on the floor, so under everything that stands
  const way = mk("path", { class: "nf dash sil" }, g);
  const pad = [9.4, 5.6].map((r) => ({ ring: circ(r, 40), el: mk("path", { class: "hi" }, g) }));
  const eye = flatDot(g, C, 1.1, "dot");

  const walls = WALLS.map(([a, b, c, e]) => {
    const flat = b === e, t = TH / 2, s = 2.4;
    const box = flat ? [a * CELL + s, b * CELL - t, c * CELL - s, b * CELL + t] : [a * CELL - t, b * CELL + s, a * CELL + t, e * CELL - s];
    const el = solid(g), [ring, inner] = rings(...box, 1.6, 0.8);
    put(el, prism(P, front, ring, inner, 0, WH));
    return { box, g: el.g, depth: box[0] + box[1] + box[2] + box[3] };
  }).sort((p, q) => p.depth - q.depth);
  walls.forEach((w) => g.appendChild(w.g));

  // the robot: a round body, a bumper line, a turret set back, and an eye at the front
  const bot = mk("g", {}, g), hub = solid(bot), belt = mk("path", { class: "nf lo" }, bot), cap = solid(bot);
  const see = flatDot(bot, C, 1, "dot m");
  const body = circ(7, 40), lid = circ(5.9, 40), tur = circ(3, 24), tip = circ(2.2, 24);
  const at = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));

  const X = tween(mid(HOME.x)), Y = tween(mid(HOME.y)), A = tween(HOME.dir * 90);
  let cell = [HOME.x, HOME.y], dir = HOME.dir, goal = GOAL, over = false, going = false, busy = 0, order = "", drawn = "";

  function draw(now) {
    const x = tval(X, now), y = tval(Y, now), a = rad(tval(A, now)), key = [x, y, a, goal, cell].join();
    if (key === drawn) return;
    drawn = key;
    const c = Math.cos(a), s = Math.sin(a);
    put(hub, prism(P, front, at(body, x, y), at(lid, x, y), 1, 7));
    belt.setAttribute("d", open(ringAt(P, run(at(body, x, y), front), 3.4)));
    put(cap, prism(P, front, at(tur, x - c * 2, y - s * 2), at(tip, x - c * 2, y - s * 2), 7, 10));
    place(see, P(x + c * 3.9, y + s * 3.9, 7));
    way.setAttribute("d", open([[x, y], ...route(...cell, ...goal).map((q) => q.map(mid))].map((q) => P(q[0], q[1], 0))));
    pad.forEach((r) => r.el.setAttribute("d", poly(ringAt(P, at(r.ring, mid(goal[0]), mid(goal[1])), 0))));
    place(eye, P(mid(goal[0]), mid(goal[1]), 0));
    // the robot goes in front of each partition it has passed, and behind the rest
    const behind = walls.filter(({ box }) => box[2] - box[0] > box[3] - box[1] ? y > box[1] : x > box[0]);
    const far = walls.filter((w) => !behind.includes(w)), next = behind.concat(far);
    const o = next.map((w) => w.depth).join() + "|" + behind.length;
    if (o !== order) { order = o; behind.forEach((w) => g.appendChild(w.g)); g.appendChild(bot); far.forEach((w) => g.appendChild(w.g)); }
  }

  /** Takes the next action towards where it is wanted; false once it is there. */
  function act(now) {
    const [tx, ty] = over ? goal : [HOME.x, HOME.y], next = route(...cell, tx, ty)[0];
    const want = next ? DIRS.findIndex(([dx, dy]) => dx === next[0] - cell[0] && dy === next[1] - cell[1]) : over ? dir : HOME.dir;
    const turn = (want - dir + 4) % 4;
    if (!next && !turn) { if (over) read.textContent = "stop"; return false; }
    for (const tw of [X, Y, A]) if (tdone(tw, now)) tw.dur = step * 1.5;
    if (turn) {
      const by = turn === 3 ? -1 : 1;
      dir = (dir + by + 4) % 4;
      tset(A, A.to + by * 90, now, 0);
    } else { cell = next; tset(X, mid(next[0]), now, 0); tset(Y, mid(next[1]), now, 0); }
    if (over) read.textContent = turn ? (turn === 3 ? "turn left" : "turn right") : "forward";
    busy = now + step;
    return true;
  }

  const B = register(stage, (_dt, now) => {
    while (going && (reducedMotion() || now >= busy)) going = act(now);
    draw(now);
    return going || ![X, Y, A].every((tw) => tdone(tw, now));
  });
  bag.add(B.unregister);

  function aim(to, on) {
    if (on === over && to[0] === goal[0] && to[1] === goal[1]) return;
    goal = to; over = on; going = true; drawn = "";
    if (!on) read.textContent = "rest";
    B.wake();
  }
  bag.add(pointer(stage, {
    move: (p) => {
      const [x, y] = unproj(C, p[0], p[1], 0).map((v) => v / CELL);
      if (Math.min(x, y) < -0.5 || Math.max(x, y) > N + 0.5) aim(GOAL, false);
      else aim([x, y].map((v) => clamp(Math.floor(v), 0, N - 1)), true);
    },
    leave: () => aim(GOAL, false),
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { step = v; }, destroy: bag.dispose };
}

const figure = {
  name: "rooms",
  means: "A robot finds its way round the walls to wherever you point, one action at a time.",
  rules: [1, 5, 6, 10],
  range: [560, 340, 180],
  mount,
};

export default figure;
