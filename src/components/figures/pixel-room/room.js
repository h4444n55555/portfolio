// Pixel room: Hans at the desk, seen from behind. The page's white background is the wall.
// draw(canvas, { cols, hour, t, rain, fade, shade }) paints a cols x 150 pixel grid; the
// 240-pixel-wide scene sits in the middle and the floor runs on to both edges.
export const H = 150, SCENE = 240;
const FLOOR = 128;
let W = 0, OX = 0, col, glow, wall;
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x, y) => (B4[(y & 3) * 4 + (x & 3)] + .5) / 16;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const mix = (a, b, t) => a + (b - a) * t;
const mixc = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a, n) => ((a % n) + n) % n;
const cache = {};
const rgb = (c) => typeof c !== "string" ? c : cache[c] || (cache[c] = [1, 3, 5].map((i) => parseInt(c.substr(i, 2), 16)));

// --- raster (scene coordinates) ---
let em = 0;
function px(x, y, c) {
  x = Math.round(x) + OX; y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  c = rgb(c); const i = y * W + x;
  col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; glow[i] = em; wall[i] = 0;
}
const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
function oval(cx, cy, rx, ry, c) {
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++)
    if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(x, y, c);
}
function limb(p, r0, r1, c) {
  const n = p.length - 1;
  for (let s = 0; s < n; s++) for (let k = 0; k <= 24; k++) {
    const t = k / 24, r = mix(r0, r1, (s + t) / n);
    oval(mix(p[s][0], p[s + 1][0], t), mix(p[s][1], p[s + 1][1], t), r, r, c);
  }
}
function poly(p, c) {
  const ys = p.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) {
    const xs = [];
    p.forEach((a, i) => { const b = p[(i + 1) % p.length], yy = y + .5; if ((a[1] <= yy) !== (b[1] <= yy)) xs.push(a[0] + (yy - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); });
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]); x < Math.round(xs[i + 1]); x++) px(x, y, c);
  }
}
const sprite = (rows, x, y, map) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (map[r[i]]) px(x + i, y + j, map[r[i]]); });
// darken what is already there (contact shadows on the floor)
function shadow(cx, cy, rx, ry, k) {
  for (let y = Math.ceil(cy - ry); y <= cy + ry; y++) for (let x = Math.ceil(cx - rx); x <= cx + rx; x++) {
    const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2, X = Math.round(x) + OX;
    if (d > 1 || X < 0 || X >= W || y < FLOOR || y >= H || (d > .55 && bayer(X, y) < (d - .55) * 2)) continue;
    const i = (y * W + X) * 3; col[i] *= k; col[i + 1] *= k; col[i + 2] *= k;
  }
}
const GLYPH = { l: "4 4 4 4 7", o: "7 5 5 5 7", s: "7 4 7 1 7", e: "7 4 6 4 7", p: "7 5 7 4 4", c: "7 4 4 4 7", h: "5 5 7 5 5", t: "7 2 2 2 2", r: "7 5 6 5 5", a: "7 5 7 5 5", i: "2 2 2 2 2", n: "7 5 5 5 5", y: "5 5 7 2 2", x: "5 5 2 5 5", ".": "0 0 0 0 2", 0: "7 5 5 5 7", 1: "2 6 2 2 7", 2: "7 1 7 4 7", 3: "7 1 7 1 7", 4: "5 5 7 1 1", 5: "7 4 7 1 7", 6: "7 4 7 5 7", 7: "7 1 1 1 1", 8: "7 5 7 5 7", 9: "7 5 7 1 7" };
function text(s, x, y, c) { for (const ch of s) { const g = GLYPH[ch]; if (g) g.split(" ").forEach((r, j) => { for (let i = 0; i < 3; i++) if (+r >> (2 - i) & 1) px(x + i, y + j, c); }); x += ch === "." ? 3 : 4; } }

