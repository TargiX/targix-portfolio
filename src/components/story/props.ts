import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { rgb } from "@/components/lab/exploded/scene";

import { jigsaw, smoothRect } from "./shape";
import type { StopId } from "./stops";

/** What comes out of each phone. Places are measured from the middle of the phone. */

const VERT = /* glsl */ `
uniform vec4 uUv; // uv = position * zw + xy
varying vec2 vUv;
varying vec3 vN;
varying vec3 vView;
varying float vFront;
void main() {
  vUv = position.xy * uUv.zw + uUv.xy;
  vFront = normal.z;
  vN = normalMatrix * normal;
  vec4 at = modelViewMatrix * vec4(position, 1.0);
  vView = at.xyz;
  gl_Position = projectionMatrix * at;
}
`;

const FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vView;
varying float vFront;
uniform sampler2D uMap;
uniform vec3 uSide;
uniform vec3 uLamp; // the room's light, seen from the camera
uniform float uFlat; // 1: a cut-out picture that keeps its own light
uniform float uPlain; // 1: no picture, only uSide
uniform float uAlpha;
void main() {
  vec3 N = normalize(vN);
  if (!gl_FrontFacing) N = -N;
  vec3 L = normalize(uLamp - vView);
  vec3 V = normalize(-vView);
  vec4 tex = texture2D(uMap, clamp(vUv, 0.001, 0.999));
  float front = smoothstep(0.55, 0.85, vFront) * (1.0 - uPlain);
  vec3 base = mix(uSide, tex.rgb, front);
  float a = mix(1.0, tex.a, front);
  float diffuse = max(dot(N, L), 0.0);
  float edge = 1.0 - max(dot(N, V), 0.0);
  vec3 lit = base * (0.6 + 0.5 * diffuse);
  lit += vec3(1.0, 0.97, 0.92) * pow(max(dot(N, normalize(L + V)), 0.0), 42.0) * 0.26 * (1.0 - 0.8 * uPlain);
  lit += (base * 0.5 + 0.2) * pow(edge, 3.0) * 0.5;
  vec3 col = mix(lit, base, uFlat);
  gl_FragColor = vec4(col * uAlpha, a * uAlpha);
}
`;

const SHADOW_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform float uFlat;
uniform float uAlpha;
void main() {
  float a = mix(1.0, texture2D(uMap, clamp(vUv, 0.001, 0.999)).a, uFlat) * uAlpha * 0.15;
  gl_FragColor = vec4(vec3(0.02, 0.02, 0.06) * a, a);
}
`;

const INK_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uMap;
uniform vec3 uSide;
uniform float uAlpha;
uniform float uDrawn; // how much of the drawing is on the wall
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  float ink = texture2D(uMap, vUv).a;
  float order = distance(vUv, vec2(0.36, 0.6)) * 1.25 + (noise(vUv * 14.0) - 0.5) * 0.24;
  float a = ink * smoothstep(order - 0.03, order + 0.03, uDrawn * 1.35) * uAlpha;
  gl_FragColor = vec4(uSide * a, a);
}
`;

const MOON_FRAG = /* glsl */ `
precision highp float;
varying vec3 vN;
varying vec3 vView;
varying vec3 vRaw;
uniform vec3 uLamp;
uniform float uAlpha;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
/** Height of the ground: soft hills and round craters with a lip. */
float ground(vec3 p) {
  float h = noise(p * 2.2) * 0.5 + noise(p * 6.0) * 0.18 + noise(p * 17.0) * 0.05;
  for (int k = 0; k < 2; k++) {
    float size = k == 0 ? 2.1 : 4.6;
    vec3 q = p * size + 11.0 * float(k), id = floor(q);
    for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
      vec3 c = id + vec3(x, y, z);
      if (hash(c + 5.0) < 0.5) continue;
      vec3 at = c + 0.5 + (vec3(hash(c), hash(c + 1.7), hash(c + 3.3)) - 0.5) * 0.7;
      float d = distance(q, at) / (0.28 + 0.3 * hash(c + 9.0));
      h += (smoothstep(0.55, 1.0, d) - 1.0 + 0.26 * exp(-pow((d - 1.0) * 4.0, 2.0))) * step(d, 1.6) * (k == 0 ? 0.3 : 0.13);
    }
  }
  return h;
}
void main() {
  vec3 p = normalize(vRaw);
  float h = ground(p);
  float e = 0.012;
  vec3 slope = vec3(ground(p + vec3(e, 0, 0)), ground(p + vec3(0, e, 0)), ground(p + vec3(0, 0, e))) - h;
  vec3 N = normalize(vN - (slope - dot(slope, p) * p) / e * 0.085);
  vec3 L = normalize(vec3(-0.75, 0.55, 0.62) + uLamp * vec3(0.03, 0.03, 0.0));
  float sun = smoothstep(-0.08, 0.9, dot(N, L));
  vec3 soil = mix(vec3(0.72, 0.66, 0.9), vec3(1.0, 0.965, 0.9), smoothstep(-0.2, 0.75, h));
  vec3 col = soil * mix(vec3(0.13, 0.1, 0.3), vec3(1.06), sun);
  float edge = 1.0 - max(dot(normalize(vN), normalize(-vView)), 0.0);
  col += vec3(0.6, 0.48, 1.0) * pow(edge, 3.2) * 0.55;
  gl_FragColor = vec4(col * uAlpha, uAlpha);
}
`;

const HALO_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uAlpha;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(max(1.0 - d, 0.0), 2.2) * 0.62 * uAlpha;
  gl_FragColor = vec4(vec3(0.62, 0.5, 1.0) * a, 0.0);
}
`;

