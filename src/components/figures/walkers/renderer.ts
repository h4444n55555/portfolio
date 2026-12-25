import { BONE, BONES, pose } from "./gait";
import { PLATE, RUNS, WALKERS } from "./walkers-data";

const VERTEX = `#version 300 es
precision highp float;
uniform vec4 uBone[${BONES * 2}];
uniform vec2 uView;     // canvas size, css px
uniform vec3 uPlate;    // plate left, plate top, css px per plate px
uniform vec3 uPointer;  // plate px, strength
uniform float uEnter;   // 0 noise, 1 assembled
uniform float uTime;
in vec2 aCorner;
in vec2 aTile;
in float aBone;
out vec2 vUv;
out float vShow;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  float r1 = hash(aTile + aBone);
  float r2 = hash(aTile.yx + 17.0 + aBone);
  float r3 = hash(aTile * 1.7 + 5.0);

  vec2 centre = (aTile + 0.5) * ${PLATE.tile}.0;
  // A hair larger than its cell, so neighbouring tiles leave no seam.
  vec2 at = centre + aCorner * ${PLATE.tile / 2 + 0.2};
  vUv = at / vec2(${PLATE.width}.0, ${PLATE.height}.0);

  int b = int(aBone) * 2;
  vec4 turn = uBone[b];
  vec2 to = uBone[b + 1].xy;
  mat2 rot = mat2(turn.x, turn.y, -turn.y, turn.x);
  vec2 home = to + rot * (centre - turn.zw);
  vec2 corner = rot * (at - centre);

  // Entrance: every tile starts as noise and settles, left to right.
  float e = clamp((uEnter * 1.9 - (centre.x / ${PLATE.width}.0) * 0.5 - r3 * 0.4), 0.0, 1.0);
  e = 1.0 - pow(1.0 - e, 3.0);
  float a = r1 * 6.2832;
  vec2 noise = vec2(cos(a), sin(a) - 0.45) * (90.0 + 620.0 * r2);
  noise += 14.0 * vec2(sin(uTime * 9.0 + r1 * 40.0), cos(uTime * 8.0 + r2 * 40.0));
  home += noise * (1.0 - e);
  vShow = smoothstep(0.0, 0.25, e + (r2 - 0.75) * step(e, 0.999));

  // The pointer pushes the ink aside.
  vec2 off = home - uPointer.xy;
  float near = 1.0 - smoothstep(0.0, 150.0, length(off));
  home += normalize(off + 0.001) * near * near * uPointer.z * (18.0 + 46.0 * r2);

  vec2 px = uPlate.xy + (home + corner) * uPlate.z;
  gl_Position = vec4(px.x / uView.x * 2.0 - 1.0, 1.0 - px.y / uView.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision mediump float;
uniform sampler2D uTexture;
uniform vec3 uPaper;
in vec2 vUv;
in float vShow;
out vec4 colour;
void main() {
  vec4 t = texture(uTexture, vUv);
  float a = t.a * vShow;
  if (a < 0.01) discard;
  // Fully laid down the silhouette is paper; mid-flight only the ink shows.
  float ink = 1.0 - t.r;
  a *= mix(ink, 1.0, step(0.999, vShow));
  colour = vec4(mix(vec3(0.0), uPaper, t.r) * a, a);
}`;

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error("no shader");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? "shader");
  return shader;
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
  time: number;
  enter: number;
  /** Pointer in plate pixels, with a strength from 0 to 1. */
  pointer: readonly [number, number, number];
  look: ArrayLike<number>;
};

export type Placement = { width: number; height: number; left: number; top: number; scale: number };

/**
 * Draws the walking plate. Each figure is a jointed paper puppet: the artwork
 * is diced into small tiles, each tile belongs to a bone, and the graphics card
 * moves them. Throws when WebGL2 isn't there, and the caller keeps the still.
 */
export const createWalkers = (canvas: HTMLCanvasElement, image: HTMLImageElement, paper: readonly [number, number, number]) => {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) throw new Error("no webgl2");

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? "link");
  gl.useProgram(program);

  const tiles = unpackTiles();
  const count = tiles.length / 3;

  const corners = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, corners);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aCorner = gl.getAttribLocation(program, "aCorner");
  gl.enableVertexAttribArray(aCorner);
  gl.vertexAttribPointer(aCorner, 2, gl.FLOAT, false, 0, 0);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, tiles, gl.STATIC_DRAW);
  const aTile = gl.getAttribLocation(program, "aTile");
  const aBone = gl.getAttribLocation(program, "aBone");
  gl.enableVertexAttribArray(aTile);
  gl.vertexAttribPointer(aTile, 2, gl.FLOAT, false, 12, 0);
  gl.vertexAttribDivisor(aTile, 1);
  gl.enableVertexAttribArray(aBone);
  gl.vertexAttribPointer(aBone, 1, gl.FLOAT, false, 12, 8);
  gl.vertexAttribDivisor(aBone, 1);

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    bone: uniform("uBone"),
    view: uniform("uView"),
    plate: uniform("uPlate"),
    pointer: uniform("uPointer"),
    enter: uniform("uEnter"),
    time: uniform("uTime"),
  };
  gl.uniform3f(uniform("uPaper"), paper[0], paper[1], paper[2]);

  const bones = new Float32Array(BONES * BONE);

  return {
    place(p: Placement) {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(p.width * ratio);
      canvas.height = Math.round(p.height * ratio);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(at.view, p.width, p.height);
      gl.uniform3f(at.plate, p.left, p.top, p.scale);
    },
    draw(f: Frame) {
      pose(bones, f.walked, f.look);
      gl.uniform4fv(at.bone, bones);
      gl.uniform3f(at.pointer, f.pointer[0], f.pointer[1], f.pointer[2]);
      gl.uniform1f(at.enter, f.enter);
      gl.uniform1f(at.time, f.time);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
    },
    destroy() {
      // The context itself is left alone: React remounts onto the same canvas
      // in development, and a lost context can't be asked for again.
      gl.deleteBuffer(corners);
      gl.deleteBuffer(buffer);
      gl.deleteTexture(texture);
      gl.deleteProgram(program);
    },
  };
};

export const FIGURE_COUNT = WALKERS.length;