// --- time of day: hour, sky top, sky bottom, light on things, daylight ---
const DAY = [
  [0, "#0b1030", "#3a4a88", [.50, .51, .70], 0], [4.5, "#0d1336", "#465391", [.51, .52, .70], 0],
  [5.6, "#2c3a72", "#d98a7c", [.66, .60, .70], .25], [6.6, "#6f9bd0", "#ffc78e", [.90, .82, .78], .6],
  [8.5, "#6fb4e8", "#cfeaf5", [1, .99, .97], 1], [15.5, "#62a9e4", "#d3ecf4", [1, .99, .97], 1],
  [17, "#6c97cf", "#ffd59a", [1, .92, .80], .8], [18, "#5a4f93", "#ff8f5e", [.86, .70, .68], .4],
  [19, "#25265c", "#a4567c", [.62, .56, .70], .1], [20.5, "#0e1436", "#414f8c", [.51, .52, .70], 0], [24, "#0b1030", "#3a4a88", [.50, .51, .70], 0],
];
function daylight(h) {
  let i = 0; while (DAY[i + 1][0] < h) i++;
  const a = DAY[i], b = DAY[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  return { top: mixc(rgb(a[1]), rgb(b[1]), t), bot: mixc(rgb(a[2]), rgb(b[2]), t), amb: mixc(a[3], b[3], t), day: mix(a[4], b[4], t) };
}

// --- the hills outside ---
function hills(x0, y0, x1, y1, o, sky, t) {
  em = 1;
  const w = x1 - x0, h = y1 - y0, hr = o.hour, up = hr > 5.5 && hr < 18.8;
  const f = up ? (hr - 5.5) / 13.3 : mod(hr - 18.8, 24) / 10.7;
  const sx = x0 + w * (.07 + .86 * f), sy = y0 + h * (.62 - .46 * Math.sin(Math.PI * f));
  const lit = (c) => { const k = .24 + .76 * sky.day, q = rgb(c), n = [q[0] * k * .6, q[1] * k * .65, q[2] * k + 14]; return mixc(mixc(n, [q[0] * k, q[1] * k, q[2] * k], sky.day), sky.bot, .10); };
  const L = [["#a9c4d4", .74, .10, .045, 0], ["#7fa6b4", .60, .09, .06, 2], ["#5d9180", .48, .08, .075, 4.4], ["#3f7355", .34, .06, .10, 1]].map((l) => [lit(l[0]), ...l.slice(1)]);
  const overcast = mixc([50, 60, 98], [176, 187, 198], sky.day);
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
    let c = mixc(sky.top, sky.bot, Math.floor(clamp((y - y0) / (h * .6)) * 8 + bayer(x, y)) / 8);
    const d = Math.hypot(x - sx, y - sy), u = x - x0, r = (y1 - y) / h;
    if (o.rain) c = mixc(c, overcast, .8);
    else {
      if (sky.day < .3 && hash(x, y) > .982 && hash(x + 3, y) + Math.sin(t * 1.4 + x) * .35 > .3) c = [226, 232, 255];
      if (up) { if (d < 4.6) c = [255, 246, 205]; else if (d < 10 && bayer(x, y) < (10 - d) / 10) c = mixc(c, [255, 236, 180], .55); }
      else if (d < 4.6 && Math.hypot(x - sx - 2.2, y - sy + 1.4) >= 3.7) c = [244, 243, 224];
    }
    for (let k = 0; k < 4; k++) {
      const cx = x0 - 20 + mod(hash(k, 7) * (w + 40) + t * (.5 + k * .2), w + 40), cy = y0 + 6 + 5 * k;
      const e = Math.min(((x - cx) / 12) ** 2 + ((y - cy) / 2.2) ** 2, ((x - cx + 3) / 5) ** 2 + ((y - cy + 2) / 2.6) ** 2);
      if (e < 1) c = mixc(c, mixc([64, 72, 116], o.rain ? [214, 220, 226] : [255, 255, 255], sky.day), e < .6 || bayer(x, y) < .5 ? .8 : 0);
    }
    for (let k = 0; k < 4; k++) {
      const [lc, base, amp, fr, ph] = L[k], top = base + amp * Math.sin(u * fr + ph) + amp * .45 * Math.sin(u * fr * 2.7 + ph * 2) + (k === 3 ? hash(u >> 1) * .03 : 0);
      if (r < top) { const mist = clamp(1 - (top - r) / .16); c = mist < .5 && bayer(x, y) < (.5 - mist) && k < 3 ? mixc(lc, sky.bot, .28) : mist > .82 ? mixc(lc, [255, 255, 255], .10 * sky.day + .03) : lc; if (o.rain) c = mixc(c, overcast, .26 - k * .06); }
    }
    if (sky.day < .4 && r < .62 && r > .1 && hash(x, y * 3) > .975) c = [255, 206, 120];
    if (o.rain && hash(x, 5) > .45 && mod(y - Math.floor(t * 46) - Math.floor(hash(x) * 60), 26) < 4) c = mixc(c, [222, 233, 246], .55);
    px(x, y, c);
  }
  em = 0;
}

