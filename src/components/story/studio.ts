import * as THREE from "three";

import { drawFrontStill, drawSheet, loadCardAssets, makeCanvas } from "@/components/lab/exploded/draw-card";
import { CARD, LAYERS, type LayerId } from "@/components/lab/exploded/layers";
import { rgb, slab } from "@/components/lab/exploded/scene";
import { MAX_SHEETS, SHEET_FRAG, SHEET_VERT, WALL_VERT } from "@/components/lab/exploded/shaders";

import { buildProps, loadProps, type Prop } from "./props";
import { smoothRect } from "./shape";
import { EVENING, POSE, ROOMS, STOPS, type StopId } from "./stops";
import { STORY_WALL_FRAG } from "./wall";

const FOV = 26;
const DISTANCE = 24;
const VIEW_H = 2 * DISTANCE * Math.tan((FOV * Math.PI) / 360);
const LAST_STOP = STOPS.length;

type Spec = {
  stop: StopId;
  w: number;
  h: number;
  radius: number;
  depth: number;
  tint: string;
  density: number;
  body: number;
  frost: number;
  foil?: number;
  /** screenshot, set into the glass with a margin around it */
  picture?: string;
  layer?: LayerId;
  /** place inside its own group once the group is in front */
  at: [number, number, number];
  /** sideways place while everything is stacked */
  row?: number;
  /** height and size while everything is stacked, so the phones still show over the others */
  rise?: number;
  shrink?: number;
  /** a phone: its screen is shown whole, inside a black frame */
  phone?: boolean;
};

const glass = { radius: 0.3, depth: 0.2, density: 0.85, body: 0.16, frost: 1.6 };
/** One phone fills a room; in the stack all five stand in one row at the back. */
const phone = { w: 3.9, h: 8.08, ...glass, radius: 0.64, depth: 0.3, rise: 0.9, shrink: 0.54, phone: true, at: [0, -0.35, 0] as [number, number, number] };
const layer = (id: LayerId) => {
  const found = LAYERS.find((item) => item.id === id);
  if (!found) throw new Error(`No card layer ${id}`);
  return found;
};
const card = (id: LayerId, at: Spec["at"], depth: number): Spec => {
  const { tint, density, body, frost } = layer(id);
  return { stop: "phosphene", w: CARD.w / 100, h: CARD.h / 100, radius: CARD.r / 100, depth, tint, density, body, frost, layer: id, at };
};

/** Front to back while stacked. */
const SPECS: Spec[] = [
  { stop: "broker", w: 9.9, h: 5.72, ...glass, tint: "#2b93e0", picture: "/story/broker.webp", at: [0, 0, 0] },
  card("shipped", [-0.5, -0.6, 0.8], 0.14),
  { ...card("generating", [0.2, -0.15, -1], 0.1), foil: 1 },
  card("failed", [0.85, 0.3, -2.7], 0.1),
  card("chips", [1.5, 0.75, -4.4], 0.1),
  { stop: "signalops", w: 9.7, h: 6.2, ...glass, tint: "#35c08c", picture: "/story/signalops.webp", at: [0, 0, 0] },
  { stop: "roomboard", w: 9.7, h: 6.2, ...glass, tint: "#7d68f2", picture: "/story/roomboard.webp", at: [0, 0, 0] },
  { ...phone, stop: "phosphene-app", tint: "#5f86ff", picture: "/story/apps/phosphene.webp", row: -4 },
  { ...phone, stop: "frume", tint: "#ffb060", picture: "/story/apps/frume.webp", row: -2 },
  { ...phone, stop: "hatchling", tint: "#7fe08a", picture: "/story/apps/hatchling.webp", row: 0 },
  { ...phone, stop: "inkprint", tint: "#e8432f", picture: "/story/apps/inkprint.webp", row: 2 },
  { ...phone, stop: "sleepy-agi", tint: "#8b6cff", picture: "/story/apps/sleepy.webp", row: 4 },
];

type Sheet = {
  spec: Spec;
  group: number;
  half: THREE.Vector2;
  gel: THREE.Vector4;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  alpha: number;
  lift: number;
};