export type Prop = {
  stop: StopId;
  node: THREE.Object3D;
  /** drawn on the wall, following the light */
  shadow?: THREE.Mesh;
  materials: THREE.ShaderMaterial[];
  place: THREE.Vector3;
  /** where it starts, inside the phone unless told otherwise */
  from: THREE.Vector3;
  turn: THREE.Euler;
  size: number;
  /** later ones come out later */
  wait: number;
  float: number;
  /** a flat picture turns to the visitor */
  faces?: boolean;
  /** creatures breathe, the ink draws itself */
  live?: "breathe" | "draw" | "still";
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  open: number;
};

const load = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

const CREATURES = ["moss", "axolotl", "golem", "jelly", "mushroom", "thorn"] as const;

export async function loadProps() {
  const [looks, photo, tiger, koi, ...creatures] = await Promise.all([
    load("/story/apps/looks.webp"),
    load("/story/apps/frume-photo.webp"),
    load("/story/apps/ink-tiger.webp"),
    load("/story/apps/ink-koi.webp"),
    ...CREATURES.map((name) => load(`/story/apps/creature-${name}.webp`)),
  ]);
  return { looks, photo, tiger, koi, creatures };
}

type Assets = Awaited<ReturnType<typeof loadProps>>;

function stencilPaper(image: HTMLImageElement, note: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 700;
  canvas.height = 960;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  ctx.fillStyle = "#fffdf8";
  ctx.fillRect(0, 0, 700, 960);
  ctx.strokeStyle = "#5b34c9";
  ctx.fillStyle = "#5b34c9";
  ctx.lineWidth = 2;
  ctx.font = "500 17px ui-monospace, Menlo, monospace";
  for (let i = 0; i <= 60; i++) {
    const long = i % 5 === 0;
    ctx.beginPath();
    ctx.moveTo(50 + i * 10, 34);
    ctx.lineTo(50 + i * 10, long ? 56 : 46);
    ctx.stroke();
    if (long && i % 10 === 0) ctx.fillText(String(i / 5), 45 + i * 10, 26);
  }
  const fit = Math.min(590 / image.naturalWidth, 740 / image.naturalHeight);
  const w = image.naturalWidth * fit;
  const h = image.naturalHeight * fit;
  ctx.drawImage(image, 350 - w / 2, 90 + (740 - h) / 2, w, h);
  ctx.font = "600 21px ui-monospace, Menlo, monospace";
  ctx.fillText(note, 50, 908);
  ctx.strokeRect(588, 868, 62, 62);
  ctx.font = "500 15px ui-monospace, Menlo, monospace";
  ctx.fillText("1 cm", 600, 905);
  return canvas;
}

