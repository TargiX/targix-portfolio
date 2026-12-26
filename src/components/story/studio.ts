import * as THREE from "three";

import { drawFrontStill, drawSheet, loadCardAssets, makeCanvas } from "@/components/lab/exploded/draw-card";
import { CARD, LAYERS, type LayerId } from "@/components/lab/exploded/layers";
import { rgb, slab } from "@/components/lab/exploded/scene";
import { MAX_SHEETS, SHEET_FRAG, SHEET_VERT, WALL_FRAG, WALL_VERT } from "@/components/lab/exploded/shaders";

import { EVENING, ROOMS, STOPS, type StopId } from "./stops";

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
  /** height while everything is stacked, so a short sheet still shows over the others */
  rise?: number;
};

const glass = { radius: 0.3, depth: 0.2, density: 0.85, body: 0.16, frost: 1.6 };
/** Three phones above, two below; in the stack all five stand in one row at the back. */
const phone = { stop: "ios", w: 2.15, h: 4.2, ...glass, radius: 0.4, rise: 0.9 } as const;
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
  card("shipped", [-0.5, -0.35, 0.8], 0.14),
  { ...card("generating", [0.2, 0.2, -1], 0.1), foil: 1 },
  card("failed", [0.85, 0.75, -2.7], 0.1),
  card("chips", [1.5, 1.3, -4.4], 0.1),
  { stop: "signalops", w: 9.7, h: 6.2, ...glass, tint: "#35c08c", picture: "/story/signalops.webp", at: [0, 0, 0] },
  { stop: "roomboard", w: 9.7, h: 6.2, ...glass, tint: "#7d68f2", picture: "/story/roomboard.webp", at: [0, 0, 0] },
  { ...phone, tint: "#ff8f6a", picture: "/story/phosphene-ios.webp", at: [-2.55, 2.2, 0.4], row: -4 },
  { ...phone, tint: "#f2a72e", picture: "/story/frume-game.webp", at: [0, 2.2, 0], row: -2 },
  { ...phone, tint: "#2fc3a4", picture: "/story/hatchling.webp", at: [2.55, 2.2, -0.4], row: 0 },
  { ...phone, tint: "#e8506a", picture: "/story/inkprint.webp", at: [-1.28, -2.2, 0.2], row: 2 },
  { ...phone, tint: "#6b5be0", picture: "/story/sleepy-agi.webp", at: [1.28, -2.2, -0.2], row: 4 },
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
  const [tote, ...pictures] = await Promise.all([
    loadCardAssets(),
    ...SPECS.map((spec) => (spec.picture ? loadPicture(spec.picture) : Promise.resolve(null))),
  ]);
  return { tote, pictures };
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
  private rooms = ROOMS.map((room) => ({ low: rgb(room.low), high: rgb(room.high), glow: rgb(room.glow), fan: room.fan }));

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
        fragmentShader: WALL_FRAG,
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
        print = printPicture(spec, picture, spec.stop === "ios" ? scale * 1.4 : scale);
      } else {
        const sheet = makeCanvas(scale);
        if (spec.layer === "shipped") drawFrontStill(sheet.ctx, assets.tote);
        else if (spec.layer) drawSheet(sheet.ctx, spec.layer, assets.tote);
        print = sheet.canvas;
      }
      this.addSheet(spec, print);
    });

    this.resize();
    for (const sheet of this.sheets) sheet.pos.copy(this.targetFor(sheet));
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
    const mesh = new THREE.Mesh(slab(half, spec.radius, spec.depth), material);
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
  }

  private paintRoom() {
    const s = THREE.MathUtils.clamp(this.stage, 0, EVENING);
    const from = Math.min(EVENING - 1, Math.floor(s));
    // night falls early, before amber and navy can mix to mud
    const t = from === EVENING - 1 ? smooth((s - from) / 0.55) : smooth(s - from);
    const { uLow, uHigh, uGlow, uFan } = this.wall.material.uniforms;
    (uLow.value as THREE.Vector3).lerpVectors(this.rooms[from].low, this.rooms[from + 1].low, t);
    (uHigh.value as THREE.Vector3).lerpVectors(this.rooms[from].high, this.rooms[from + 1].high, t);
    (uGlow.value as THREE.Vector3).lerpVectors(this.rooms[from].glow, this.rooms[from + 1].glow, t);
    uFan.value = mix(this.rooms[from].fan, this.rooms[from + 1].fan, t);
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
    // two rows of phones are taller than one screen
    const phones = wide ? 0 : smooth(1 - Math.abs(this.stage - LAST_STOP));
    this.rig.scale.setScalar(mix(near, far, stack) * (1 - opened - phones * 0.1));
    this.rig.position.set(
      wide ? mix(viewW * 0.17, viewW * 0.215, stack) : 0,
      wide ? mix(-0.1, -0.35, stack) : VIEW_H * (mix(0.2, 0.17, stack) + phones * 0.02),
      0,
    );
    const sway = Math.sin(this.time * 0.35) * 0.014;
    this.rig.rotation.set(
      mix(0.1, 0.36, stack) + this.pitch.v,
      THREE.MathUtils.clamp(mix(-0.3, -0.76, stack) + this.yaw.v + sway, -1.02, 1),
      0,
    );
    this.camera.position.set(0, 0, DISTANCE);
    this.rig.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.camLocal.copy(this.camera.position);
    this.rig.worldToLocal(this.camLocal);
    (this.shared.uLight.value as THREE.Vector3).set(this.light.x, this.light.y + 2, 17);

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
        rects[i].set(sheet.pos.x, sheet.pos.y, sheet.half.x, sheet.half.y);
        gels[i].set(sheet.gel.x, sheet.gel.y, sheet.gel.z, sheet.gel.w * shown);
        planes[i].set(sheet.pos.z, sheet.spec.radius);
        return sheet;
      })
      .sort((a, b) => a.pos.z - b.pos.z)
      .forEach((sheet, order) => {
        sheet.mesh.renderOrder = order + 1;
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
    this.stop();
    for (const t of this.textures) t.dispose();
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
