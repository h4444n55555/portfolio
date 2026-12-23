import HL from "./kernel";

/**
 * Maze: a walled maze on a plinth, with a way in at the left corner and a way
 * out at the right, a small round robot and a goal pad. The pointer puts the
 * pad down; the robot works out the way there and takes it one action at a
 * time, as a navigation agent does: forward, turn left, turn right, stop. The
 * read-out names the action, and the trip (robot, way, pad) is the bright line. The slider is the length of one action, in ms.
 */
const {
  Cam, circ, clamp, disposer, facing, fillet, fit, flatDot, mk, open, place, pointer, poly, prism, proj, put,
  rad, reducedMotion, register, ringAt, rings, seg, solid, tdone, tset, tval, tween, unproj,
} = HL;

const N = 8, CELL = 16.2, EXT = N * CELL, PB = 5, TH = 2.4, WH = 4.6, M = 2 * N + 1;
const HOME = { x: 0, y: N - 1, dir: 0 }, GOAL = [N - 1, 0], SEED = 7, LOOPS = 2;
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];
const mid = (c) => (c + 0.5) * CELL;

// The plan is a grid of M × M: odd rows and columns are cells, even ones the walls and posts between them.
const WALL = (() => {
  const w = Array.from({ length: M }, () => Array(M).fill(true));
  let s = SEED;
  const pick = (n) => { s = (s * 16807) % 2147483647; return s % n; };
  // carve: walk to an unvisited neighbour until there is none, then back up
  const path = [[0, N - 1]];
  w[1][M - 2] = false;
  while (path.length) {
    const [x, y] = path[path.length - 1];
    const to = DIRS.filter(([dx, dy]) => (w[2 * (x + dx) + 1] || [])[2 * (y + dy) + 1]);
    if (!to.length) { path.pop(); continue; }
    const [dx, dy] = to[pick(to.length)];
    w[2 * x + 1 + dx][2 * y + 1 + dy] = false;
    w[2 * (x + dx) + 1][2 * (y + dy) + 1] = false;
    path.push([x + dx, y + dy]);
  }
  // a few second ways round, then the way in and the way out
  for (let k = 0; k < LOOPS;) {
    const i = 1 + pick(M - 2), j = 1 + pick(M - 2);
    if ((i + j) % 2 && w[i][j]) { w[i][j] = false; k++; }
  }
  w[0][M - 2] = false;
  w[M - 1][1] = false;
  return w;
})();
const isWall = (i, j) => i >= 0 && j >= 0 && i < M && j < M && WALL[i][j]
  // a post stands only where a wall meets it
  && (i % 2 === 1 || j % 2 === 1 || DIRS.some(([a, b]) => (WALL[i + a] || [])[j + b]));
/** Where line k of the plan lies in the world. */
const line = (k) => Math.floor(k / 2) * CELL + (k % 2 ? TH / 2 : -TH / 2);

/** The outline of all the walls together, as closed loops with rounded corners: one shape, so no seam shows where walls meet. */
function loops() {
  const next = new Map(), key = (p) => p[0] + p[1] * 99;
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    if (!isWall(i, j)) continue;
    if (!isWall(i, j - 1)) next.set(key([i, j]), [i + 1, j]);
    if (!isWall(i + 1, j)) next.set(key([i + 1, j]), [i + 1, j + 1]);
    if (!isWall(i, j + 1)) next.set(key([i + 1, j + 1]), [i, j + 1]);
    if (!isWall(i - 1, j)) next.set(key([i, j + 1]), [i, j]);
  }
  const out = [];
  while (next.size) {
    const loop = [];
    for (let k = next.keys().next().value; next.has(k);) { const p = next.get(k); next.delete(k); loop.push(p); k = key(p); }
    const n = loop.length;
    const turns = loop.filter((p, i) => { const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n]; return !(a[0] === b[0] || a[1] === b[1]); });
    out.push(fillet(turns.map((p) => p.map(line)), turns.map(() => 1.1), 3));
  }
  return out;
}