// --- what is on the screens ---
const BG = "#141a2b", GRID = "#26304a", PINK = "#ff8fa3", ORG = "#ffb35c", BLU = "#6fb7ff", GRN = "#7fe0a0", TXT = "#c6d0ea";
function training(x, y, w, h, t) { // loss curves, a confusion matrix, an epoch bar
  const run = .3 + .7 * ((t % 40) / 40), ep = 1 + Math.floor(run * 40);
  em = 1; rect(x, y, w, h, BG); rect(x, y, w, 7, "#1f2740"); text("loss", x + 2, y + 1, TXT); text("epoch " + ep, x + 23, y + 1, "#8f9cc0");
  const cw = 31, ch = h - 14; for (let i = 0; i < 4; i++) rect(x + 3, y + 9 + Math.round(i * (ch - 1) / 3), cw, 1, GRID); rect(x + 3, y + 9, 1, ch, "#46527a");
  for (const [c, lo, n] of [[ORG, .06, .05], [BLU, .20, .09]]) {
    let last = null;
    for (let i = 0; i < Math.max(2, cw * run); i++) {
      const u = i / cw, v = lo + (.95 - lo) * Math.exp(-u * 4.2) + (hash(i, lo * 99) - .5) * n * (1.2 - u), yy = Math.round(y + 8 + ch - v * ch);
      for (let q = Math.min(last ?? yy, yy); q <= Math.max(last ?? yy, yy); q++) px(x + 3 + i, q, c); last = yy;
    }
  }
  rect(x + 3, y + h - 3, w - 6, 1, GRID); rect(x + 3, y + h - 3, Math.max(1, Math.round((w - 6) * ((t * .5) % 1))), 1, GRN); em = 0;
}
function editor(x, y, w, h, typed, t) { // train.py scrolls as Hans types; a confusion matrix sharpens beside it
  em = 1; rect(x, y, w, h, "#1a1f33"); rect(x, y, w, 7, "#111626"); rect(x, y, 33, 7, "#1a1f33"); text("train.py", x + 2, y + 1, TXT); rect(x, y + 7, 5, h - 7, "#161b2d");
  const rows = Math.floor((h - 9) / 2), first = Math.floor(typed / 14);
  for (let r = 0; r < rows; r++) {
    const n = first + r, blank = hash(n, 4) > .86, yy = y + 9 + r * 2; px(x + 2, yy, "#4a567c"); if (blank) continue;
    const ind = [0, 3, 3, 6, 6][Math.floor(hash(n, 1) * 5)], len = 10 + hash(n, 2) * (w - (r > rows - 9 ? 44 : 24) - ind), end = r === rows - 1 ? Math.min(len, typed % 14 * len / 12) : len; let i = 0, k = 0;
    while (i < end) { const l = 2 + Math.floor(hash(n, k + 9) * 7); rect(x + 7 + ind + i, yy, Math.min(l, Math.ceil(end - i)), 1, k === 0 && hash(n, 3) > .5 ? PINK : [TXT, BLU, GRN, ORG, TXT][Math.floor(hash(n, k + 30) * 5)]); i += l + 1; k++; }
    if (r === rows - 1) rect(x + 8 + ind + Math.round(end), yy - 1, 1, 2, "#ffffff");
  }
  const run = .3 + .7 * ((t % 40) / 40); rect(x + w - 19, y + h - 18, 19, 18, "#10172a"); rect(x + w - 19, y + h - 18, 1, 18, "#2c3654"); rect(x + w - 19, y + h - 18, 19, 1, "#2c3654");
  for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) { const v = a === b ? .3 + .65 * run : clamp(.6 - .5 * run) * hash(a, b + 3); rect(x + w - 17 + b * 3, y + h - 16 + a * 3, 2, 2, mixc([32, 42, 74], [126, 214, 255], v)); }
  em = 0;
}
function embedding(x, y, w, h, t) { // points sorting themselves into clusters
  em = 1; rect(x, y, w, h, "#10172a"); const s = ease(((t % 40) / 40) * 1.6);
  for (let i = 0; i < 60; i++) {
    const g = i % 4, a = hash(i, 1) * 6.28, r = Math.sqrt(hash(i, 2)), cx = [.24, .72, .34, .80][g], cy = [.28, .26, .76, .72][g];
    px(x + 1 + (w - 3) * mix(hash(i, 5), cx + Math.cos(a) * r * .15, s), y + 1 + (h - 3) * mix(hash(i, 6), cy + Math.sin(a) * r * .18, s), [ORG, BLU, GRN, PINK][g]);
  }
  em = 0;
}

// --- things ---
function curtain(x, y, w, h, t) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = mod(i + Math.round(Math.sin(j * .06 + t * .8) * .8), 4); px(x + i, y + j, k === 0 ? "#a9503f" : k === 2 ? "#d98a74" : "#c96f5a"); }
  rect(x, y + h - 2, w, 1, "#a9503f");
}
function books(x, y, w, seed) {
  const cs = ["#b5533c", "#2f62e0", "#e0b04c", "#4c7a5a", "#d9cfb8", "#6b4a7a", "#31343f"]; let i = 0, k = 0;
  while (i < w - 2) { const bw = 2 + Math.floor(hash(seed, k) * 3), bh = 8 + Math.floor(hash(seed + 3, k) * 5), c = rgb(cs[Math.floor(hash(seed + 5, k) * 7)]); rect(x + i, y - bh, Math.min(bw, w - i), bh, c); rect(x + i, y - bh + 2, Math.min(bw, w - i), 1, mixc(c, [255, 255, 255], .4)); i += bw; k++; }
}
function plant(x, y, t, s) {
  for (let k = 0; k < 11; k++) { const a = -Math.PI * (.06 + .88 * k / 10), l = (13 + hash(k) * 9) * s, sw = Math.sin(t * .9 + k) * .6; limb([[x, y - 8 * s], [x + Math.cos(a) * l * .6 + sw, y - 8 * s + Math.sin(a) * l * .85], [x + Math.cos(a) * l + sw, y - 8 * s + Math.sin(a) * l * .8]], 1.7 * Math.min(s, 1.3), .6, k % 3 ? k % 2 ? "#3f7d52" : "#5b9c63" : "#2f6344"); }
  poly([[x - 6 * s, y - 9 * s], [x + 6 * s, y - 9 * s], [x + 4 * s, y], [x - 4 * s, y]], "#c4714b"); rect(Math.round(x - 6 * s), Math.round(y - 10 * s), Math.round(12 * s), 2, "#d98a63");
}
function lamp(x, y, on) {
  rect(x - 5, y - 2, 11, 2, "#2c2f38"); limb([[x, y - 2], [x + 5, y - 15], [x - 6, y - 28]], .9, .9, "#2c2f38");
  poly([[x - 7, y - 33], [x - 2, y - 33], [x - 3, y - 22], [x - 16, y - 22]], "#d9a13b"); rect(x - 7, y - 33, 5, 1, "#efc068");
  if (on) { em = 1; rect(x - 15, y - 22, 12, 2, "#fff3c4"); em = 0; }
}
function mug(x, y) {
  x = Math.round(x); y = Math.round(y); rect(x + 7, y - 5, 2, 4, "#b9b09e"); px(x + 7, y - 4, "#f1ece0"); px(x + 7, y - 3, "#f1ece0");
  rect(x, y - 7, 7, 7, "#f1ece0"); rect(x + 5, y - 7, 2, 7, "#cfc7b6"); rect(x, y - 7, 7, 1, "#4a2c1c"); rect(x + 2, y - 4, 2, 2, "#2f62e0"); rect(x, y - 1, 7, 1, "#b9b09e");
}
function steam(x, y, t) {
  for (let k = 0; k < 2; k++) for (let i = 0; i < 10; i++) {
    if (hash(i + k * 9, Math.floor(t * 3)) < i / 15) continue;
    const X = Math.round(x + k * 3 + Math.sin(i * .7 - t * 2.6 + k * 2) * 1.2) + OX, Y = Math.round(y - i); if (X < 0 || Y < 0 || X >= W) continue;
    const p = (Y * W + X) * 3, c = [col[p], col[p + 1], col[p + 2]], pale = c[0] + c[1] + c[2] > 600; em = 1; px(X - OX, Y, mixc(c, pale ? [150, 156, 176] : [255, 255, 255], .6)); em = 0;
  }
}
const CAT = { c: "#e2d8c8", d: "#4b4047", w: "#b9ad9c" };
const SIT = ["..d...d.......", "..dd.dd.......", ".ddddddd......", ".dcddddd......", ".ddddddd......", "..ddcdd.......", "...cccc.......", "..cccccc......", ".cccccccc.....", ".ccccccccc....", ".cccccccccc...", ".ccccccccccc..", ".cccccccccccc.", ".cccccccccccc.", ".ccwccccwcccc.", ".ccwcccwccccc.", ".ccwcccwcccccc", "..ccccwcccccc."];
function cat(x, y, t) {
  const rows = SIT.slice(); if (t % 7 < .3) rows[0] = ".d.....d......"; sprite(rows, x, y - 18, CAT);
  const s = Math.sin(t * 1.3) * 3; for (let i = 0; i < 13; i++) { const X = x + 11 + Math.sin(i / 11 * 2.4) * (3 + s * i / 14); rect(Math.round(X), y - 1 + i, 2, 1, CAT.d); }
}