type Callbacks = {
  onHover: (stop: StopId | null, x: number, y: number) => void;
  onTooSlow: () => void;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

async function loadPicture(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** Everything the scene prints on glass. Loaded before the scene is built. */
export async function loadStudio() {
  const [tote, names, pictures] = await Promise.all([
    loadCardAssets(),
    Promise.all(STOPS.map((stop) => loadPicture(`/story/names/${stop.id}.svg`))),
    Promise.all(SPECS.map((spec) => (spec.picture ? loadPicture(spec.picture) : null))),
  ]);
  return { tote, names, pictures };
}

function printPhone(spec: Spec, image: HTMLImageElement, scale: number) {
  const px = 100 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(spec.w * px);
  canvas.height = Math.round(spec.h * px);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  const x = canvas.width / 2;
  const y = canvas.height / 2;
  const rim = 0.07 * px;
  const frame = 0.17 * px;
  ctx.beginPath();
  smoothRect(ctx, x, y, x - rim, y - rim, (spec.radius - 0.05) * px);
  ctx.fillStyle = "#07070b";
  ctx.fill();
  ctx.beginPath();
  smoothRect(ctx, x, y, x - frame, y - frame, (spec.radius - 0.15) * px);
  ctx.clip();
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, frame, frame, canvas.width - frame * 2, canvas.height - frame * 2);
  return canvas;
}

/** Empty space around a name, so its shadow has somewhere to fall. */
const NAME_MARGIN = 0.07;

/** A name as a mask the wall can paint with. */
function printName(image: HTMLImageElement, width: number) {
  const canvas = document.createElement("canvas");
  const height = (width * image.naturalHeight) / image.naturalWidth;
  const margin = width * NAME_MARGIN;
  canvas.width = Math.round(width + margin * 2);
  canvas.height = Math.round(height + margin * 2);
  canvas.getContext("2d")?.drawImage(image, margin, margin, width, height);
  return canvas;
}

function printPicture(spec: Spec, image: HTMLImageElement, scale: number) {
  const px = 100 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(spec.w * px);
  canvas.height = Math.round(spec.h * px);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  const margin = 0.15 * px;
  const w = canvas.width - margin * 2;
  const h = canvas.height - margin * 2;
  ctx.beginPath();
  ctx.roundRect(margin, margin, w, h, Math.max(4, spec.radius * px - margin));
  ctx.clip();
  const fit = Math.max(w / image.naturalWidth, h / image.naturalHeight);
  ctx.imageSmoothingQuality = "high";
  // keep the top left corner: that is where an interface says what it is
  ctx.drawImage(image, margin, margin, image.naturalWidth * fit, image.naturalHeight * fit);
  return canvas;
}

export class Studio {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private rig = new THREE.Group();
  private wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sheets: Sheet[] = [];
  private back: THREE.FramebufferTexture | null = null;
  private shared: Record<string, THREE.IUniform>;
  private textures: THREE.Texture[] = [];
  private props: Prop[] = [];
  private dropProps = () => {};
  private disposed = false;
  private words: number[] = [];
  private names: { map: THREE.Texture; ratio: number; box: THREE.Vector4 }[] = [];
  private lamp = { value: new THREE.Vector3() };
  private rooms = ROOMS.map((room) => ({
    low: rgb(room.low),
    high: rgb(room.high),
    glow: rgb(room.glow),
    fan: room.fan,
    stars: room.stars ?? 0,
    name: rgb(room.name),
    pose: room.pose ?? POSE,
  }));

  private stageTarget = 0;
  private stage = 0;
  private pull = 0;
  private pullTarget = 0;
  private yaw = { v: 0, d: 0, t: 0 };
  private pitch = { v: 0, d: 0, t: 0 };
  private light = new THREE.Vector2(-3, 4);
  private lightTarget = new THREE.Vector2(-3, 4);
  private hover: number | null = null;
  private time = 0;
  private last = 0;
  private raf = 0;
  private dpr: number;
  private windowTime = 0;
  private windowFrames = 0;
  private windows = 0;
  private slowWindows = 0;
  private ray = new THREE.Raycaster();
  private camLocal = new THREE.Vector3();

  constructor(
    private host: HTMLElement,
    assets: Awaited<ReturnType<typeof loadStudio>>,
    private callbacks: Callbacks,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    host.appendChild(this.renderer.domElement);

    this.shared = {
      uBack: { value: null },
      uRes: { value: new THREE.Vector2(1, 1) },
      uCam: { value: this.camLocal },
      uTime: { value: 0 },
      uLight: { value: new THREE.Vector3(-3, 4, 17) },
      uRect: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector4(0, 0, 0.1, 0.1)) },
      uGel: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector4(1, 1, 1, 0)) },
      uPlane: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector2(-100, 0.1)) },
    };

    this.wall = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 300),
      new THREE.ShaderMaterial({
        vertexShader: WALL_VERT,
        fragmentShader: STORY_WALL_FRAG,
        uniforms: {
          ...this.shared,
          uWallZ: { value: 0 },
          uLow: { value: this.rooms[0].low.clone() },
          uHigh: { value: this.rooms[0].high.clone() },
          uGlow: { value: this.rooms[0].glow.clone() },
          uFan: { value: 1 },
          uFanMid: { value: 10 },
          uNight: { value: 0 },
          uClear: { value: 0 },
          uStars: { value: 0 },
          uNameA: { value: null },
          uNameB: { value: null },
          uBoxA: { value: new THREE.Vector4(0, 0, 1, 1) },
          uBoxB: { value: new THREE.Vector4(0, 0, 1, 1) },
          uPaintA: { value: new THREE.Vector4(1, 1, 1, 0) },
          uPaintB: { value: new THREE.Vector4(1, 1, 1, 0) },
        },
        depthWrite: false,
      }),
    );
    this.wall.frustumCulled = false;
    this.wall.renderOrder = -1;
    this.rig.add(this.wall);
    this.scene.add(this.rig);

    const scale = window.innerWidth < 768 ? 1.2 : 1.8;
    SPECS.forEach((spec, i) => {
      const picture = assets.pictures[i];
      let print: HTMLCanvasElement;
      if (picture) {
        print = spec.phone ? printPhone(spec, picture, scale * 1.35) : printPicture(spec, picture, scale);
      } else {
        const sheet = makeCanvas(scale);
        if (spec.layer === "shipped") drawFrontStill(sheet.ctx, assets.tote);
        else if (spec.layer) drawSheet(sheet.ctx, spec.layer, assets.tote);
        print = sheet.canvas;
      }
      this.addSheet(spec, print);
    });

    const nameWidth = Math.min(2048, Math.max(900, window.innerWidth * this.dpr));
    this.names = assets.names.map((image) => {
      const map = new THREE.CanvasTexture(printName(image, nameWidth));
      map.colorSpace = THREE.NoColorSpace;
      map.anisotropy = 1;
      this.textures.push(map);
      return { map, ratio: image.naturalWidth / image.naturalHeight, box: new THREE.Vector4() };
    });

    this.resize();
    for (const sheet of this.sheets) sheet.pos.copy(this.targetFor(sheet));
    // the first screen does not wait for what stands further down the walk
    loadProps()
      .then((loaded) => this.addProps(loaded))
      .catch((error) => console.error("[story] objects", error));
  }

  private addProps(assets: Awaited<ReturnType<typeof loadProps>>) {
    if (this.disposed) return;
    const built = buildProps(assets, this.lamp, this.renderer.capabilities.getMaxAnisotropy());
    this.props = built.props;
    this.dropProps = built.dispose;
    for (const prop of this.props) {
      prop.node.visible = false;
      this.rig.add(prop.node);
      if (prop.shadow) {
        prop.shadow.visible = false;
        prop.shadow.renderOrder = 0;
        this.rig.add(prop.shadow);
      }
    }
  }

  private addSheet(spec: Spec, canvas: HTMLCanvasElement) {
    const print = new THREE.CanvasTexture(canvas);
    print.colorSpace = THREE.NoColorSpace;
    print.premultiplyAlpha = true;
    print.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures.push(print);

    const half = new THREE.Vector2(spec.w / 2, spec.h / 2);
    const tint = rgb(spec.tint);
    const material = new THREE.ShaderMaterial({
      vertexShader: SHEET_VERT,
      fragmentShader: SHEET_FRAG,
      transparent: true,
      uniforms: {
        ...this.shared,
        uPrint: { value: print },
        uOffset: { value: new THREE.Vector3() },
        uSize: { value: 1 },
        uTint: { value: tint },
        uDensity: { value: spec.density },
        uBody: { value: spec.body },
        uFrost: { value: spec.frost },
        uAlpha: { value: 1 },
        uFoil: { value: spec.foil ?? 0 },
        uLamp: { value: 0 },
        uInk: { value: 1 },
        uEdge: { value: 0 },
        uFoilRect: { value: new THREE.Vector4(1.37, 0, 3, 3) },
        uPrintRect: { value: new THREE.Vector4(0, 0, 1, 1) },
        uHalf: { value: half },
      },
    });
    const mesh = new THREE.Mesh(slab(half, spec.radius, spec.depth, spec.phone), material);
    // each sheet first copies what is already on screen, so glass is seen through glass
    mesh.onBeforeRender = () => {
      if (!this.back) return;
      const gl = this.renderer.getContext();
      this.renderer.state.activeTexture(gl.TEXTURE0);
      this.renderer.copyFramebufferToTexture(this.back);
      const { __webglTexture: handle } = this.renderer.properties.get(this.back) as { __webglTexture?: WebGLTexture };
      if (!handle) return;
      this.renderer.state.bindTexture(gl.TEXTURE_2D, handle);
      gl.generateMipmap(gl.TEXTURE_2D);
      this.renderer.state.unbindTexture();
    };
    this.rig.add(mesh);
    this.sheets.push({
      spec,
      group: STOPS.findIndex((stop) => stop.id === spec.stop),
      half,
      gel: new THREE.Vector4(tint.x, tint.y, tint.z, spec.layer === "shipped" ? 0.72 : 0.6),
      mesh,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      target: new THREE.Vector3(),
      alpha: 1,
      lift: 0,
    });
  }

  /* ── state from the page ── */

  /** Height of the words in each room, so a narrow screen leaves them their place. */
  setWords(heights: number[]) {
    this.words = heights;
  }

  setStage(value: number) {
    this.stageTarget = value;
  }

  /** Go straight to a stage, for a page opened in the middle. */
  jump(value: number) {
    this.stage = this.stageTarget = value;
    for (const sheet of this.sheets) {
      sheet.pos.copy(this.targetFor(sheet));
      sheet.vel.set(0, 0, 0);
    }
  }

  setLight(nx: number, ny: number) {
    this.lightTarget.set(nx * 9, ny * 6 + 1.5);
  }

  drag(dx: number, dy: number, live: boolean) {
    if (!live) {
      this.yaw.t = this.pitch.t = this.pullTarget = 0;
      return;
    }
    this.yaw.t = THREE.MathUtils.clamp(dx * 0.003, -0.7, 0.7);
    this.pitch.t = THREE.MathUtils.clamp(dy * 0.0024, -0.4, 0.4);
    this.pullTarget = clamp01(Math.hypot(dx, dy) / 420);
  }

  /** Which product is under the pointer. */
  pick(clientX: number, clientY: number): StopId | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const at = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(at, this.camera);
    const seen = this.sheets.filter((sheet) => sheet.mesh.visible && sheet.alpha > 0.5);
    const found = this.ray.intersectObjects(seen.map((sheet) => sheet.mesh), false)[0];
    const sheet = found ? seen.find((item) => item.mesh === found.object) : undefined;
    this.hover = sheet ? sheet.group : null;
    const stop = sheet ? sheet.spec.stop : null;
    this.callbacks.onHover(stop, clientX, clientY);
    return stop;
  }

  leave() {
    if (this.hover === null) return;
    this.hover = null;
    this.callbacks.onHover(null, 0, 0);
  }

  /* ── layout ── */

  /** 1 while everything is stacked: at the start and again in the evening. */
  private stacked() {
    return Math.max(1 - smooth(this.stage), smooth(this.stage - LAST_STOP));
  }

  private targetFor(sheet: Sheet) {
    const stack = this.stacked();
    const order = this.sheets.length ? this.sheets.indexOf(sheet) : 0;
    const i = order < 0 ? 0 : order;
    const ahead = sheet.group - (THREE.MathUtils.clamp(this.stage, 1, LAST_STOP) - 1);
    const gone = smooth(-ahead);
    const wait = clamp01(ahead);
    const [x, y, z] = sheet.spec.at;

    // the phones share one place in the stack
    const depth = Math.min(i, 7) + Math.max(0, i - 7) * 0.22;
    const gap = 1.36 + this.pull * 0.9 + Math.sin(this.time * 0.5) * 0.025;
    const sx = sheet.spec.row ?? 0;
    const sz = (3.6 - depth) * gap;

    // on the rail: what is done slides out to the left, close to the viewer
    const fx = x - gone * 21 + wait * 13.5;
    const fz = z * (1 + this.pull * 0.7) + gone * 4 - wait * 3.2;
    const fy = y;

    return sheet.target.set(mix(fx, sx, stack), mix(fy, sheet.spec.rise ?? 0, stack) + sheet.lift * 0.5 * stack, mix(fz, sz, stack));
  }

  resize() {
    const width = this.host.clientWidth || 1;
    const height = this.host.clientHeight || 1;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    (this.shared.uRes.value as THREE.Vector2).copy(size);
    this.back?.dispose();
    const back = new THREE.FramebufferTexture(size.x, size.y);
    back.generateMipmaps = true;
    back.minFilter = THREE.LinearMipmapLinearFilter;
    back.magFilter = THREE.LinearFilter;
    this.back = back;
    this.shared.uBack.value = back;
    this.placeNames(width, height);
  }

  /** Each name runs the width of the page, right under the menu. */
  private placeNames(width: number, height: number) {
    const wide = width / height > 1.05;
    const side = THREE.MathUtils.clamp(width * 0.044, 20, 72);
    const top = 60 + (wide ? height * 0.022 : 8);
    const room = window.innerHeight * (wide ? 0.4 : 0.2);
    for (const name of this.names) {
      const w = Math.min(width - side * 2, room * name.ratio);
      const h = w / name.ratio;
      const margin = w * NAME_MARGIN;
      name.box.set(side - margin, height - top - h - margin, w + margin * 2, h + margin * 2).multiplyScalar(this.dpr);
    }
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    this.last = now;
    this.watchSpeed(raw);
    this.step(Math.min(raw, 1 / 30));
    this.draw();
  };

  /** Lower the pixel count first; hand over to the still page only when it stays slow. */
  private watchSpeed(raw: number) {
    if (raw > 3) return; // the tab was in the background
    this.windowTime += raw;
    this.windowFrames++;
    if (this.windowTime < 1.2 || this.windowFrames < 3) return;
    const average = this.windowTime / this.windowFrames;
    const warmup = this.windows++ === 0; // shaders compile in the first one
    this.windowTime = this.windowFrames = 0;
    if (warmup) return;
    if (average < 1 / 34) {
      this.slowWindows = 0;
    } else if (this.dpr > 1) {
      this.dpr = average > 1 / 20 ? 1 : Math.max(1, this.dpr - 0.5);
      this.resize();
    } else if (average > 1 / 20 && ++this.slowWindows >= 3) {
      this.callbacks.onTooSlow();
    }
  }

  private step(dt: number) {
    this.time += dt;
    this.shared.uTime.value = this.time;
    this.stage += (this.stageTarget - this.stage) * (1 - Math.exp(-dt * 8));
    this.pull += (this.pullTarget - this.pull) * (1 - Math.exp(-dt * 12));
    this.light.lerp(this.lightTarget, 1 - Math.exp(-dt * 5));
    for (const axis of [this.yaw, this.pitch]) {
      axis.d += ((axis.t - axis.v) * 95 - axis.d * 13) * dt;
      axis.v += axis.d * dt;
    }
    this.sheets.forEach((sheet, i) => {
      const wanted = this.hover === sheet.group ? 1 : 0;
      sheet.lift += (wanted - sheet.lift) * (1 - Math.exp(-dt * 12));
      const target = this.targetFor(sheet);
      const k = 130 - i * 6; // the back of the stack answers a little later
      const c = 18 - i * 0.4;
      for (const axis of ["x", "y", "z"] as const) {
        sheet.vel[axis] += ((target[axis] - sheet.pos[axis]) * k - sheet.vel[axis] * c) * dt;
        sheet.pos[axis] += sheet.vel[axis] * dt;
      }
    });
    for (const prop of this.props) this.moveProp(prop, dt);
  }

  /** Out of the phone as its room comes to rest, and away with it afterwards. */
  private moveProp(prop: Prop, dt: number) {
    const index = this.sheets.findIndex((sheet) => sheet.spec.stop === prop.stop);
    const owner = this.sheets[index];
    const near = 1 - Math.abs(this.stage - (owner.group + 1));
    const wanted = smooth((near - 0.3 - prop.wait * 0.2) / 0.42);
    const visible = near > 0.02;
    if (!visible) {
      prop.open = 0;
      prop.vel.set(0, 0, 0);
      prop.node.visible = false;
      if (prop.shadow) prop.shadow.visible = false;
      for (const material of prop.materials) if (material.uniforms.uDrawn) material.uniforms.uDrawn.value = 0;
      return;
    }
    const spread = 1 + this.pull * 0.45;
    const k = 74 - prop.wait * 22;
    for (const axis of ["x", "y", "z"] as const) {
      const target = mix(prop.from[axis], prop.place[axis] * (axis === "z" ? 1 : spread), wanted);
      if (!prop.node.visible) prop.pos[axis] = target;
      prop.vel[axis] += ((target - prop.pos[axis]) * k - prop.vel[axis] * 11.5) * dt;
      prop.pos[axis] += prop.vel[axis] * dt;
    }
    prop.open += (wanted - prop.open) * (1 - Math.exp(-dt * 9));
    prop.node.visible = true;
    const t = this.time + prop.wait * 9 + prop.place.x;
    const bob = Math.sin(t * 1.1) * prop.float;
    // nearer things follow the light a little, which gives the room its depth
    const drift = (prop.place.z + 1) * 0.035;
    prop.node.position.set(
      owner.pos.x + prop.pos.x + this.light.x * drift,
      owner.pos.y - owner.spec.at[1] + prop.pos.y + bob + this.light.y * drift * 0.5,
      prop.pos.z,
    );
    const grown = prop.size * mix(prop.live === "draw" ? 1 : 0.12, 1, prop.open);
    const breath = prop.live === "breathe" ? Math.sin(t * 2.1) * 0.022 : 0;
    prop.node.scale.set(grown * (1 - breath * 0.6), grown * (1 + breath), grown);
    const loose = 1 - prop.open;
    if (prop.faces) {
      prop.node.rotation.set(-this.rig.rotation.x * 0.8, -this.rig.rotation.y * 0.8, Math.sin(t * 0.9) * 0.02);
    } else {
      prop.node.rotation.set(
        prop.turn.x + loose * 1.6 * Math.sign(prop.turn.x) + Math.sin(t * 0.7) * prop.float * 0.35,
        prop.turn.y + loose * 1.9 * Math.sign(prop.turn.y) + Math.cos(t * 0.6) * prop.float * 0.4,
        prop.turn.z + loose * 1.2 * Math.sign(prop.turn.z),
      );
    }
    const alpha = smooth(prop.open * 2.2);
    for (const material of prop.materials) {
      material.uniforms.uAlpha.value = alpha;
      const drawn = material.uniforms.uDrawn;
      if (drawn) drawn.value += ((wanted > 0.5 ? 1 : 0) - drawn.value) * (1 - Math.exp(-dt * 1.1));
    }
    if (prop.shadow) {
      const at = prop.node.position;
      const light = this.shared.uLight.value as THREE.Vector3;
      const wall = this.wall.position.z + 0.03;
      const reach = (at.z - wall) / Math.max(4, light.z - at.z);
      prop.shadow.visible = alpha > 0.02;
      prop.shadow.position.set(at.x + (at.x - light.x) * reach, at.y + (at.y - light.y) * reach, wall);
      prop.shadow.scale.set(prop.node.scale.x * (1 + reach), prop.node.scale.y * (1 + reach), 0.001);
      prop.shadow.rotation.set(0, 0, prop.faces ? 0 : prop.node.rotation.z);
    }
  }

  private paintRoom() {
    const s = THREE.MathUtils.clamp(this.stage, 0, EVENING);
    const from = Math.min(EVENING - 1, Math.floor(s));
    // night falls early, before amber and navy can mix to mud
    const t = from === EVENING - 1 ? smooth((s - from) / 0.55) : smooth(s - from);
    const { uLow, uHigh, uGlow, uFan, uStars, uNameA, uNameB, uBoxA, uBoxB, uPaintA, uPaintB } = this.wall.material.uniforms;
    (uLow.value as THREE.Vector3).lerpVectors(this.rooms[from].low, this.rooms[from + 1].low, t);
    (uHigh.value as THREE.Vector3).lerpVectors(this.rooms[from].high, this.rooms[from + 1].high, t);
    (uGlow.value as THREE.Vector3).lerpVectors(this.rooms[from].glow, this.rooms[from + 1].glow, t);
    uFan.value = mix(this.rooms[from].fan, this.rooms[from + 1].fan, t);
    uStars.value = mix(this.rooms[from].stars, this.rooms[from + 1].stars, t);

    // the names cross the wall with the things they belong to, only slower
    const width = this.renderer.domElement.width;
    const show = (stop: number, map: THREE.IUniform, box: THREE.IUniform, paint: THREE.IUniform) => {
      const name = this.names[stop - 1];
      const away = stop - s;
      const shown = name ? 1 - smooth((Math.abs(away) - 0.5) / 0.4) : 0;
      const color = this.rooms[THREE.MathUtils.clamp(stop, 0, EVENING)].name;
      (paint.value as THREE.Vector4).set(color.x, color.y, color.z, shown);
      if (!name) return;
      map.value = name.map;
      (box.value as THREE.Vector4).copy(name.box);
      (box.value as THREE.Vector4).x += Math.sign(away) * smooth(Math.abs(away)) * width * 0.9;
    };
    show(Math.floor(s), uNameA, uBoxA, uPaintA);
    show(Math.floor(s) + 1, uNameB, uBoxB, uPaintB);
  }

  private draw() {
    this.paintRoom();
    const stack = this.stacked();
    const evening = smooth(this.stage - LAST_STOP);
    const wide = this.camera.aspect > 1.05;
    const viewW = VIEW_H * this.camera.aspect;

    const near = wide ? Math.min((viewW * 0.55) / 9.8, 1.12) : (viewW * 0.94) / 9.8;
    const far = wide ? Math.min((viewW * 0.345) / 9.8, 0.8) : (viewW * 0.6) / 9.8;
    // the opened card needs room for what is behind it
    const opened = smooth(1 - Math.abs(this.stage - 2)) * (wide ? 0.07 : 0.17);
    let size = near * (1 - opened);
    let height = -0.45;
    const app = smooth(this.stage - 4);
    if (wide) {
      size = mix(size, Math.min(size, 1), app);
    } else {
      // between the name above and the words below, whatever the height of the screen
      const px = this.host.clientHeight / VIEW_H;
      const tall = mix(6.3, 8.3, app) * px;
      const top = mix(146, 128, app);
      const at = THREE.MathUtils.clamp(this.stage, 1, LAST_STOP) - 1;
      const [now, next] = [this.words[Math.floor(at)] ?? 240, this.words[Math.ceil(at)] ?? 240];
      const free = window.innerHeight - top - mix(now, next, at % 1) - 44;
      size = Math.min(size * (1 + app * 0.17), Math.max(0.2, free / tall));
      const centre = top + size * tall * 0.5 + Math.max(0, free - size * tall) * 0.35;
      height = VIEW_H / 2 - centre / px + 0.35 * size * app;
    }
    this.rig.scale.setScalar(mix(size, far * (1 - opened), stack));
    this.rig.position.set(
      wide ? mix(viewW * 0.17, viewW * 0.215, stack) : 0,
      mix(height, wide ? -0.35 : VIEW_H * 0.17, stack),
      0,
    );
    const sway = Math.sin(this.time * 0.35) * 0.014;
    const s = THREE.MathUtils.clamp(this.stage, 0, EVENING);
    const from = Math.min(EVENING - 1, Math.floor(s));
    const pose = this.rooms[from].pose.map((angle, i) => mix(angle, this.rooms[from + 1].pose[i], smooth(s - from)));
    this.rig.rotation.set(
      mix(pose[0], 0.36, stack) + this.pitch.v,
      THREE.MathUtils.clamp(mix(pose[1], -0.76, stack) + this.yaw.v + sway, -1.02, 1),
      mix(pose[2], 0, stack),
    );
    this.camera.position.set(0, 0, DISTANCE);
    this.rig.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.camLocal.copy(this.camera.position);
    this.rig.worldToLocal(this.camLocal);
    const light = (this.shared.uLight.value as THREE.Vector3).set(this.light.x, this.light.y + 2, 17);
    this.rig.localToWorld(this.lamp.value.copy(light)).sub(this.camera.position);

    const wallZ = mix(-7.6, -10.5, stack);
    this.wall.position.z = wallZ;
    this.wall.material.uniforms.uWallZ.value = wallZ;
    this.wall.material.uniforms.uNight.value = evening;
    this.wall.material.uniforms.uClear.value = wide ? 0 : 0.42; // words stand under the glass there

    const rects = this.shared.uRect.value as THREE.Vector4[];
    const gels = this.shared.uGel.value as THREE.Vector4[];
    const planes = this.shared.uPlane.value as THREE.Vector2[];
    const place = THREE.MathUtils.clamp(this.stage, 1, LAST_STOP) - 1;
    this.sheets
      .map((sheet, i) => {
        const away = sheet.group - place;
        const near01 = smooth(1 - Math.abs(away));
        const shown = Math.max(stack, away < 0 ? 1 - smooth((-away - 0.55) / 0.4) : 1 - smooth((away - 0.55) / 0.45));
        sheet.alpha = shown;
        sheet.mesh.visible = shown > 0.02;
        const { uniforms } = sheet.mesh.material;
        uniforms.uAlpha.value = shown;
        // stacked, the pictures are film: colour and light pass through them
        const solid = sheet.spec.layer === "shipped" ? 0.96 : mix(0.7, 0.92, sheet.lift);
        uniforms.uInk.value = mix(mix(0.8, 1, near01), solid, stack) * (1 - evening * 0.14);
        uniforms.uEdge.value = evening * 0.75;
        const lit = sheet.spec.layer === "shipped" ? 0 : 1;
        uniforms.uLamp.value = lit * Math.max(near01 * (1 - stack) * 0.5, sheet.lift * stack * 0.45, evening * 0.8);
        (uniforms.uOffset.value as THREE.Vector3).copy(sheet.pos);
        sheet.mesh.position.copy(sheet.pos);
        const size = mix(1, sheet.spec.shrink ?? 1, stack);
        sheet.mesh.scale.setScalar(size);
        uniforms.uSize.value = size;
        rects[i].set(sheet.pos.x, sheet.pos.y, sheet.half.x * size, sheet.half.y * size);
        gels[i].set(sheet.gel.x, sheet.gel.y, sheet.gel.z, sheet.gel.w * shown);
        planes[i].set(sheet.pos.z, sheet.spec.radius * size);
        return { node: sheet.mesh as THREE.Object3D, z: sheet.pos.z };
      })
      .concat(this.props.filter((prop) => prop.node.visible).map((prop) => ({ node: prop.node, z: prop.node.position.z })))
      .sort((a, b) => a.z - b.z)
      .forEach(({ node }, order) => {
        node.renderOrder = order * 4 + 4;
        node.children.forEach((child, i) => {
          child.renderOrder = order * 4 + 4 + i;
        });
      });

    this.renderer.render(this.scene, this.camera);
  }

  start() {
    if (this.raf) return;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  dispose() {
    this.disposed = true;
    this.stop();
    for (const t of this.textures) t.dispose();
    this.dropProps();
    this.back?.dispose();
    this.scene.traverse((node) => {
      if (node instanceof THREE.Mesh) {
        node.geometry.dispose();
        (node.material as THREE.Material).dispose();
      }
    });
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
