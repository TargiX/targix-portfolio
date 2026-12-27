import * as THREE from "three";
import { toCreasedNormals } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { drawFrontBase, drawFrontImage, drawFrontParts, drawSheet, HITS, makeCanvas, PARTS, type FrontHit, type Rect } from "./draw-card";
import { CARD, IMAGE, LAYERS } from "./layers";
import { smoothRect } from "@/components/story/shape";

import { DAYLIGHT, MAX_SHEETS, SHEET_FRAG, SHEET_VERT, WALL_FRAG, WALL_VERT } from "./shaders";

const PX = 100; // card pixels per world unit
const FOV = 26;
const DISTANCE = 24;
const GAP = 1.75;
const OVERVIEW = 1; // stage index
const FIRST_FOCUS = 2;
const LAST_FOCUS = FIRST_FOCUS + LAYERS.length - 1;
export const STAGES = LAST_FOCUS + 2; // assembled, overview, one per layer, assembled

type PartName = keyof typeof PARTS;

type Sheet = {
  layer: number;
  part: PartName | null;
  centre: THREE.Vector2;
  half: THREE.Vector2;
  radius: number;
  depth: number;
  gel: THREE.Vector4;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  alpha: number;
};

type Callbacks = {
  onHover: (hit: FrontHit | null) => void;
  onAction: (hit: FrontHit) => void;
  /** screen position of each layer's top left corner, and how visible its label is */
  onLabels: (points: { x: number; y: number }[], opacity: number) => void;
  onTooSlow: () => void;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export function rgb(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  return new THREE.Vector3(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

export function slab(half: THREE.Vector2, radius: number, depth: number, smooth = false) {
  const bevel = Math.min(0.035, depth * 0.35);
  const w = half.x - bevel;
  const h = half.y - bevel;
  const r = Math.max(0.01, radius - bevel);
  const s = new THREE.Shape();
  if (smooth) {
    smoothRect(s, 0, 0, w, h, r);
  } else {
    s.moveTo(-w + r, -h);
    s.lineTo(w - r, -h);
    s.absarc(w - r, -h + r, r, -Math.PI / 2, 0, false);
    s.lineTo(w, h - r);
    s.absarc(w - r, h - r, r, 0, Math.PI / 2, false);
    s.lineTo(-w + r, h);
    s.absarc(-w + r, h - r, r, Math.PI / 2, Math.PI, false);
    s.lineTo(-w, -h + r);
    s.absarc(-w + r, -h + r, r, Math.PI, Math.PI * 1.5, false);
  }
  const geometry = new THREE.ExtrudeGeometry(s, {
    depth: depth - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geometry.translate(0, 0, -(depth - bevel * 2) / 2);
  return toCreasedNormals(geometry, 0.5);
}

function centreOf(rect: Rect) {
  return new THREE.Vector2((rect.x + rect.w / 2 - CARD.w / 2) / PX, -(rect.y + rect.h / 2 - CARD.h / 2) / PX);
}

export class ExplodedScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 200);
  private rig = new THREE.Group();
  private wall: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sheets: Sheet[] = [];
  private back: THREE.FramebufferTexture | null = null;
  private shared: Record<string, THREE.IUniform>;
  private textures: THREE.CanvasTexture[] = [];
  private base: ReturnType<typeof makeCanvas>;
  private parts: ReturnType<typeof makeCanvas>;
  private picture: ReturnType<typeof makeCanvas>;
  private baseTex: THREE.CanvasTexture;
  private partsTex: THREE.CanvasTexture;
  private pictureTex: THREE.CanvasTexture;

  private stageTarget = 0;
  private stage = 0;
  private pull = 0;
  private pullTarget = 0;
  private yaw = { v: 0, d: 0, t: 0 };
  private pitch = { v: 0, d: 0, t: 0 };
  private light = new THREE.Vector2(-3, 4);
  private lightTarget = new THREE.Vector2(-3, 4);
  private hover: FrontHit | null = null;
  private menuOpen = false;
  private generatingSince: number | null = null;
  private lastSecond = -1;
  private removedUntil = 0;
  private time = 0;
  private last = 0;
  private raf = 0;
  private dpr: number;
  private windowTime = 0;
  private windowFrames = 0;
  private windows = 0;
  private width = 1;
  private height = 1;
  private ray = new THREE.Raycaster();
  private camLocal = new THREE.Vector3();

  constructor(
    private host: HTMLElement,
    private image: HTMLImageElement,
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
      uLight: { value: new THREE.Vector3(-3, 4, 15) },
      uRect: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector4(0, 0, 0.1, 0.1)) },
      uGel: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector4(1, 1, 1, 0)) },
      uPlane: { value: Array.from({ length: MAX_SHEETS }, () => new THREE.Vector2(-100, 0.1)) },
    };

    const wall = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 260),
      new THREE.ShaderMaterial({
        vertexShader: WALL_VERT,
        fragmentShader: WALL_FRAG,
        uniforms: {
          ...this.shared,
          uWallZ: { value: 0 },
          uLow: { value: new THREE.Vector3(...DAYLIGHT.low) },
          uHigh: { value: new THREE.Vector3(...DAYLIGHT.high) },
          uGlow: { value: new THREE.Vector3(...DAYLIGHT.glow) },
          uFan: { value: 0 },
          uFanMid: { value: 8 },
          uNight: { value: 0 },
          uClear: { value: 0 },
        },
        depthWrite: false,
      }),
    );
    wall.frustumCulled = false;
    this.wall = wall;
    wall.renderOrder = -1;
    this.rig.add(wall);
    this.scene.add(this.rig);

    const scale = window.innerWidth < 768 ? 1.6 : 2.4;
    this.base = makeCanvas(scale);
    this.parts = makeCanvas(scale);
    this.picture = makeCanvas(scale);
    this.baseTex = this.texture(this.base.canvas);
    this.partsTex = this.texture(this.parts.canvas);
    this.pictureTex = this.texture(this.picture.canvas);
    this.redraw();
    this.redrawPicture(null);

    LAYERS.forEach((layer, i) => {
      let print = this.baseTex;
      if (layer.id !== "shipped") {
        const sheet = makeCanvas(scale);
        drawSheet(sheet.ctx, layer.id, image);
        print = this.texture(sheet.canvas);
      }
      this.addSheet({
        layer: i,
        part: null,
        rect: { x: 0, y: 0, w: CARD.w, h: CARD.h },
        radius: CARD.r / PX,
        depth: i === 0 ? 0.12 : 0.1,
        print,
        tint: layer.tint,
        density: layer.density,
        body: layer.body,
        frost: layer.frost,
        shade: i === 0 ? 0.9 : 0.5,
        foil: layer.id === "generating" ? 1 : 0,
      });
    });
    const dark = { density: 1, frost: 1, shade: 0.85, foil: 0, layer: 0 };
    this.addSheet({ ...dark, part: "image", rect: PARTS.image, radius: 0.12, depth: 0.09, print: this.pictureTex, tint: "#dfeef3", body: 0.85 });
    this.addSheet({ ...dark, part: "specs", rect: PARTS.specs, radius: 0.12, depth: 0.07, print: this.partsTex, tint: "#1b1a18", body: 0.95 });
    this.addSheet({ ...dark, part: "actions", rect: PARTS.actions, radius: 0.14, depth: 0.07, print: this.partsTex, tint: "#1b1a18", body: 0.95 });
    this.addSheet({ ...dark, part: "menu", rect: PARTS.menu, radius: 0.13, depth: 0.07, print: this.partsTex, tint: "#262421", body: 0.95 });

    this.resize();
    for (const sheet of this.sheets) sheet.pos.copy(this.targetFor(sheet));
  }

  /** Frosted sheets read the smaller mip levels, so rebuild them after each copy. */
  private blurLevels(texture: THREE.Texture) {
    const gl = this.renderer.getContext();
    const { __webglTexture: handle } = this.renderer.properties.get(texture) as { __webglTexture?: WebGLTexture };
    if (!handle) return;
    this.renderer.state.bindTexture(gl.TEXTURE_2D, handle);
    gl.generateMipmap(gl.TEXTURE_2D);
    this.renderer.state.unbindTexture();
  }

  private texture(canvas: HTMLCanvasElement) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.NoColorSpace;
    t.premultiplyAlpha = true;
    t.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures.push(t);
    return t;
  }

  private addSheet(o: {
    layer: number; part: PartName | null; rect: Rect; radius: number; depth: number; print: THREE.Texture;
    tint: string; density: number; body: number; frost: number; shade: number; foil: number;
  }) {
    const centre = centreOf(o.rect);
    const half = new THREE.Vector2(o.rect.w / 2 / PX, o.rect.h / 2 / PX);
    const tint = rgb(o.tint);
    const foilCentre = centreOf(IMAGE);
    const material = new THREE.ShaderMaterial({
      vertexShader: SHEET_VERT,
      fragmentShader: SHEET_FRAG,
      transparent: true,
      uniforms: {
        ...this.shared,
        uPrint: { value: o.print },
        uOffset: { value: new THREE.Vector3() },
        uSize: { value: 1 },
        uTint: { value: tint },
        uDensity: { value: o.density },
        uBody: { value: o.body },
        uFrost: { value: o.frost },
        uAlpha: { value: 1 },
        uFoil: { value: o.foil },
        uLamp: { value: 0 },
        uInk: { value: 1 },
        uEdge: { value: 0 },
        uFoilRect: { value: new THREE.Vector4(foilCentre.x - centre.x, foilCentre.y - centre.y, IMAGE.w / 2 / PX, IMAGE.h / 2 / PX) },
        uPrintRect: { value: new THREE.Vector4(o.rect.x / CARD.w, 1 - (o.rect.y + o.rect.h) / CARD.h, o.rect.w / CARD.w, o.rect.h / CARD.h) },
        uHalf: { value: half },
      },
    });
    const mesh = new THREE.Mesh(slab(half, o.radius, o.depth), material);
    // three.js draws back to front by renderOrder; each sheet first copies what
    // is already on screen, so glass is seen through glass.
    mesh.onBeforeRender = () => {
      if (!this.back) return;
      // three.js skips switching units when the texture is already bound, and the
      // copy would then land in whichever print was uploaded last
      this.renderer.state.activeTexture(this.renderer.getContext().TEXTURE0);
      this.renderer.copyFramebufferToTexture(this.back);
      this.blurLevels(this.back);
    };
    this.rig.add(mesh);
    this.sheets.push({
      layer: o.layer, part: o.part, centre, half, radius: o.radius, depth: o.depth, mesh,
      gel: new THREE.Vector4(tint.x, tint.y, tint.z, o.shade),
      pos: new THREE.Vector3(), vel: new THREE.Vector3(), target: new THREE.Vector3(), alpha: 1,
    });
  }

  /* ── state from the page ── */

  setStage(value: number) {
    this.stageTarget = value;
    if (value > 0.4 && value < STAGES - 1.4) this.closeMenu();
  }

  setLight(nx: number, ny: number) {
    this.lightTarget.set(nx * 9, ny * 6 + 1.5);
  }

  drag(dx: number, dy: number, live: boolean) {
    if (!live) {
      this.yaw.t = this.pitch.t = this.pullTarget = 0;
      return;
    }
    this.yaw.t = THREE.MathUtils.clamp(dx * 0.0032, -0.75, 0.75);
    this.pitch.t = THREE.MathUtils.clamp(dy * 0.0026, -0.5, 0.5);
    this.pullTarget = clamp01(Math.hypot(dx, dy) / 420);
  }

  setHover(hit: FrontHit | null) {
    if (hit === this.hover) return;
    this.hover = hit;
    this.redraw();
    this.callbacks.onHover(hit);
  }

  private closeMenu() {
    if (!this.menuOpen) return;
    this.menuOpen = false;
    this.redraw();
  }

  run(hit: FrontHit) {
    if (hit === "menu") {
      this.menuOpen = !this.menuOpen;
      this.redraw();
    } else {
      this.closeMenu();
    }
    if (hit === "regenerate" || hit === "next-frame") {
      this.generatingSince = this.time;
      this.lastSecond = -1;
    }
    if (hit === "cancel") {
      this.generatingSince = null;
      this.redrawPicture(null);
    }
    if (hit === "remove") this.removedUntil = this.time + 1.5;
    this.callbacks.onAction(hit);
  }

  hitAt(clientX: number, clientY: number): FrontHit | null {
    // buttons answer only while the front card faces the visitor
    const s = this.stage;
    const facing = s < 0.35 || s > STAGES - 1.35 || Math.abs(s - FIRST_FOCUS) < 0.4;
    if (!facing || this.pull > 0.2) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const at = new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.ray.setFromCamera(at, this.camera);
    const front = this.sheets.filter((sheet) => sheet.layer === 0 && sheet.mesh.visible);
    const found = this.ray.intersectObjects(front.map((sheet) => sheet.mesh), false)[0];
    if (!found) return null;
    const sheet = front.find((item) => item.mesh === found.object);
    if (!sheet) return null;
    const local = sheet.mesh.worldToLocal(found.point.clone());
    const x = (local.x + sheet.centre.x) * PX + CARD.w / 2;
    const y = CARD.h / 2 - (local.y + sheet.centre.y) * PX;
    for (const [name, area] of Object.entries(HITS) as [FrontHit, (typeof HITS)[FrontHit]][]) {
      if (area.part !== (sheet.part ?? "base")) continue;
      if (name === "cancel" && this.generatingSince === null) continue;
      if (x >= area.x && x <= area.x + area.w && y >= area.y && y <= area.y + area.h) return name;
    }
    return null;
  }

  private redraw() {
    drawFrontBase(this.base.ctx, this.hover, this.menuOpen);
    drawFrontParts(this.parts.ctx, this.hover);
    this.baseTex.needsUpdate = true;
    this.partsTex.needsUpdate = true;
  }

  private redrawPicture(elapsed: number | null) {
    drawFrontImage(this.picture.ctx, this.image, elapsed);
    this.pictureTex.needsUpdate = true;
  }

  /* ── layout ── */

  private phase() {
    const s = this.stage;
    const end = STAGES - 1;
    const open = smooth(s / OVERVIEW) * smooth(end - s);
    const focus = smooth(s - OVERVIEW) * smooth(end - s);
    const index = THREE.MathUtils.clamp(s - FIRST_FOCUS, 0, LAYERS.length - 1);
    return { open: Math.max(open, this.pull), focus, index };
  }

  private targetFor(sheet: Sheet) {
    const { open, focus, index } = this.phase();
    const i = sheet.layer;
    const passed = smooth(index - i) * focus;
    const t = sheet.target;
    t.set(
      sheet.centre.x - passed * 2.2,
      sheet.centre.y + passed * 11.5,
      -i * mix(0.13, GAP, open) + index * GAP * focus * open + passed * 1.2,
    );
    if (sheet.part) {
      // flush with the card while it is whole
      const rest = { image: 0.045, specs: 0.03, actions: 0.03, menu: 0.1 }[sheet.part];
      const lift = { image: 0.8, specs: 0.42, actions: 0.72, menu: 0 }[sheet.part];
      const near = focus * smooth(1 - Math.abs(index - i)); // calmer when it is being read
      t.z += rest + lift * open * (1 - near * 0.45);
      if (sheet.part === "menu" && this.menuOpen) t.z += 0.55;
    }
    if (i === 0 && this.time < this.removedUntil) {
      t.x -= 1.5;
      t.y += 9;
      t.z += 2;
    }
    return t;
  }

  resize() {
    this.width = this.host.clientWidth || 1;
    this.height = this.host.clientHeight || 1;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(this.width, this.height);
    this.camera.aspect = this.width / this.height;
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
    const dt = Math.min(raw, 1 / 30);
    this.step(dt);
    this.draw();
  };

  /** Lower the pixel count first; if that is not enough, hand over to the still page. */
  private watchSpeed(raw: number) {
    if (raw > 3) return; // the tab was in the background
    this.windowTime += raw;
    this.windowFrames++;
    if (this.windowTime < 1.2 || this.windowFrames < 3) return;
    const average = this.windowTime / this.windowFrames;
    const warmup = this.windows++ === 0; // shaders compile in the first one
    this.windowTime = this.windowFrames = 0;
    if (warmup || average < 1 / 34) return;
    if (average > 1 / 14 || (this.dpr <= 1 && average > 1 / 20)) {
      this.callbacks.onTooSlow();
    } else if (this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr - 0.5);
      this.resize();
    }
  }

  private step(dt: number) {
    this.time += dt;
    this.shared.uTime.value = this.time;
    this.stage += (this.stageTarget - this.stage) * (1 - Math.exp(-dt * 9));
    this.pull += (this.pullTarget - this.pull) * (1 - Math.exp(-dt * 12));
    this.light.lerp(this.lightTarget, 1 - Math.exp(-dt * 5));

    if (this.generatingSince !== null) {
      const elapsed = this.time - this.generatingSince;
      const done = elapsed > 3.2;
      const second = done ? -1 : Math.floor(elapsed);
      if (done || second !== this.lastSecond) {
        this.lastSecond = second;
        this.redrawPicture(done ? null : second);
      }
      if (done) this.generatingSince = null;
    }
    const picture = this.sheets.find((sheet) => sheet.part === "image");
    if (picture) picture.mesh.material.uniforms.uFoil.value = this.generatingSince === null ? 0 : 1;

    for (const axis of [this.yaw, this.pitch]) {
      axis.d += ((axis.t - axis.v) * 95 - axis.d * 13) * dt;
      axis.v += axis.d * dt;
    }

    for (const sheet of this.sheets) {
      const target = this.targetFor(sheet);
      // deeper sheets answer later, so the stack opens like a drawer
      const k = 150 - sheet.layer * 14;
      const c = 17 - sheet.layer * 0.8;
      for (const axis of ["x", "y", "z"] as const) {
        sheet.vel[axis] += ((target[axis] - sheet.pos[axis]) * k - sheet.vel[axis] * c) * dt;
        sheet.pos[axis] += sheet.vel[axis] * dt;
      }
      if (sheet.part === "menu") {
        sheet.alpha += ((this.menuOpen ? 1 : 0) - sheet.alpha) * (1 - Math.exp(-dt * 18));
        sheet.mesh.visible = sheet.alpha > 0.02;
        sheet.mesh.material.uniforms.uAlpha.value = sheet.alpha;
      }
    }
    // a spring can overshoot; sheets never pass through each other
    for (let i = 1; i < LAYERS.length; i++) {
      const front = this.sheets[i - 1].pos.z;
      if (this.sheets[i].pos.z > front - 0.12) this.sheets[i].pos.z = front - 0.12;
    }
    for (const sheet of this.sheets) {
      if (sheet.part) sheet.pos.z = Math.max(sheet.pos.z, this.sheets[0].pos.z + 0.028);
      sheet.mesh.position.copy(sheet.pos);
    }
  }

  private draw() {
    const { open, focus } = this.phase();
    const wide = this.camera.aspect > 1.05;
    const visibleH = 2 * DISTANCE * Math.tan((FOV * Math.PI) / 360);
    const visibleW = visibleH * this.camera.aspect;
    const cardW = CARD.w / PX;

    const fit = wide ? Math.min((visibleW * 0.56) / cardW, 1.08) : (visibleW * 0.9) / cardW;
    const overview = open * (1 - focus);
    const scale = fit * mix(mix(1, wide ? 0.72 : 0.6, overview), wide ? 0.88 : 0.98, focus);
    this.rig.scale.setScalar(scale);
    this.rig.position.set(
      wide ? mix(visibleW * 0.185, visibleW * mix(-0.045, 0.135, focus), open) : mix(0, -visibleW * 0.1, overview),
      wide ? mix(0, -1.35, overview) - focus * open * 0.35 : mix(visibleH * 0.17, visibleH * mix(0.02, 0.17, focus), open),
      0,
    );
    const sway = Math.sin(this.time * 0.35) * 0.012;
    this.rig.rotation.set(
      mix(0.02, mix(0.42, 0.24, focus), open) + this.pitch.v,
      // past about 57 degrees the wall would show its edge
      THREE.MathUtils.clamp(mix(-0.05, mix(-0.8, -0.46, focus), open) + this.yaw.v + sway, -1, 1),
      0,
    );
    this.camera.position.set(0, 0, DISTANCE);
    this.rig.updateMatrixWorld(true);
    this.camera.updateMatrixWorld();
    this.camLocal.copy(this.camera.position);
    this.rig.worldToLocal(this.camLocal);

    const light = this.shared.uLight.value as THREE.Vector3;
    light.set(this.light.x, this.light.y + 2, 17);

    const wallZ = this.sheets[LAYERS.length - 1].pos.z - mix(1.5, 3.2, open);
    this.wall.position.z = wallZ;
    this.wall.material.uniforms.uWallZ.value = wallZ;
    this.wall.material.uniforms.uFan.value = overview;
    this.wall.material.uniforms.uClear.value = wide ? 0 : 0.34; // words stand under the glass there

    const { index } = this.phase();
    const rects = this.shared.uRect.value as THREE.Vector4[];
    const gels = this.shared.uGel.value as THREE.Vector4[];
    const planes = this.shared.uPlane.value as THREE.Vector2[];
    const view = new THREE.Vector3();
    this.sheets
      .map((sheet, i) => {
        rects[i].set(sheet.pos.x, sheet.pos.y, sheet.half.x, sheet.half.y);
        gels[i].set(sheet.gel.x, sheet.gel.y, sheet.gel.z, sheet.gel.w * sheet.alpha * (1 - smooth((index - sheet.layer) * 1.4) * focus));
        planes[i].set(sheet.pos.z, sheet.radius);
        if (sheet.layer > 0) sheet.mesh.material.uniforms.uLamp.value = focus * smooth(1 - Math.abs(index - sheet.layer) * 1.3);
        (sheet.mesh.material.uniforms.uOffset.value as THREE.Vector3).copy(sheet.pos);
        return { sheet, z: sheet.pos.z };
      })
      .sort((a, b) => a.z - b.z)
      .forEach(({ sheet }, order) => {
        sheet.mesh.renderOrder = order + 1;
      });

    this.renderer.render(this.scene, this.camera);

    this.callbacks.onLabels(
      LAYERS.map((_, i) => {
        const sheet = this.sheets[i];
        view.set(sheet.pos.x - sheet.half.x, sheet.pos.y + sheet.half.y, sheet.pos.z);
        this.rig.localToWorld(view).project(this.camera);
        return { x: ((view.x + 1) / 2) * this.width, y: ((1 - view.y) / 2) * this.height };
      }),
      clamp01((overview - 0.75) * 4) * (this.stage > 0.5 ? 1 : 0),
    );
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