// --- the PC: glass-sided case turned to show the water loop, RAM, pump and GPU ---
const hue = (h, l = 1) => { h = mod(h, 1) * 6; const f = (n) => { const k = mod(n + h, 6); return clamp(Math.min(k, 4 - k), 0, 1); }; return [f(5), f(3), f(1)].map((v) => (255 - v * 215) * l); };
// A fan behind mesh: a faint rim with two lit specks chasing each other round it.
function fan(cx, cy, rx, ry, t, h, spin) {
  const n = Math.ceil((rx + ry) * 5);
  for (let a = 0; a < n; a++) px(cx + Math.cos(a / n * 6.283) * rx, cy + Math.sin(a / n * 6.283) * ry, hue(h, .34));
  for (let k = 0; k < 2; k++) for (let q = 0; q < 2; q++) { const a = t * spin + k * Math.PI - q * .38; px(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, hue(h, q ? .7 : 1)); }
}
function pc(t) {
  const x0 = 41, x1 = 87, y0 = 103, y1 = 142, h = .64 + .16 * Math.sin(t * .22); // lights drift together from cyan through blue to pink
 
  shadow(60, 143, 33, 3.4, .62);
  rect(44, 142, 6, 2, "#0d0f14"); rect(78, 142, 6, 2, "#0d0f14"); rect(31, 139, 4, 2, "#0d0f14");
  poly([[30, 99], [76, 99], [x1, y0], [x0, y0]], "#343945"); for (let i = 0; i < 9; i++) limb([[38 + i * 4.4, 100], [42 + i * 4.4, 102]], .4, .4, "#15181f"); // vented top
  poly([[30, 99], [x0, y0], [x0, y1], [30, 138]], "#171a22"); for (let i = 0; i < 12; i++) px(30 + i, 99 + i * .36, "#6a7285");
  em = 1; for (let k = 0; k < 3; k++) fan(35.5, 107.5 + k * 11.8, 3.2, 4.4, t, h + k * .06, 4.4); em = 0; // front intake fans
  rect(x0, y0, x1 - x0, y1 - y0, "#1d2029");
  em = 1; rect(x0 + 2, y0 + 2, x1 - x0 - 4, y1 - y0 - 4, "#111522");
  // lit back wall and motherboard
  for (let y = y0 + 2; y < y1 - 2; y++) for (let x = x0 + 2; x < x1 - 2; x++) { const d = Math.hypot((x - 64) / 24, (y - 114) / 17); if (bayer(x, y) < (1 - d) * .8) px(x, y, mixc([17, 21, 34], hue(h + x * .006), .22)); }
  rect(52, 109, 30, 13, "#1c2233"); for (let i = 0; i < 6; i++) rect(62 + (i * 7) % 17, 110 + i * 2, 3, 1, "#2f3a57"); rect(77, 110, 5, 10, "#3b4256"); for (let i = 0; i < 5; i++) rect(77, 110 + i * 2, 5, 1, "#566078");
  // radiator along the top, three fans lit from the side
  rect(43, 105, 42, 3, "#2b303d"); for (let i = 0; i < 42; i++) if (i % 14 !== 13) px(43 + i, 107, hue(h + i * .006)); for (let i = 0; i < 21; i++) px(43 + i * 2, 105, "#4a5164");
  // memory: four sticks, light running along the tops
  for (let k = 0; k < 4; k++) { rect(54 + k * 2, 110, 1, 9, "#59627a"); for (let j = 0; j < 4; j++) px(54 + k * 2, 110 + j, hue(h + .12 + k * .05 - j * .03)); }
  // reservoir with rising bubbles
  const cool = hue(h + .1), cool2 = mixc(cool, [255, 255, 255], .45);
  rect(45, 109, 5, 21, "#707a90"); rect(46, 111, 3, 17, cool); rect(46, 111, 1, 17, cool2); for (let k = 0; k < 3; k++) px(47 + k % 2, 127 - mod(t * 5 + k * 5.6, 16), "#ffffff"); rect(45, 109, 5, 2, "#c3cbdb"); rect(45, 128, 5, 3, "#c3cbdb");
  // bent tubes, coolant moving through them
  const tube = (p) => { let n = 0; for (let s = 0; s < p.length - 1; s++) { const [a, b] = p[s], [c, d] = p[s + 1], m = Math.max(Math.abs(c - a), Math.abs(d - b)); for (let i = 0; i < m; i++, n++) px(a + (c - a) * i / m, b + (d - b) * i / m, mod(n - Math.floor(t * 9), 7) < 2 ? "#ffffff" : n % 2 ? cool : cool2); } };
  tube([[50, 120], [69, 120], [69, 118]]); tube([[74, 114], [75, 114], [75, 107]]);
  // pump head on the CPU, with a small temperature screen
  oval(69, 114, 4.6, 4.6, "#0a0d14"); for (let a = 0; a < 40; a++) px(69 + Math.cos(a / 40 * 6.283) * 4.6, 114 + Math.sin(a / 40 * 6.283) * 4.6, hue(h + Math.abs(mod(a / 40 - t * .3, 1) - .5) * .5)); rect(67, 113, 4, 1, "#ffffff"); rect(67, 115, 1 + Math.floor(2 + 1.4 * Math.sin(t)), 1, "#8fe4ff");
  // graphics card, lying flat in its slot: backplate on top, lit logo along the edge, fans facing down
  rect(52, 122, 33, 1, "#dfe4ee"); rect(52, 123, 33, 9, "#2b303d"); rect(52, 123, 33, 1, "#454c5e"); rect(52, 124, 7, 7, "#a9b1c2"); poly([[59, 124], [62, 124], [59, 131]], "#a9b1c2"); rect(80, 124, 4, 7, "#a9b1c2"); poly([[80, 124], [80, 131], [77, 131]], "#a9b1c2"); rect(84, 121, 1, 13, "#dfe4ee");
  const beat = .5 + .5 * Math.sin(t * 1.6), green = mixc([104, 214, 0], [160, 255, 40], beat);
  rect(62, 124, 15, 7, mixc([22, 40, 20], [34, 66, 18], beat)); text("rtx", 64, 125, green);
  rect(53, 132, 31, 2, "#0b0e15"); for (let k = 0; k < 3; k++) { const c = 58 + k * 10; rect(c - 4, 132, 9, 1, "#1f2533"); for (let q = 0; q < 2; q++) px(c + Math.round(Math.cos(t * 5 + q * 3.1416 + k) * 4), 132, q ? "#6d7891" : "#aeb8ce"); }
  for (let i = 0; i < 17; i++) if (i % 2 === 0) px(61 + i, 134, mixc([17, 21, 34], green, .22 + .14 * beat)); // logo light catching the shelf below
  // power supply cover, light strip
  rect(43, 136, 42, 4, "#1a1e2a"); for (let i = 0; i < 42; i++) px(43 + i, 139, hue(h + .05 + i * .006)); rect(47, 137, 7, 1, "#5d6780");
  // glass: two soft reflections, bright edges
  for (let y = y0 + 2; y < y1 - 2; y++) for (const [o, w] of [[74, 3], [80, 1]]) for (let i = 0; i < w; i++) { const x = o + i - Math.round((y - y0) * .55), X = x + OX; if (X < 0 || X >= W) continue; const p = (y * W + X) * 3; px(x, y, mixc([col[p], col[p + 1], col[p + 2]], [255, 255, 255], .13)); }
  em = 0; rect(x0, y0, x1 - x0, 1, "#7b8498"); rect(x0, y0, 1, y1 - y0, "#596174"); for (const [x, y] of [[42, 104], [85, 104], [42, 140], [85, 140]]) px(x, y, "#c3cbdb");
  return hue(h + .1);
}