export function buildProps(assets: Assets, lamp: THREE.IUniform, maxAnisotropy: number) {
  const props: Prop[] = [];
  const garbage: { dispose(): void }[] = [];

  const texture = (source: HTMLImageElement | HTMLCanvasElement) => {
    const map = new THREE.Texture(source as HTMLImageElement);
    map.colorSpace = THREE.NoColorSpace;
    map.premultiplyAlpha = true;
    map.anisotropy = Math.min(8, maxAnisotropy);
    map.needsUpdate = true;
    garbage.push(map);
    return map;
  };
  const material = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
    const made = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader,
      transparent: true,
      premultipliedAlpha: true,
      uniforms: {
        uMap: { value: null },
        uUv: { value: new THREE.Vector4(0, 0, 1, 1) },
        uSide: { value: rgb("#ffffff") },
        uLamp: lamp,
        uFlat: { value: 0 },
        uPlain: { value: 0 },
        uAlpha: { value: 0 },
        ...uniforms,
      },
    });
    garbage.push(made);
    return made;
  };
  const cut = (draw: (shape: THREE.Shape) => void, depth: number, bevel: number) => {
    const shape = new THREE.Shape();
    draw(shape);
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelOffset: -bevel,
      bevelSegments: 3,
      curveSegments: 10,
    });
    geometry.translate(0, 0, -depth / 2);
    garbage.push(geometry);
    return geometry;
  };
  const add = (
    stop: StopId,
    node: THREE.Object3D,
    materials: THREE.ShaderMaterial[],
    place: [number, number, number],
    options: Partial<Pick<Prop, "size" | "wait" | "float" | "faces" | "live" | "shadow">> & {
      turn?: [number, number, number];
      from?: [number, number, number];
    } = {},
  ) => {
    const { turn = [0, 0, 0], from = [0, 0, 0.3], ...rest } = options;
    props.push({
      stop,
      node,
      materials,
      place: new THREE.Vector3(...place),
      from: new THREE.Vector3(...from),
      turn: new THREE.Euler(...turn),
      size: 1,
      wait: 0,
      float: 0.1,
      ...rest,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      open: 0,
    });
  };
  /** A solid thing with a picture on its face, and its shadow. */
  const solid = (
    geometry: THREE.BufferGeometry,
    map: THREE.Texture,
    uv: THREE.Vector4,
    side: string,
    flat = 0,
  ) => {
    const front = material(FRAG, { uMap: { value: map }, uUv: { value: uv }, uSide: { value: rgb(side) }, uFlat: { value: flat } });
    const dark = material(SHADOW_FRAG, { uMap: { value: map }, uUv: { value: uv }, uFlat: { value: flat } });
    dark.depthWrite = false;
    return { mesh: new THREE.Mesh(geometry, front), shadow: new THREE.Mesh(geometry, dark), materials: [front, dark] };
  };

  /* Phosphene: finished looks fan out behind and around the phone */
  const looks = texture(assets.looks);
  const looksAt: [[number, number, number], [number, number, number], number][] = [
    [[-3.45, 0.85, 0.9], [0.05, 0.22, 0.11], 0.98],
    [[3.45, 1.75, -1.1], [0, -0.1, -0.1], 1.05],
    [[-2.9, -2.6, 2], [-0.08, 0.2, -0.09], 0.8],
    [[3.7, -1.4, 1.2], [0.05, -0.22, 0.07], 0.9],
    [[2.3, -3.75, 2.7], [-0.1, -0.12, -0.07], 0.62],
  ];
  const lookShape = cut((shape) => smoothRect(shape, 0, 0, 1.35, 1.8, 0.24), 0.07, 0.03);
  looksAt.forEach(([place, turn, size], i) => {
    const column = i % 3;
    const row = Math.floor(i / 3);
    const uv = new THREE.Vector4((column + 0.5) / 3, 1 - (row + 0.5) / 2, 1 / 3 / 2.7, 0.5 / 3.6);
    const { mesh, shadow, materials } = solid(lookShape, looks, uv, "#ffffff");
    add("phosphene-app", mesh, materials, place, { shadow, turn, size, wait: i / 5, float: 0.12 });
  });

  /* Frume: pieces of the same photo fly off the board */
  const photo = texture(assets.photo);
  const cellW = 1.36;
  const cellH = 1.89;
  const boardW = cellW * 5;
  const boardH = cellH * 5;
  const pieces: { cell: [number, number]; edges: [-1 | 0 | 1, -1 | 0 | 1, -1 | 0 | 1, -1 | 0 | 1]; at: [number, number, number]; turn: [number, number, number]; size: number }[] = [
    { cell: [2, 1], edges: [1, -1, 1, 1], at: [-3.3, 1.75, 2.1], turn: [0.25, 0.5, 0.32], size: 1.18 },
    { cell: [2, 2], edges: [-1, 1, 1, -1], at: [3.35, 1.95, 1.7], turn: [-0.3, -0.45, -0.38], size: 1.1 },
    { cell: [2, 3], edges: [1, 1, -1, 1], at: [-3.0, -2.35, 2.8], turn: [0.3, 0.35, -0.5], size: 1.05 },
    { cell: [3, 2], edges: [-1, 1, 1, 1], at: [3.3, -2.1, 3], turn: [-0.2, -0.5, 0.42], size: 1.2 },
    { cell: [3, 0], edges: [0, -1, -1, 1], at: [-4.9, -0.45, -0.8], turn: [0.5, 0.2, 0.9], size: 0.9 },
    { cell: [4, 2], edges: [-1, 0, 1, -1], at: [5.0, 0.15, -1.2], turn: [0.4, -0.7, -0.8], size: 0.95 },
    { cell: [1, 1], edges: [1, 1, -1, 1], at: [0.9, 4.35, -0.6], turn: [-0.5, 0.2, 0.62], size: 0.85 },
    { cell: [2, 0], edges: [0, -1, 1, -1], at: [2.4, -4.35, 2], turn: [0.6, 0.3, -0.3], size: 0.8 },
    { cell: [3, 3], edges: [1, 1, -1, -1], at: [-1.6, -4.5, 3.4], turn: [0.4, -0.3, 0.7], size: 0.78 },
  ];
  pieces.forEach(({ cell: [column, row], edges, at, turn, size }, i) => {
    const geometry = cut((shape) => jigsaw(shape, cellW, cellH, edges), 0.12, 0.045);
    const uv = new THREE.Vector4((column + 0.5) / 5, 1 - (row + 0.5) / 5, 1 / boardW, 1 / boardH);
    const { mesh, shadow, materials } = solid(geometry, photo, uv, "#f3e7d3");
    // each piece leaves from its own place on the board
    const from: [number, number, number] = [(column - 2) * 0.68, 1.1 - (row - 2) * 0.95, 0.3];
    add("frume", mesh, materials, at, { shadow, turn, size, from, wait: (i % 5) / 5, float: 0.2 });
  });

  /* Hatchling: the others come to visit */
  const visitors: [number, [number, number, number], number, number][] = [
    [0, [-0.35, 4.55, 0.1], 1.75, 0.1],
    [1, [-2.75, -2.75, 2.5], 3.3, 0],
    [2, [3.35, -1.75, 1.1], 3.7, 0.25],
    [3, [-3.35, 1.75, 0.7], 2.35, 0.5],
    [4, [3.1, 2.75, -0.9], 2.5, 0.65],
    [5, [1.55, -3.95, 2.9], 1.75, 0.85],
  ];
  visitors.forEach(([index, at, height, wait]) => {
    const image = assets.creatures[index];
    const width = (height * image.naturalWidth) / image.naturalHeight;
    const geometry = new THREE.PlaneGeometry(width, height);
    // stand on the feet, so breathing does not lift them
    geometry.translate(0, height / 2, 0);
    garbage.push(geometry);
    const uv = new THREE.Vector4(0.5, 0, 1 / width, 1 / height);
    const { mesh, shadow, materials } = solid(geometry, texture(image), uv, "#ffffff", 1);
    add("hatchling", mesh, materials, [at[0], at[1] - height / 2, at[2]], {
      shadow,
      wait,
      faces: true,
      live: "breathe",
      float: index === 3 ? 0.3 : 0,
    });
  });

  /* Inkprint: the tattoo draws itself on the wall, the stencils are printed */
  const ink = texture(assets.tiger);
  const inkMaterial = material(INK_FRAG, {
    uMap: { value: ink },
    uSide: { value: rgb("#15100f") },
    uDrawn: { value: 0 },
  });
  inkMaterial.depthWrite = false;
  const inkPlane = new THREE.PlaneGeometry(1, 1);
  garbage.push(inkPlane);
  inkMaterial.uniforms.uUv.value = new THREE.Vector4(0.5, 0.5, 1, 1);
  const drawing = new THREE.Mesh(inkPlane, inkMaterial);
  drawing.scale.set(9.4 * (959 / 1024), 9.4, 1);
  const inkHolder = new THREE.Group();
  inkHolder.add(drawing);
  add("inkprint", inkHolder, [inkMaterial], [-5.5, 0.1, -5.6], { from: [-5.5, 0.1, -5.6], live: "draw", float: 0 });
  const paper = new THREE.PlaneGeometry(3.2, 4.39, 14, 18);
  const points = paper.attributes.position;
  for (let i = 0; i < points.count; i++) {
    // paper never lies flat: one corner lifts
    const x = points.getX(i) / 1.6;
    const y = points.getY(i) / 2.2;
    points.setZ(i, 0.09 * x * x + 0.34 * Math.max(0, x - y - 0.9) ** 2);
  }
  paper.computeVertexNormals();
  garbage.push(paper);
  const sheets: [HTMLImageElement, string, [number, number, number], [number, number, number], number, number][] = [
    [assets.koi, "KOI  18.0 x 25.0 cm", [3.7, 1.55, 0.5], [0.05, -0.18, -0.13], 0.92, 0.5],
    [assets.tiger, "TIGER  12.0 x 12.8 cm", [2.95, -1.95, 2.1], [-0.05, -0.14, 0.09], 1, 0.15],
  ];
  sheets.forEach(([image, note, at, turn, size, wait]) => {
    const uv = new THREE.Vector4(0.5, 0.5, 1 / 3.2, 1 / 4.39);
    const { mesh, shadow, materials } = solid(paper, texture(stencilPaper(image, note)), uv, "#fffdf8");
    materials[0].side = THREE.DoubleSide;
    add("inkprint", mesh, materials, at, { shadow, turn, size, wait, float: 0.1 });
  });

  /* Sleepy AGI: the moon comes up, and the app's own creature sleeps on the phone */
  const moonMaterial = material(MOON_FRAG, {});
  moonMaterial.vertexShader = VERT.replace("varying float vFront;", "varying float vFront;\nvarying vec3 vRaw;").replace("void main() {", "void main() {\n  vRaw = position;");
  const ball = new THREE.SphereGeometry(1, 72, 48);
  garbage.push(ball);
  const moon = new THREE.Group();
  const haloMaterial = material(HALO_FRAG, { uUv: { value: new THREE.Vector4(0.5, 0.5, 1, 1) } });
  haloMaterial.depthWrite = false;
  const halo = new THREE.Mesh(inkPlane, haloMaterial);
  halo.scale.setScalar(7.2);
  halo.position.z = -1;
  halo.renderOrder = 0;
  moon.add(halo, new THREE.Mesh(ball, moonMaterial));
  add("sleepy-agi", moon, [haloMaterial, moonMaterial], [-3.75, -1.05, -1.6], { from: [-5.2, -9, -1.6], size: 2.5, float: 0.08 });

  const rows: [number, number][][] = [
    [[4, 8]],
    [[3, 9]],
    [[2, 10]],
    [[1, 11]],
    [[0, 12]],
    [[0, 12]],
    [[0, 1], [3, 9], [11, 12]],
    [[0, 1], [4, 5], [7, 8], [11, 12]],
  ];
  const box = (x: number, y: number, w: number, h: number, z: number, depth: number) => {
    const made = new THREE.BoxGeometry(w * 0.95, h * 0.95, depth);
    made.translate(x, y, z);
    return made;
  };
  const body: THREE.BufferGeometry[] = [];
  rows.forEach((spans, row) => {
    for (const [a, b] of spans) for (let column = a; column <= b; column++) body.push(box(column - 6, 7.5 - row, 1, 1, 0, 2.6));
  });
  const lids: THREE.BufferGeometry[] = [];
  for (const left of [3, 8]) {
    // closed eyes: a small cup, half a block wide
    for (const [x, y, w, h] of [[0, 0, 0.5, 1], [0.5, -0.25, 1, 0.5], [1.5, 0, 0.5, 1]]) lids.push(box(left - 6.5 + x + w / 2, 3.35 + y, w, h, 1.32, 0.12));
  }
  const nap: THREE.BufferGeometry[] = [];
  [[7.7, 5.2, 0.4], [9.4, 7.2, 0.55]].forEach(([x, y, k]) => {
    for (const [cx, cy] of [[0, 3], [1, 3], [2, 3], [1.5, 2], [0.5, 1], [0, 0], [1, 0], [2, 0]]) nap.push(box(x + cx * k, y + cy * k, k, k, 0, 0.6));
  });
  const sleeper = new THREE.Group();
  const paints: [THREE.BufferGeometry[], string][] = [[body, "#8455ec"], [lids, "#1d1240"], [nap, "#cbb6ff"]];
  const sleeperMaterials = paints.map(([parts, color]) => {
    const geometry = mergeGeometries(parts);
    if (!geometry) throw new Error("The sleeping creature did not build");
    parts.forEach((part) => part.dispose());
    garbage.push(geometry);
    const paintMaterial = material(FRAG, { uSide: { value: rgb(color) }, uPlain: { value: 1 } });
    sleeper.add(new THREE.Mesh(geometry, paintMaterial));
    return paintMaterial;
  });
  add("sleepy-agi", sleeper, sleeperMaterials, [0.3, 3.67, 0], { from: [0.3, 8, 0], size: 0.18, live: "breathe", wait: 0.3, float: 0 });

  return { props, dispose: () => garbage.forEach((item) => item.dispose()) };
}
