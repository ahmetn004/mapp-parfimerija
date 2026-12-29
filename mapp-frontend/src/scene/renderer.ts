// The 3D scene on the home screen: the perfume bottle and two decant vials, drawn with plain
// WebGL (expo-gl). No 3D library: the shapes are simple solids of revolution. The bottle wears its
// own photo, the vials are calculated glass. Units: the radius of the bottle is 1; y = 0 is the floor.
import type { ExpoWebGLRenderingContext } from "expo-gl";
import {
  floorFragment,
  glassFragment,
  objectVertex,
  photoFragment,
  smokeFragment,
  smokeVertex,
  solidFragment,
  streamVertex,
} from "./shaders";

type GL = ExpoWebGLRenderingContext;
type Mesh = { vertices: WebGLBuffer; indices: WebGLBuffer; count: number };
type Program = {
  id: WebGLProgram;
  at: (name: string) => WebGLUniformLocation | null;
};
/** Radius, height and the normal (outward, up) of one ring; null starts a new surface. */
type Ring = [r: number, y: number, nr: number, ny: number] | null;

/** What the screen decides about a frame. Lengths are in points, like the layout. */
export type Frame = {
  /** Seconds since the scene appeared and since the last pour started. */
  time: number;
  pour: number;
  /** Turn by the finger, in radians. */
  spin: number;
  width: number;
  height: number;
  /** The free band between the hero texts where the bottles stand. */
  top: number;
  bottom: number;
};

const DISTANCE = 14;
// The camera and the bottle's measures come from the photo, so that the two match exactly.
const CAMERA_Y = 1.5;
const BOTTLE = { x: 0.78, z: 0, height: 1.497, cap: 0.892, gap: 0.013 };
/** `from`: when its part of the pour starts; `lead`: how the stream bends on its way there. */
const VIALS = [
  {
    x: -0.86,
    z: 0.1,
    r: 0.25,
    height: 1.62,
    cap: 0.92,
    label: [0.16, 1.45],
    small: 0,
    from: 0,
    lead: [0.12, 0.02, 0.55, 0.1],
  },
  {
    x: -1.56,
    z: 0.35,
    r: 0.25,
    height: 1.24,
    cap: 0.86,
    label: [0.14, 1.09],
    small: 1,
    from: 2.5,
    lead: [0.8, 0.1, 0.85, 1.0],
  },
];
/** When everything has come to rest: the frame shown with reduced motion. */
export const SETTLED = 60;
/** How far the cap of the perfume rises. */
const LIFT = 0.32;
const LABEL_TURN = 0;
const LABEL_HALF = 1.0;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 between two moments, easing in and out. */
const ramp = (from: number, to: number, x: number) => {
  const k = clamp((x - from) / (to - from));
  return k * k * (3 - 2 * k);
};
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 4);

/* ---------- Shapes ---------- */

const arc = (r: number, y: number, size: number, from: number, to: number, steps = 6): Ring[] =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [r + Math.cos(a) * size, y + Math.sin(a) * size, Math.cos(a), Math.sin(a)];
  });

/** Outline of a cylinder with rounded edges. */
const cylinder = (r: number, y0: number, y1: number, edge: number): Ring[] => [
  [0, y0, 0, -1],
  ...arc(r - edge, y0 + edge, edge, -Math.PI / 2, 0),
  ...arc(r - edge, y1 - edge, edge, 0, Math.PI / 2),
  [0, y1, 0, 1],
];

function lathe(outline: Ring[], sides = 64) {
  const v: number[] = [];
  const index: number[] = [];
  let previous = -1;
  for (const ring of outline) {
    if (!ring) {
      previous = -1;
      continue;
    }
    const start = v.length / 6;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const [r, y, nr, ny] = ring;
      v.push(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) * nr, ny, Math.cos(a) * nr);
    }
    if (previous >= 0)
      for (let i = 0; i < sides; i++)
        index.push(
          previous + i,
          previous + i + 1,
          start + i,
          previous + i + 1,
          start + i + 1,
          start + i,
        );
    previous = start;
  }
  return { v, index };
}

/** A flat grid; `place` turns its 0–1 coordinates into a position and a normal. */
function grid(cols: number, rows: number, place: (u: number, w: number) => number[]) {
  const v: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) v.push(...place(i / cols, j / rows));
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const a = j * (cols + 1) + i;
      index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
    }
  return { v, index };
}

/* ---------- WebGL ---------- */

function compile(gl: GL, vertex: string, fragment: string): Program {
  const id = gl.createProgram()!;
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw new Error(gl.getShaderInfoLog(shader) || "shader");
    gl.attachShader(id, shader);
  }
  gl.bindAttribLocation(id, 0, "aPos");
  gl.bindAttribLocation(id, 1, "aNormal");
  gl.linkProgram(id);
  if (!gl.getProgramParameter(id, gl.LINK_STATUS))
    throw new Error(gl.getProgramInfoLog(id) || "program");
  const found = new Map<string, WebGLUniformLocation | null>();
  return {
    id,
    at: (name) => {
      if (!found.has(name)) found.set(name, gl.getUniformLocation(id, name));
      return found.get(name)!;
    },
  };
}