// --- Hans. Loop: type, reach for the mug, sip, put it back, type, look up. ---
function pose(t) {
  const p = t % 26, k = (a, b) => ease((p - a) / (b - a));
  return { reach: k(8.6, 9.6) - k(14.8, 15.8), lift: k(9.9, 11) - k(13.4, 14.5), held: p > 9.6 && p < 14.8, sip: p > 11 && p < 13.4, typing: p < 8.4 || (p > 16 && p < 22.5), look: k(22.8, 23.5) - k(25.2, 25.9), typed: Math.floor(t / 26) * 90 + Math.floor((Math.min(p, 8.4) + clamp(p - 16, 0, 6.5)) * 6) };
}
function hans(X, t, p) {
  const h0 = "#282831", h1 = "#40404e", h2 = "#17171d", SK = "#dba57a", SD = "#b97f58", HA = "#17151b", HL = "#3d3948", PH = "#ece7dd", PD = "#a9a6a0";
  const br = Math.sin(t * 1.7) > 0 ? 0 : 1, tap = p.typing ? Math.floor(t * 9) % 4 : 0;
  const hx = X + Math.round(p.look * 2 + p.lift * 2), hy = 67 + br + (p.sip ? 1 : 0) - Math.round(p.look * 2);
  const a = [X + 21, 93 - (tap === 1 ? 1 : 0)], b = [X + 39, 91], c = [X + 26, 74], q = [mix(a[0], b[0], p.reach), mix(a[1], b[1], p.reach)], hand = [mix(q[0], c[0], p.lift), mix(q[1], c[1], p.lift)];
  const mx = p.held ? hand[0] - 5 - p.lift * 3 : X + 35, my = p.held ? hand[1] + 3 : 94;
  // chair base, then arms, body, neck, head, hood, chair back
  limb([[X, 126], [X, 139]], 1.6, 1.6, "#343945"); limb([[X - 16, 143], [X, 138], [X + 16, 143]], 1.3, 1.3, "#343945"); limb([[X, 138], [X, 145]], 1.2, 1.2, "#343945"); for (const d of [-16, 0, 16]) oval(X + d, 146 - Math.abs(d) / 16, 2, 1.6, "#1d2027");
  oval(X - 21, 93 - (tap === 3 ? 1 : 0), 2.8, 2, SK); limb([[X - 15, 96 + br], [X - 23, 107], [X - 20, 96]], 4.8, 3.2, h0); limb([[X - 19, 99 + br], [X - 26, 107]], .5, .5, h1);
  if (!p.sip) { mug(mx, my); steam(mx + 1, my - 9, t); }
  const el = [mix(X + 23, X + 31, Math.max(p.reach, p.lift)), mix(107, 96, p.lift)];
  limb([[X + 15, 96 + br], el, [hand[0], hand[1] + 4]], 4.8, 3.2, h0); limb([[X + 19, 99 + br], [el[0] + 3, el[1]]], .5, .5, h1);
  oval(hand[0], hand[1] + 1, 2.9, 2.3, SK); rect(Math.round(hand[0]) - 2, Math.round(hand[1]) + 3, 5, 1, SD); if (p.sip) { mug(mx, my); steam(mx + 1, my - 9, t); oval(hand[0] + 2, hand[1] + 1, 2, 2.4, SK); }
  poly([[X - 9, 88 + br], [X + 9, 88 + br], [X + 17, 92 + br], [X + 20, 99 + br], [X + 17, 128], [X - 17, 128], [X - 20, 99 + br]], h0); poly([[X - 17, 92 + br], [X - 9, 88 + br], [X - 9, 89 + br], [X - 18, 94 + br]], h1);
  rect(X - 5, 74 + br, 11, 16, SK); rect(X - 5, 74 + br, 11, 5, SD); rect(X - 5, 74 + br, 2, 16, SD); rect(X + 4, 74 + br, 2, 16, SD); // neck
  oval(hx - 12, hy + 4, 2.2, 3, SK); oval(hx + 12, hy + 4, 2.2, 3, SK);
  oval(hx, hy - 1, 12.4, 12.6, HA); poly([[hx - 12, hy], [hx + 12, hy], [hx + 11, hy + 9], [hx + 8, hy + 13], [hx + 6, hy + 12], [hx + 4, hy + 16], [hx + 1, hy + 14], [hx - 2, hy + 17], [hx - 4, hy + 14], [hx - 7, hy + 14], [hx - 11, hy + 9]], HA);
  for (const [a1, b1, a2, b2] of [[-7, -9, -10, -1], [-3, -11, -5, -3], [3, -11, 6, -3], [8, -7, 10, 1], [-6, 3, -7, 10], [5, 4, 5, 11], [0, 1, -1, 11], [-1, -9, 0, -5]]) limb([[hx + a1, hy + b1], [hx + a2, hy + b2]], .5, .5, HL);
  limb([[hx - 13, hy + 1], [hx - 11, hy - 9], [hx - 5, hy - 13.5], [hx + 5, hy - 13.5], [hx + 11, hy - 9], [hx + 13, hy + 1]], 1.1, 1.1, PH); // headphones
  for (const s of [-1, 1]) { oval(hx + s * 13.5, hy + 4, 2.8, 5, PH); oval(hx + s * 11.8, hy + 4, 1, 4.4, PD); }
  em = 1; rect(hx - 14, hy + 10, 2, 2, "#dfe6f0"); rect(hx + 13, hy + 10, 2, 2, "#dfe6f0"); em = 0;
  poly([[X - 11, 90 + br], [X - 6, 86 + br], [X - 5, 89 + br], [X + 6, 89 + br], [X + 7, 86 + br], [X + 12, 90 + br], [X + 10, 100 + br], [X + 1, 106 + br], [X - 9, 100 + br]], h1); poly([[X - 6, 89 + br], [X + 7, 89 + br], [X + 4, 94 + br], [X - 3, 94 + br]], h2);
  poly([[X - 14, 107], [X + 14, 107], [X + 17, 112], [X + 15, 131], [X - 15, 131], [X - 17, 112]], "#566074"); rect(X - 13, 107, 26, 1, "#7a859b"); for (let y = 111; y < 128; y += 3) rect(X - 13, y, 26, 1, "#434b5c"); rect(X - 15, 131, 30, 2, "#343945");
  return [X, br];
}

