import { BONE, BONES, pose } from "./gait";
import { PLATE, RUNS } from "./walkers-data";

/** Dots across the plate, before rounding a dot to whole screen pixels. */
const ACROSS = 560;

/** First pass: the jointed figures in soft grey, one texel to a dot. */
const POSE_VERTEX = `#version 300 es
precision highp float;
uniform vec4 uBone[${BONES * 2}];
uniform vec2 uSheet;    // what the dot grid covers, plate px
in vec2 aCorner;
in vec2 aTile;
in float aBone;
out vec2 vUv;
flat out float vFar;
void main() {
  vec2 at = (aTile + 0.5) * ${PLATE.tile}.0 + aCorner * ${PLATE.tile / 2 + 0.6};
  vUv = at / vec2(${PLATE.width}.0, ${PLATE.height}.0);
  int b = int(aBone) * 2;
  vec4 turn = uBone[b];
  mat2 rot = mat2(turn.x, turn.y, -turn.y, turn.x);
  vec2 px = uBone[b + 1].xy + rot * (at - turn.zw);
  int piece = int(aBone) % 9;
  vFar = piece <= 3 ? 1.0 : 0.0;
  gl_Position = vec4(px / uSheet * 2.0 - 1.0, 0.0, 1.0);
}`;

const POSE_FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D uTexture;
in vec2 vUv;
flat in float vFar;
out vec4 colour;
void main() {
  vec4 t = texture(uTexture, vUv);
  // Limbs on the far side sit a shade darker, so crossing legs read apart.
  float dark = mix(1.0 - t.r, 1.0 - t.r * 0.72, vFar);
  colour = vec4(vec3(dark) * t.a, t.a);
}`;

/**
 * Second pass: which dots are down. A dot needs a clear reason to change, a bit
 * more grey to appear than to stay, or the shading would fizz as figures move.
 */
const SETTLE_VERTEX = `#version 300 es
in vec2 aCorner;
void main() { gl_Position = vec4(aCorner, 0.0, 1.0); }`;

const SETTLE_FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTone;
uniform sampler2D uBefore;
out vec4 colour;
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  ivec2 cell = ivec2(gl_FragCoord.xy);
  vec4 tone = texelFetch(uTone, cell, 0);
  float keep = texelFetch(uBefore, cell, 0).r > 0.5 ? 1.0 : -1.0;
  float grey = tone.r / max(tone.a, 0.01);
  bool ink = tone.a > 0.5 - 0.15 * keep && grey > min(bayer4(vec2(cell)) * 0.92 + 0.06 - 0.09 * keep, 0.94);
  colour = vec4(ink ? 1.0 : 0.0, 0.0, 0.0, 1.0);
}`;

/** Third pass: one square per dot, always on the same grid. */
const DOT_VERTEX = `#version 300 es
precision highp float;
uniform sampler2D uDots;
uniform vec2 uView;     // canvas size, css px
uniform vec3 uPlate;    // plate left, plate top, css px per plate px
uniform vec3 uPointer;  // plate px, strength
uniform float uEnter;   // 0 noise, 1 assembled
uniform int uCols;
uniform float uDot;     // plate px
in vec2 aCorner;
out float vShow;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 cell = vec2(gl_InstanceID % uCols, gl_InstanceID / uCols);
  if (texelFetch(uDots, ivec2(cell), 0).r < 0.5) {
    vShow = 0.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  float r1 = hash(cell);
  float r2 = hash(cell.yx + 17.0);
  float r3 = hash(cell * 1.7 + 5.0);
  vec2 home = (cell + 0.5) * uDot;

  // Entrance: every dot starts as noise and settles, left to right.
  float e = clamp(uEnter * 1.9 - (cell.x / float(uCols)) * 0.5 - r3 * 0.4, 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  float a = r1 * 6.2832;
  home += vec2(cos(a), sin(a) - 0.45) * (60.0 + 420.0 * r2) * (1.0 - e);
  vShow = smoothstep(0.0, 0.3, e);

  // The pointer nudges the ink aside.
  vec2 off = home - uPointer.xy;
  float near = 1.0 - smoothstep(0.0, 120.0, length(off));
  home += normalize(off + 0.001) * near * near * uPointer.z * (8.0 + 22.0 * r2);

  vec2 px = uPlate.xy + (home + aCorner * uDot * 0.5) * uPlate.z;
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}`;

const DOT_FRAGMENT = `#version 300 es
precision mediump float;
in float vShow;
out vec4 colour;
void main() { colour = vec4(0.0, 0.0, 0.0, vShow); }`;