/** Prepares everything once; the returned function draws one frame. Throws when WebGL fails. */
export function createScene(gl: GL, labels: unknown, photo: unknown) {
  const upload = ({ v, index }: { v: number[]; index: number[] }): Mesh => {
    const vertices = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const indices = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    return { vertices, indices, count: index.length };
  };

  // A program may not have a uniform (the compiler drops the unused ones). Browsers ignore such a
  // call, but expo-gl on phones would write the value over the uniform at location 0.
  const set = (p: Program, name: string, x: number, y?: number, z?: number, w?: number) => {
    const at = p.at(name);
    if (!at) return;
    if (y === undefined) gl.uniform1f(at, x);
    else if (z === undefined) gl.uniform2f(at, x, y);
    else if (w === undefined) gl.uniform3f(at, x, y, z);
    else gl.uniform4f(at, x, y, z, w);
  };
  const setInt = (p: Program, name: string, x: number) => {
    const at = p.at(name);
    if (at) gl.uniform1i(at, x);
  };
  const setList = (p: Program, name: string, list: Float32Array) => {
    const at = p.at(name);
    if (at) gl.uniform3fv(at, list);
  };

  const glass = compile(gl, objectVertex, glassFragment);
  const solid = compile(gl, objectVertex, solidFragment);
  const picture = compile(gl, objectVertex, photoFragment);
  const stream = compile(gl, streamVertex, solidFragment);
  const smoke = compile(gl, smokeVertex, smokeFragment);
  const floor = compile(gl, objectVertex, floorFragment);

  const body = upload(lathe(cylinder(1, 0, BOTTLE.height, 0.06), 96));
  const lid = upload(lathe(cylinder(1, 0, BOTTLE.cap, 0.045), 96));
  const pump = upload(
    lathe([...cylinder(0.19, 0, 0.24, 0.015), null, ...cylinder(0.165, 0.22, 0.785, 0.02)]),
  );
  const tubes = VIALS.map((v) => ({
    glass: upload(lathe(cylinder(v.r, 0, v.height, 0.03), 48)),
    lid: upload(lathe(cylinder(v.r * 1.01, 0, v.cap, 0.028), 48)),
  }));
  const neck = upload(lathe(cylinder(0.165, 0, 0.1, 0.015), 40));
  const ground = upload(grid(1, 1, (u, w) => [u * 16 - 8, 0, 6 - w * 13, 0, 1, 0]));
  const backdrop = upload(grid(56, 100, (u, w) => [u * 2 - 1, w * 2 - 1, 0, 0, 0, 1]));
  const flow = upload(grid(40, 10, (u, w) => [u, w * Math.PI * 2, 0, 0, 0, 1]));

  [labels, photo].forEach((image, unit) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image as HTMLImageElement);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  });

  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.enableVertexAttribArray(0);
  gl.enableVertexAttribArray(1);

  return function draw(f: Frame) {
    const W = gl.drawingBufferWidth;
    const H = gl.drawingBufferHeight;
    // The scene is 3.9 wide and 2.85 high, with a little space above for the caps when they lift.
    const scale = Math.min(f.width / 3.9, (f.bottom - f.top) / 2.85);
    const floorY = 1 - (2 * (f.bottom - scale * 0.16)) / f.height;
    const ky = (2 * scale * DISTANCE) / f.height;
    const proj = [
      (2 * scale * DISTANCE) / f.width,
      ky,
      floorY + (ky * CAMERA_Y) / DISTANCE,
      DISTANCE,
    ] as const;
    const camera = [-0.03, CAMERA_Y] as const;

    // The lights come up while the bottles turn into place; afterwards they sway slowly.
    const light = ramp(0.1, 1.9, f.time);
    const arrive = 1 - easeOut(f.time / 2.6);
    const calm = ramp(2.4, 4.5, f.time) * (f.time >= SETTLED ? 0 : 1);
    const sway = (speed: number, phase: number) => Math.sin(f.time * speed + phase) * calm;
    // Once the vials are closed they make a full turn every 13 seconds.
    const since = Math.max(0, f.pour - 8.6);

    // The photo shows one side of the bottle, so it turns left and right but never all the way.
    const twist = 0.75 * Math.tanh((sway(0.6, 0) * 0.3 - arrive * 1.6 + f.spin) / 0.75);
    const glint = f.time >= SETTLED ? 9 : -2.2 + ((f.time * 0.9) % 6.5);
    const lift = ramp(0.5, 1.4, f.pour) - ramp(5.8, 6.9, f.pour);
    const poured = VIALS.map((v) => ramp(v.from + 1.7, v.from + 3.1, f.pour));

    const place = (p: Program, x: number, y: number, z: number, yaw: number, mirror: number) => {
      set(p, "uProj", ...proj);
      set(p, "uCam", ...camera);
      set(p, "uPos", x, y, z);
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      set(p, "uYaw", cos, sin);
      set(p, "uMirror", mirror);
      // The reflection is the real object seen by a camera below the floor.
      const ex = camera[0] - x;
      const ez = DISTANCE - z;
      set(p, "uEye", cos * ex - sin * ez, CAMERA_Y * mirror - y, sin * ex + cos * ez);
    };
    const show = (m: Mesh) => {
      gl.bindBuffer(gl.ARRAY_BUFFER, m.vertices);
      gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
      gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.indices);
      gl.drawElements(gl.TRIANGLES, m.count, gl.UNSIGNED_SHORT, 0);
    };
    const begin = (p: Program) => {
      gl.useProgram(p.id);
      set(p, "uLight", light);
    };

    const objects = (mirror: number) => {
      begin(picture);
      setInt(picture, "uPhoto", 1);
      set(picture, "uGlint", glint);
      const part = (mesh: Mesh, kind: number, y: number, up: number, turn: number) => {
        // The mesh always faces the camera; the turn happens in the picture on it.
        place(picture, BOTTLE.x, y + up, BOTTLE.z, (camera[0] - BOTTLE.x) / DISTANCE, mirror);
        set(picture, "uPart", kind);
        set(picture, "uRise", y, up);
        set(picture, "uTwist", turn);
        show(mesh);
      };
      part(body, 0, 0, 0, twist);
      part(lid, 1, BOTTLE.height + BOTTLE.gap, lift * LIFT, twist + lift * 0.3);
      if (lift > 0.005) part(pump, 2, BOTTLE.height, 0, 0);

      begin(glass);
      setInt(glass, "uText", 0);

      const vial = VIALS.map((v, i) => {
        const slide = easeOut((f.time - 0.35 - i * 0.22) / 1.8);
        const open =
          ramp(v.from + 0.6, v.from + 1.5, f.pour) - ramp(v.from + 3.3, v.from + 4.4, f.pour);
        return {
          ...v,
          x: v.x - (1 - slide) * 2.2,
          yaw:
            -(1 - slide) * 5 +
            sway(0.7, 1.3 + i) * 0.2 +
            f.spin +
            (f.time >= SETTLED
              ? 0
              : (Math.floor(since / 13) + ramp(0.5 + i * 0.4, 4.6 + i * 0.4, since % 13)) *
                Math.PI *
                2),
          open,
          level: 0.11 + (v.height - 0.2) * poured[i],
        };
      });
      vial.forEach((v, i) => {
        place(glass, v.x, 0, v.z, v.yaw, mirror);
        set(glass, "uShape", v.r, v.r * 0.84, 0.1, v.level);
        set(glass, "uBody", v.height, 1.25);
        set(glass, "uLabel", LABEL_TURN, LABEL_HALF, v.label[0], v.label[1]);
        set(glass, "uSmall", v.small);
        show(tubes[i].glass);
      });

      begin(solid);
      vial.forEach((v, i) => {
        set(solid, "uKind", 0);
        // The cap goes up and then behind the vial, out of the way of the perfume.
        const up = Math.min(1, v.open * 1.6);
        const aside = clamp(v.open * 1.8 - 0.8);
        place(
          solid,
          v.x - aside * 0.16,
          v.height + 0.012 + up * 0.3,
          v.z - aside * 0.75,
          v.yaw,
          mirror,
        );
        show(tubes[i].lid);
        if (v.open > 0.01) {
          set(solid, "uKind", 1);
          place(solid, v.x, v.height - 0.005, v.z, v.yaw, mirror);
          show(neck);
        }
      });

      VIALS.forEach((v) => {
        const head = ramp(v.from + 1.35, v.from + 1.95, f.pour);
        const tail = ramp(v.from + 2.75, v.from + 3.25, f.pour);
        if (head <= 0.02 || tail >= 0.98) return;
        begin(stream);
        place(stream, 0, 0, 0, 0, mirror);
        set(stream, "uKind", 2);
        const top = BOTTLE.height + 0.24;
        setList(
          stream,
          "uCurve",
          new Float32Array([
            BOTTLE.x - 0.12,
            top,
            0,
            BOTTLE.x - 0.75,
            top + 0.04,
            v.lead[0],
            v.x + v.lead[1],
            top + v.lead[2],
            v.lead[3],
            v.x,
            v.height + 0.03,
            v.z,
          ]),
        );
        set(stream, "uFlow", tail, head, f.time);
        show(flow);
      });
    };

    gl.viewport(0, 0, W, H);
    gl.clearColor(0.039, 0.035, 0.031, 1);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.depthMask(false);
    begin(smoke);
    set(smoke, "uSmoke", f.time, floorY, f.width / f.height, 0.3);
    show(backdrop);

    gl.depthMask(true);
    objects(-1);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.depthMask(false);
    begin(floor);
    place(floor, 0, 0, 0, 0, 1);
    setList(
      floor,
      "uSpots",
      new Float32Array([BOTTLE.x, BOTTLE.z, 1, ...VIALS.flatMap((v) => [v.x, v.z, v.r])]),
    );
    show(ground);
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    objects(1);
    gl.flush();
    gl.endFrameEXP();
  };
}