export function draw(canvas, opt) {
  const o = Object.assign({ cols: SCENE, hour: 12, t: 0, rain: true, fade: false, shade: true }, opt), t = o.t;
  if (W !== o.cols || !col) { W = o.cols; col = new Uint8ClampedArray(W * H * 3); glow = new Uint8Array(W * H); wall = new Uint8Array(W * H); }
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  OX = Math.floor((W - SCENE) / 2); o.hour = mod(o.hour, 24);
  const sky = daylight(o.hour), p = pose(t); if (o.rain) sky.amb = sky.amb.map((v) => v * .93);
  const lampOn = sky.day < .62 || (o.rain && sky.day < .9), dim = 1 - .82 * sky.day, side = OX > 56;
  col.fill(255); glow.fill(0); wall.fill(1); em = 0;

  // floor and skirting board, right across the page
  const L = -OX, R = W - OX;
  for (let y = FLOOR; y < H; y++) for (let x = L; x < R; x++) {
    const row = y < 131 ? 0 : y < 135 ? 1 : y < 141 ? 2 : 3, first = [128, 131, 135, 141][row], seam = mod(x + row * 37, 74) === 0;
    let c = [[189, 141, 101], [196, 148, 107], [201, 153, 111], [206, 158, 116]][row]; if (hash(Math.floor((x + row * 37) / 74), row) > .5) c = c.map((v) => v * .965);
    if (y === first && row) c = [164, 118, 82]; else if (seam) c = [170, 124, 87]; else if (hash(Math.floor(x / 9), y) > .9) c = c.map((v) => v * .955); px(x, y, c); wall[y * W + x + OX] = 3;
  }
  for (let x = L; x < R; x++) { px(x, 121, "#dcd6cb"); for (let y = 122; y < 127; y++) px(x, y, y === 123 ? "#e9e4da" : "#f6f3ec"); px(x, 127, "#cfc7b9"); px(x, 128, "#8f6748"); for (let y = 121; y < 129; y++) wall[y * W + x + OX] = y < 128 ? 2 : 3; }

  // window, curtains, lights
  rect(60, 8, 120, 70, "#e6dfd2"); rect(61, 9, 118, 68, "#f7f3ea"); hills(64, 12, 176, 74, o, sky, t);
  for (const x of [100, 138]) { rect(x, 12, 2, 62, "#f7f3ea"); rect(x + 2, 12, 1, 62, "#d9d1c2"); } rect(56, 77, 128, 3, "#f0ebe0"); rect(56, 80, 128, 1, "#cbc2b2");
  curtain(48, 5, 15, 92, t); curtain(177, 5, 15, 92, t + 2); rect(43, 3, 154, 2, "#6b4a33"); for (const x of [41, 196]) rect(x, 2, 3, 4, "#8a6246");
  for (let i = 0; i < 15; i++) { const x = Math.round(50 + i * 10), y = Math.round(6 + Math.abs(Math.sin(i * .9)) * 3); px(x, y, "#6b4a33"); em = lampOn ? 1 : 0; rect(x, y + 1, 2, 2, lampOn ? (hash(i, Math.floor(t * .8)) > .2 ? "#ffd98a" : "#d39a52") : "#d8cba9"); em = 0; }

  // left wall: a neural net print. right wall: shelf, then notes
  rect(8, 14, 31, 39, "#2c2f38"); rect(10, 16, 27, 35, "#fbf8f1"); const net = [[15, [24, 32, 40]], [23, [20, 28, 36, 44]], [31, [27, 37]]];
  for (let k = 0; k < 2; k++) for (const a of net[k][1]) for (const b of net[k + 1][1]) for (let i = 0; i <= 8; i++) px(mix(net[k][0], net[k + 1][0], i / 8), mix(a, b, i / 8), "#c5cad6");
  net.forEach(([x, ys], k) => ys.forEach((y, j) => rect(x - 1, y - 1, 3, 3, Math.floor(t * 1.5) % 3 === k && hash(j, Math.floor(t * 1.5)) > .3 ? "#ff7a5c" : "#2f62e0")));
  books(200, 36, 22, 4); plant(230, 36, t, .55); rect(198, 36, 40, 2, "#8a5d3e"); rect(198, 38, 40, 1, "#6b4630"); rect(202, 39, 2, 3, "#6b4630"); rect(232, 39, 2, 3, "#6b4630");
  [[201, 47, "#f3d97a"], [213, 46, "#a9d3e4"], [225, 48, "#f0a99a"], [226, 59, "#bfe0b2"]].forEach(([x, y, c]) => { rect(x, y, 9, 9, c); rect(x + 2, y + 3, 5, 1, mixc(rgb(c), [60, 60, 70], .45)); rect(x + 2, y + 5, 3, 1, mixc(rgb(c), [60, 60, 70], .45)); });

  // wide screens get a floor plant and a low bookcase
  if (side) {
    shadow(-24, 138, 15, 3, .8); plant(-24, 139, t, 1.75);
    shadow(270, 137, 26, 3, .8); rect(248, 74, 44, 64, "#8a5d3e"); for (let k = 0; k < 3; k++) { rect(250, 77 + k * 20, 40, 17, "#5f402c"); books(251, 94 + k * 20, k === 1 ? 24 : 36, 50 + k * 7); } rect(278, 107, 9, 7, "#e0b04c"); rect(246, 72, 48, 3, "#a87148"); plant(258, 72, t, .7); rect(272, 62, 14, 10, "#2c2f38"); rect(274, 64, 10, 6, "#a9cfe0");
  }

  // rug, desk
  shadow(120, 137, 104, 4, .86); poly([[84, 139], [166, 139], [174, 148], [76, 148]], "#d9cbb0"); poly([[86, 140], [163, 140], [165, 142], [84, 142]], "#7f9fb5"); poly([[81, 145], [169, 145], [170, 147], [79, 147]], "#7f9fb5");
  rect(24, 95, 4, 45, "#6b4630"); rect(212, 95, 4, 45, "#6b4630");
  rect(172, 96, 38, 43, "#8a5a3a"); for (let k = 0; k < 3; k++) { rect(174, 98 + k * 13, 34, 11, "#a06d47"); rect(174, 98 + k * 13, 34, 1, "#b57d50"); rect(188, 102 + k * 13, 7, 1, "#e6cfa6"); }
  // two monitors on arms, laptop on a stand
  rect(120, 72, 12, 4, "#3a3f4b"); rect(124, 74, 5, 15, "#3a3f4b"); rect(116, 87, 21, 2, "#2c2f38");
  rect(66, 38, 60, 39, "#1b1d24"); rect(66, 38, 60, 1, "#3a3e4a"); training(68, 40, 56, 34, t); rect(128, 38, 56, 39, "#1b1d24"); rect(128, 38, 56, 1, "#3a3e4a"); editor(130, 40, 52, 34, p.typed, t);
  rect(126, 71, 7, 7, "#f3d97a"); rect(127, 73, 4, 1, "#a08d44");
  poly([[36, 78], [57, 78], [61, 89], [57, 89], [54, 81], [39, 81], [36, 89], [32, 89]], "#8f96a5"); rect(30, 56, 33, 21, "#aab0bd"); embedding(32, 58, 29, 17, t); rect(28, 77, 37, 2, "#c6cbd6"); rect(28, 79, 37, 1, "#7d8391");
  lamp(217, 89, lampOn); if (o.cat !== false) cat(186, 89, t);
  // desk top and what lies on it
  rect(18, 88, 204, 9, "#b57d50"); rect(18, 88, 204, 1, "#d6a070"); rect(18, 94, 204, 3, "#8a5a3a"); for (let i = 0; i < 24; i++) rect(20 + Math.floor(hash(i, 8) * 190), 90 + Math.floor(hash(i, 9) * 4), 7, 1, "#aa7348");
  { const s = Math.sin(t * 1.3) * 3; for (let i = 0; i < 9; i++) rect(Math.round(197 + Math.sin(i / 11 * 2.4) * (3 + s * i / 14)), 88 + i, 2, 1, CAT.d); }
  rect(68, 84, 15, 2, "#2f62e0"); rect(69, 86, 15, 2, "#e0b04c"); rect(67, 88, 17, 2, "#b5533c"); // books
  poly([[45, 90], [62, 90], [60, 94], [42, 94]], "#fbf8f1"); rect(47, 91, 11, 1, "#b8bcc8"); rect(46, 93, 8, 1, "#b8bcc8"); limb([[60, 93], [66, 91]], .5, .5, "#2f62e0"); // notes and pen
  rect(170, 82, 7, 8, "#4c7a5a"); rect(171, 78, 1, 4, "#e0b04c"); rect(173, 76, 1, 6, "#b5533c"); rect(175, 79, 1, 3, "#2f62e0"); // pen pot
  rect(94, 91, 40, 3, "#3a3f4b"); for (let i = 0; i < 19; i++) { px(95 + i * 2, 91, "#98a0b3"); px(96 + i * 2, 92, "#7b8397"); } rect(139, 91, 4, 3, "#ece7dd"); px(140, 91, "#a9a6a0");
  const rgbLight = pc(t).map((v) => v / 255);
  shadow(114, 144, 22, 4, .72); hans(114, t, p);

  // --- light, then the wall ---
  const lights = [[126, 62, 60, [.42, .52, .62], .5], [46, 66, 30, [.42, .52, .62], .35], [58, 128, 46, rgbLight, .55]]; if (lampOn) lights.push([206, 76, 66, [1, .74, .42], .62], [120, 6, 96, [1, .76, .46], .16]);
  const ctx = canvas.getContext("2d"), img = ctx.createImageData(W, H), D = img.data, lean = (12.5 - o.hour) * 7, sun = o.rain ? 0 : ease((sky.day - .35) / .5) * .16;
  for (let y = 0, i = 0; y < H; y++) for (let X = 0; X < W; X++, i++) {
    const x = X - OX, th = bayer(X, y); let r = col[i * 3], g = col[i * 3 + 1], b = col[i * 3 + 2];
    let glowR = 0, glowG = 0, glowB = 0;
    if (!glow[i]) for (const [lx, ly, rad, c, s] of lights) { let f = 1 - Math.hypot(x - lx, y - ly) / rad; if (f <= 0) continue; f = Math.floor(f * f * (3 - 2 * f) * 7 + th) / 7 * s * dim; glowR += c[0] * f; glowG += c[1] * f; glowB += c[2] * f; }
    if (wall[i] === 1) {
      if (o.shade) { // a soft pool of shade behind the desk that dissolves into the page
        const d = Math.hypot((x - 120) / 134, (y - 66) / 76), k = Math.floor(ease((1 - d) * 1.5) * 6 + th) / 6, n = (1 - sky.day) * .30 + .035;
        const tint = mixc([238, 232, 222], [148, 152, 196], 1 - sky.day); r = mix(255, tint[0], k * n / .335 * .62); g = mix(255, tint[1], k * n / .335 * .62); b = mix(255, tint[2], k * n / .335 * .62);
        r += glowR * 90; g += glowG * 70; b += glowB * 30;
      }
    } else if (!glow[i]) {
      let s = 0; if (sun && y > FLOOR) { const q = (y - FLOOR) / 22, c0 = 120 + lean * (.5 + q), u = x - c0, hw = 50 + q * 10; if (Math.abs(u) < hw && mod(u + hw, hw * 2 / 3) > 3) s = sun; }
      if (wall[i] !== 2) { r *= Math.min(sky.amb[0] + glowR + s * 1.3, 1.22); g *= Math.min(sky.amb[1] + glowG + s, 1.2); b *= Math.min(sky.amb[2] + glowB + s * .5, 1.18); }
      else { r *= mix(1, sky.amb[0], .4); g *= mix(1, sky.amb[1], .4); b *= mix(1, sky.amb[2], .4); }
    }
    let A = 255;
    if (o.fade && wall[i] >= 2) { const e = Math.min(X, W - 1 - X) / 46; if (e < 1 && ease(e) < th) A = 0; }
    const q = i * 4; D[q] = r; D[q + 1] = g; D[q + 2] = b; D[q + 3] = A;
  }
  ctx.putImageData(img, 0, 0);
}