/** The cells from one to another, the first left out: the shortest way. */
function route(x, y, gx, gy) {
  const from = new Map([[x + y * N, -1]]), queue = [[x, y]];
  for (const [cx, cy] of queue) for (const [dx, dy] of DIRS) {
    const nx = cx + dx, ny = cy + dy;
    if (nx < 0 || ny < 0 || nx >= N || ny >= N || WALL[2 * cx + 1 + dx][2 * cy + 1 + dy] || from.has(nx + ny * N)) continue;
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
  const C = Cam(45, 0.5, 1.5), E = 7;
  fit(C, [[-E, -E, WH], [EXT + E, EXT + E, -PB], [EXT + E, -E, 0], [-E, EXT + E, 0]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);
  const [pr, pi] = rings(-E, -E, EXT + E, EXT + E, 9, 2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));

  // the way still to go, then the goal: both flat on the floor, so under everything that stands
  const way = mk("path", { class: "nf dash hi" }, g);
  const pad = [5.9, 3.5].map((r) => ({ ring: circ(r, 40), el: mk("path", { class: "hi" }, g) }));
  const eye = flatDot(g, C, 0.9, "dot");

  // the walls' near faces, back to front, and last their tops: nothing stands higher, so nothing covers those
  const stand = mk("g", {}, g), faces = [];
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    if (!isWall(i, j)) continue;
    const x0 = line(i), x1 = line(i + 1), y0 = line(j), y1 = line(j + 1);
    if (!isWall(i, j + 1)) faces.push({ a: [x0, y1], b: [x1, y1], end: !isWall(i - 1, j) });
    if (!isWall(i + 1, j)) faces.push({ a: [x1, y0], b: [x1, y1], end: !isWall(i, j - 1) });
  }
  for (const f of faces) f.key = (f.a[0] + f.a[1] + f.b[0] + f.b[1]) / 2;
  faces.sort((p, q) => p.key - q.key);
  for (const f of faces) {
    const a = P(...f.a, 0), b = P(...f.b, 0), up = P(...f.a, WH);
    f.g = mk("g", {}, stand);
    mk("path", { class: "fo", d: poly([a, b, P(...f.b, WH), up]) }, f.g);
    mk("path", { class: "nf", d: seg(a, b) + (f.end ? seg(a, up) : "") }, f.g);
  }
  mk("path", { class: "sil", d: loops().map((l) => poly(l.map(([x, y]) => P(x, y, WH)))).join("") }, g);

  // the robot: a low round body, its lid, and an eye at the front
  const bot = mk("g", {}, stand), hub = solid(bot), see = flatDot(bot, C, 1, "dot");
  hub.sil.classList.add("hi");
  const body = circ(4.9, 32), lid = circ(3.9, 32);
  const at = (ring, x, y) => ring.map((q) => ({ ...q, u: q.u + x, v: q.v + y }));
  const X = tween(mid(HOME.x)), Y = tween(mid(HOME.y)), A = tween(HOME.dir * 90);
  let cell = [HOME.x, HOME.y], dir = HOME.dir, goal = GOAL, over = false, going = false, busy = 0, before = null, drawn = "";

  function draw(now) {
    const x = tval(X, now), y = tval(Y, now), a = rad(tval(A, now)), key = [x, y, a, goal, cell].join();
    if (key === drawn) return;
    drawn = key;
    put(hub, prism(P, front, at(body, x, y), at(lid, x, y), 0.4, 4.6));
    place(see, P(x + Math.cos(a) * 2.6, y + Math.sin(a) * 2.6, 4.6));
    way.setAttribute("d", open([[x, y], ...route(...cell, ...goal).map((q) => q.map(mid))].map((q) => P(q[0], q[1], 0))));
    pad.forEach((r) => r.el.setAttribute("d", poly(ringAt(P, at(r.ring, mid(goal[0]), mid(goal[1])), 0))));
    place(eye, P(mid(goal[0]), mid(goal[1]), 0));
    // the robot is painted between the walls it has passed and the ones still in front of it
    const f = faces.find((q) => q.key > x + y + 0.5), to = f ? f.g : null;
    if (to !== before) { before = to; stand.insertBefore(bot, to); }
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
      const q = unproj(C, p[0], p[1], 0).map((v) => v / CELL);
      if (Math.min(...q) < -0.5 || Math.max(...q) > N + 0.5) aim(GOAL, false);
      else aim(q.map((v) => clamp(Math.floor(v), 0, N - 1)), true);
    },
    leave: () => aim(GOAL, false),
  }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { step = v; }, destroy: bag.dispose };
}

const figure = {
  name: "maze",
  means: "A robot finds its way through the maze to wherever you point, one action at a time.",
  rules: [1, 5, 6, 10],
  range: [260, 150, 80],
  mount,
};

export default figure;