const link = (gl: WebGL2RenderingContext, vertex: string, fragment: string) => {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error("no shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
  return program;
};

/** Unpacks the tile runs into column, row, bone for each tile. */
const unpackTiles = () => {
  const raw = Uint8Array.from(atob(RUNS), (c) => c.charCodeAt(0));
  const runs = new Uint16Array(raw.buffer);
  const tiles: number[] = [];
  for (let i = 0; i < runs.length; i += 4) {
    for (let c = 0; c < runs[i + 3]; c++) tiles.push(runs[i + 2] + c, runs[i + 1], runs[i]);
  }
  return new Float32Array(tiles);
};

export type Frame = {
  walked: number;
  enter: number;
  /** Pointer in plate pixels, with a strength from 0 to 1. */
  pointer: readonly [number, number, number];
};

export type Placement = { width: number; height: number; left: number; top: number; scale: number };

/**
 * Draws the walking plate. The figures are posed as jointed
 * cut-outs in soft grey, far too small to look at. That is then printed as
 * halftone on a grid that never moves, which is what hides the joints: a limb
 * can turn, but a dot can only be there or not.
 *
 * Throws when WebGL2 isn't there, and the caller keeps the still.
 */
export const createWalkers = (canvas: HTMLCanvasElement, image: HTMLImageElement) => {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) throw new Error("no webgl2");

  const posing = link(gl, POSE_VERTEX, POSE_FRAGMENT);
  const settling = link(gl, SETTLE_VERTEX, SETTLE_FRAGMENT);
  const printing = link(gl, DOT_VERTEX, DOT_FRAGMENT);

  const tiles = unpackTiles();
  const count = tiles.length / 3;
  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const placed = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, placed);
  gl.bufferData(gl.ARRAY_BUFFER, tiles, gl.STATIC_DRAW);

  const attribute = (program: WebGLProgram, name: string, size: number, stride: number, offset: number, each: number) => {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(at, each);
  };
  const poseArray = gl.createVertexArray();
  gl.bindVertexArray(poseArray);
  attribute(posing, "aTile", 2, 12, 0, 1);
  attribute(posing, "aBone", 1, 12, 8, 1);
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  attribute(posing, "aCorner", 2, 0, 0, 0);
  const settleArray = gl.createVertexArray();
  gl.bindVertexArray(settleArray);
  attribute(settling, "aCorner", 2, 0, 0, 0);
  const dotArray = gl.createVertexArray();
  gl.bindVertexArray(dotArray);
  attribute(printing, "aCorner", 2, 0, 0, 0);

  const art = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, art);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  // Small off-screen sheets, one pixel to a dot.
  const sheet = () => {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const target = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, target };
  };
  const tone = sheet();
  let dots = sheet();
  let before = sheet();
  gl.useProgram(settling);
  gl.uniform1i(gl.getUniformLocation(settling, "uTone"), 0);
  gl.uniform1i(gl.getUniformLocation(settling, "uBefore"), 1);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const uBone = gl.getUniformLocation(posing, "uBone");
  const uView = gl.getUniformLocation(printing, "uView");
  const uPlate = gl.getUniformLocation(printing, "uPlate");
  const uPointer = gl.getUniformLocation(printing, "uPointer");
  const uEnter = gl.getUniformLocation(printing, "uEnter");
  const uCols = gl.getUniformLocation(printing, "uCols");
  const uDot = gl.getUniformLocation(printing, "uDot");
  const uSheet = gl.getUniformLocation(posing, "uSheet");
  let cols = 1;
  let rows = 1;
  const bones = new Float32Array(BONES * BONE);

  return {
    place(p: Placement) {
      const ratio = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(p.width * ratio);
      canvas.height = Math.round(p.height * ratio);
      // A dot is a whole number of screen pixels, on a whole pixel, so every
      // one is the same size and crisp.
      const wide = PLATE.width * p.scale * ratio;
      const size = Math.max(1, Math.round(wide / ACROSS));
      const dot = size / (p.scale * ratio);
      cols = Math.ceil(PLATE.width / dot);
      rows = Math.ceil(PLATE.height / dot);
      for (const s of [tone, dots, before]) {
        gl.bindTexture(gl.TEXTURE_2D, s.texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      }
      gl.useProgram(posing);
      gl.uniform2f(uSheet, cols * dot, rows * dot);
      gl.useProgram(printing);
      gl.uniform1i(uCols, cols);
      gl.uniform1f(uDot, dot);
      gl.uniform2f(uView, canvas.width / ratio, canvas.height / ratio);
      gl.uniform3f(uPlate, Math.round(p.left * ratio) / ratio, Math.round(p.top * ratio) / ratio, p.scale);
    },
    draw(f: Frame) {
      pose(bones, f.walked);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tone.target);
      gl.viewport(0, 0, cols, rows);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(posing);
      gl.uniform4fv(uBone, bones);
      gl.bindTexture(gl.TEXTURE_2D, art);
      gl.bindVertexArray(poseArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

      [dots, before] = [before, dots];
      gl.bindFramebuffer(gl.FRAMEBUFFER, dots.target);
      gl.useProgram(settling);
      gl.bindTexture(gl.TEXTURE_2D, tone.texture);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, before.texture);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindVertexArray(settleArray);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(printing);
      gl.uniform3f(uPointer, f.pointer[0], f.pointer[1], f.pointer[2]);
      gl.uniform1f(uEnter, f.enter);
      gl.bindTexture(gl.TEXTURE_2D, dots.texture);
      gl.bindVertexArray(dotArray);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, cols * rows);
    },
    destroy() {
      // The context itself is left alone: React remounts onto the same canvas
      // in development, and a lost context can't be asked for again.
      gl.deleteBuffer(corners);
      gl.deleteBuffer(placed);
      gl.deleteVertexArray(poseArray);
      gl.deleteVertexArray(dotArray);
      gl.deleteVertexArray(settleArray);
      for (const s of [tone, dots, before]) {
        gl.deleteFramebuffer(s.target);
        gl.deleteTexture(s.texture);
      }
      gl.deleteTexture(art);
      gl.deleteProgram(posing);
      gl.deleteProgram(settling);
      gl.deleteProgram(printing);
    },
  };
};
