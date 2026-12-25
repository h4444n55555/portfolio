import { WALKERS, type Leg, type Point, type Walker } from "./walkers-data";

/** Pieces per figure, in the order scripts/build-walkers.py numbers them. */
export const PIECES = 9;
const ARM = 0;
const FAR = 1; // foot, shin, thigh
const BODY = 4;
const HEAD = 5;
const NEAR = 6; // foot, shin, thigh

/** Floats per bone: cos, sin, pivot x, pivot y, new x, new y, two unused. */
export const BONE = 8;
export const BONES = WALKERS.length * PIECES;

/** Ground covered per second, in plate pixels. Every figure keeps this pace. */
export const PACE = 150;

const STRIDE = 0.86;
/** The share of a step the foot spends on the ground. */
const STANCE = 0.6;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

const put = (out: Float32Array, bone: number, turn: number, pivot: Point, x: number, y: number) => {
  const o = bone * BONE;
  out[o] = Math.cos(turn);
  out[o + 1] = Math.sin(turn);
  out[o + 2] = pivot[0];
  out[o + 3] = pivot[1];
  out[o + 4] = x;
  out[o + 5] = y;
};

/** How far the heel is lifted, in radians, through one step. */
const heelLift = (p: number) => 0.68 * smooth(0.34, 0.66, p) * (1 - smooth(0.62, 0.98, p));

/**
 * One leg. The foot is placed first: flat and carried back with the ground,
 * then rolled up onto the toe, then swung through. The knee is solved from
 * where the hip and ankle end up, so a planted foot never slides. Both feet use
 * the near foot's artwork (`flat`), the one drawn standing.
 */
const leg = (out: Float32Array, first: number, l: Leg, flat: Leg, w: Walker, phase: number, hipX: number, hipY: number) => {
  const [hip, knee, ankle] = l;
  const stride = w.stride * STRIDE;
  const travel = stride * STANCE;
  const reach = flat[3][0] - flat[2][0];
  const flatPitch = angle(flat[2], flat[3]);

  const centre = w.near[0][0] + reach - travel * 0.06;
  let toeX: number;
  let toeY = flat[3][1];
  if (phase < STANCE) {
    toeX = centre + travel * (0.5 - phase / STANCE);
  } else {
    const t = (phase - STANCE) / (1 - STANCE);
    // Leaves and meets the ground at the ground's own speed, so nothing snaps.
    const slope = -(1 - STANCE) / STANCE;
    const t2 = t * t;
    const t3 = t2 * t;
    const across = -0.5 * (2 * t3 - 3 * t2 + 1) + 0.5 * (3 * t2 - 2 * t3) + slope * (t3 - 2 * t2 + t) + slope * (t3 - t2);
    toeX = centre + travel * across;
    toeY -= Math.sin(Math.PI * t) ** 2 * stride * 0.05;
  }

  const pitch = flatPitch + heelLift(phase);
  const foot = length(flat[2], flat[3]);
  let ankleX = toeX - Math.cos(pitch) * foot;
  let ankleY = toeY - Math.sin(pitch) * foot;

  const l1 = length(hip, knee);
  const l2 = length(knee, ankle);
  const far = Math.hypot(ankleX - hipX, ankleY - hipY);
  // A leg nearing full stretch slows into it. A hard stop would pop the knee.
  const full = (l1 + l2) * 0.997;
  const give = 16;
  const eased = far > full - give ? full - give * Math.exp(-(far - full + give) / give) : far;
  const d = Math.max(eased, Math.abs(l1 - l2) + 2);
  if (d !== far) {
    ankleX = hipX + ((ankleX - hipX) * d) / far;
    ankleY = hipY + ((ankleY - hipY) * d) / far;
  }
  const toAnkle = Math.atan2(ankleY - hipY, ankleX - hipX);
  const bend = Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1));
  // Knees point the way the figure faces.
  const thigh = toAnkle - bend;
  const kneeX = hipX + Math.cos(thigh) * l1;
  const kneeY = hipY + Math.sin(thigh) * l1;
  const shin = Math.atan2(ankleY - kneeY, ankleX - kneeX);

  put(out, first, pitch - flatPitch, flat[2], ankleX, ankleY);
  put(out, first + 1, shin - angle(knee, ankle), knee, kneeX, kneeY);
  put(out, first + 2, thigh - angle(hip, knee), hip, hipX, hipY);
};

/** Poses every figure for a distance walked. */
export const pose = (out: Float32Array, walked: number) => {
  WALKERS.forEach((w, i) => {
    const base = i * PIECES;
    const cycle = walked / (w.stride * STRIDE) + i * 0.37;
    const near = cycle - Math.floor(cycle);
    const far = (near + 0.5) % 1;
    const beat = Math.cos(near * Math.PI * 4);
    const swing = Math.cos(near * Math.PI * 2);

    // Highest as the legs pass, lowest with both feet down.
    const drop = (0.5 + 0.5 * beat) * w.stride * 0.014 + 5;
    const hip = w.near[0];
    const lean = 0.005 * Math.sin(near * Math.PI * 4 + 0.6);
    put(out, base + BODY, lean, hip, hip[0], hip[1] + drop);

    const carry = (p: Point): [number, number] => {
      const c = Math.cos(lean);
      const s = Math.sin(lean);
      const x = p[0] - hip[0];
      const y = p[1] - hip[1];
      return [hip[0] + x * c - y * s, hip[1] + drop + x * s + y * c];
    };

    const [neckX, neckY] = carry(w.neck);
    put(out, base + HEAD, lean * 0.4, w.neck, neckX, neckY);

    // The far arm swings with the near leg.
    const [armX, armY] = carry(w.shoulder);
    put(out, base + ARM, (-swing * w.armSwing * Math.PI) / 180, w.shoulder, armX, armY);

    leg(out, base + FAR, w.far, w.near, w, far, w.far[0][0], w.far[0][1] + drop);
    leg(out, base + NEAR, w.near, w.near, w, near, w.near[0][0], w.near[0][1] + drop);
  });
};
