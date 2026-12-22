import { CARD, IMAGE, type LayerId } from "./layers";

type Ctx = CanvasRenderingContext2D;

const FONT = '"Exploded Schibsted", "Helvetica Neue", sans-serif';
const INK = "#0d2439";
const TEXT = "#f9f6f0";
const MUTED = "#9a9791";
const LINE = "rgba(255,255,255,0.1)";
const BLUE = "#8fb8ff";

const PROMPT =
  "Tote bag mockup, soft cream canvas, front-facing studio shot on pale blue backdrop. Print design: a horizontal horizon composition, bottom third is a calm sea in two shades of blue with simple wave lines, middle features three round thúng chai (Vietnamese basket boats) as perfect circles with tiny silhouette fishermen, top is a huge pale peach rising sun taking up the upper half.";

/* Lucide outlines (ISC), drawn on a 24 px grid. */
const ICONS = {
  copy: ["M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2z", "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
  more: ["M5 12h.01", "M12 12h.01", "M19 12h.01"],
  redo: ["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8", "M3 3v5h5"],
  bolt: ["M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"],
  imagePlus: ["M16 5h6", "M19 2v6", "M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5", "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21", "M11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0"],
  image: ["M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z", "m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21", "M11 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0"],
  alert: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M12 8v4", "M12 16h.01"],
  stop: ["M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0", "M9 9h6v6H9z"],
  next: ["M21 4v16", "M6.029 4.285A2 2 0 0 0 3 6v12a2 2 0 0 0 3.029 1.715l9.997-5.998a2 2 0 0 0 .003-3.432z"],
  trash: ["M3 6h18", "M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6", "M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"],
} as const;

function icon(ctx: Ctx, name: keyof typeof ICONS, x: number, y: number, size: number, color: string, width = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.strokeStyle = color;
  ctx.lineWidth = name === "more" ? 3 : width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const d of ICONS[name]) ctx.stroke(new Path2D(d));
  ctx.restore();
}

function text(ctx: Ctx, value: string, x: number, y: number, size: number, color: string, weight = 400, align: CanvasTextAlign = "left", style = "") {
  ctx.font = `${style} ${weight} ${size}px ${FONT}`.trim();
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x, y);
  return ctx.measureText(value).width;
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, line = 1) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = line;
    ctx.stroke();
  }
}

function wrap(ctx: Ctx, value: string, width: number, maxLines: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > width && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    } else {
      line = next;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  else if (lines.length === maxLines) lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[ ,.]+$/, "")}…`;
  return lines;
}

function paragraph(ctx: Ctx, value: string, x: number, y: number, width: number, size: number, lead: number, color: string, maxLines: number, style = "", align: CanvasTextAlign = "left") {
  ctx.font = `${style} 400 ${size}px ${FONT}`.trim();
  const lines = wrap(ctx, value, width, maxLines);
  lines.forEach((line, i) => text(ctx, line, x, y + i * lead, size, color, 400, align, style));
  return y + lines.length * lead;
}

/* ── front card ─────────────────────────────────────────────── */

export type FrontHit = "regenerate" | "reuse" | "reference" | "menu" | "copy" | "next-frame" | "remove" | "cancel";

export type Rect = { x: number; y: number; w: number; h: number };

/** Pieces that lift off the front card. Card pixels, origin top left. */
export const PARTS = {
  image: { ...IMAGE },
  specs: { x: 12, y: 352, w: 246, h: 122 },
  actions: { x: 12, y: 486, w: 246, h: 138 },
  menu: { x: 84, y: 60, w: 186, h: 96 },
} satisfies Record<string, Rect>;

const ROW_H = 40;
const ACTIONS = [
  { hit: "regenerate", icon: "redo", label: "Regenerate" },
  { hit: "reuse", icon: "copy", label: "Reuse setup" },
  { hit: "reference", icon: "imagePlus", label: "Use as reference" },
] as const;

/** Hit areas for the front card, card pixels. */
export const HITS: Record<FrontHit, Rect & { part: "base" | "actions" | "menu" | "image" }> = {
  copy: { part: "base", x: 178, y: 20, w: 34, h: 34 },
  menu: { part: "base", x: 214, y: 20, w: 34, h: 34 },
  regenerate: { part: "actions", x: 18, y: 495, w: 234, h: ROW_H },
  reuse: { part: "actions", x: 18, y: 495 + ROW_H, w: 234, h: ROW_H },
  reference: { part: "actions", x: 18, y: 495 + ROW_H * 2, w: 234, h: ROW_H },
  "next-frame": { part: "menu", x: 90, y: 66, w: 174, h: 42 },
  cancel: { part: "image", x: IMAGE.x + IMAGE.w / 2 - 50, y: 368, w: 100, h: 36 },
  remove: { part: "menu", x: 90, y: 108, w: 174, h: 42 },
};

export function drawFrontBase(ctx: Ctx, hover: FrontHit | null, menuOpen: boolean) {
  ctx.clearRect(0, 0, CARD.w, CARD.h);
  box(ctx, 0.5, 0.5, CARD.w - 1, CARD.h - 1, CARD.r, undefined, LINE);
  text(ctx, "Prompt", 24, 42, 13, MUTED, 600);
  if (hover === "copy") box(ctx, 178, 20, 34, 34, 9, "rgba(255,255,255,0.09)");
  if (hover === "menu" || menuOpen) box(ctx, 214, 20, 34, 34, 9, "rgba(255,255,255,0.12)");
  icon(ctx, "copy", 187, 29, 16, "#d8d4cd");
  icon(ctx, "more", 222, 28, 18, "#d8d4cd");
  const end = paragraph(ctx, PROMPT, 24, 80, 222, 15, 22.5, "#eeeae3", 5);
  text(ctx, "Show more", 24, end + 6, 13, BLUE, 500);
  ctx.fillStyle = LINE;
  ctx.fillRect(270, 20, 1, 600);
}

export function drawFrontParts(ctx: Ctx, hover: FrontHit | null, withMenu = true) {
  ctx.clearRect(0, 0, CARD.w, CARD.h);
  const rows: [string, string][] = [["Model", "Nano Banana 2"], ["Aspect", "1:1"], ["Size", "1K"], ["Source", "Feed"]];
  rows.forEach(([key, value], i) => {
    const y = 380 + i * 25;
    text(ctx, key, 24, y, 13, MUTED);
    text(ctx, value, 92, y, 13, TEXT, 500);
  });
  ACTIONS.forEach((action, i) => {
    const y = 495 + i * ROW_H;
    const on = hover === action.hit;
    if (i === 0 || on) box(ctx, 18, y + 2, 234, ROW_H - 4, 10, on ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.065)");
    icon(ctx, action.icon, 30, y + 12, 16, TEXT);
    text(ctx, action.label, 58, y + 25, 14, TEXT, 500);
    if (i === 0) icon(ctx, "bolt", 226, y + 13.5, 13, BLUE, 2.2);
  });
  if (!withMenu) return;
  box(ctx, PARTS.menu.x + 0.5, PARTS.menu.y + 0.5, PARTS.menu.w - 1, PARTS.menu.h - 1, 13, undefined, "rgba(255,255,255,0.14)");
  if (hover === "next-frame") box(ctx, 90, 66, 174, 40, 8, "rgba(255,255,255,0.1)");
  if (hover === "remove") box(ctx, 90, 110, 174, 40, 8, "rgba(255,255,255,0.1)");
  icon(ctx, "next", 101, 78, 16, TEXT);
  text(ctx, "Next frame", 128, 91, 14, TEXT, 500);
  icon(ctx, "bolt", 242, 80, 12, BLUE, 2.2);
  icon(ctx, "trash", 101, 121, 16, "#f98a80");
  text(ctx, "Remove from feed", 128, 134, 14, "#f98a80", 500);
}

/** The picture tile; `elapsed` is null when the result is on screen. */
export function drawFrontImage(ctx: Ctx, image: CanvasImageSource, elapsed: number | null) {
  ctx.clearRect(0, 0, CARD.w, CARD.h);
  if (elapsed === null) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(IMAGE.x, IMAGE.y, IMAGE.w, IMAGE.h, 12);
    ctx.clip();
    ctx.drawImage(image, IMAGE.x, IMAGE.y, IMAGE.w, IMAGE.h);
    ctx.restore();
    return;
  }
  generatingCopy(ctx, `${elapsed}s`, INK);
}

/* ── sheets: one ink on coloured acrylic ────────────────────── */

function generatingCopy(ctx: Ctx, clock: string, ink: string) {
  const cx = IMAGE.x + IMAGE.w / 2;
  text(ctx, "Generating image", cx, 292, 19, ink, 600, "center");
  text(ctx, "Nano Banana 2 is generating your image.", cx, 319, 14, ink, 400, "center");
  text(ctx, clock, cx, 349, 14, ink, 600, "center");
  box(ctx, cx - 50, 368, 100, 36, 18, "rgba(255,255,255,0.4)", ink, 1.4);
  icon(ctx, "stop", cx - 34, 378, 16, ink);
  text(ctx, "Cancel", cx - 11, 391, 14, ink, 600);
}

/** The picture as a one-colour halftone, the way a sheet of film would carry it. */
function halftone(ctx: Ctx, image: CanvasImageSource, ink: string, alpha: number) {
  const cells = 92;
  const probe = document.createElement("canvas");
  probe.width = probe.height = cells;
  const p = probe.getContext("2d", { willReadFrequently: true });
  if (!p) return;
  p.drawImage(image, 0, 0, cells, cells);
  const data = p.getImageData(0, 0, cells, cells).data;
  const step = IMAGE.w / cells;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(IMAGE.x, IMAGE.y, IMAGE.w, IMAGE.h, 12);
  ctx.clip();
  ctx.fillStyle = ink;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const i = (y * cells + x) * 4;
      const lum = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 255;
      const r = Math.sqrt(Math.max(0, 0.94 - lum)) * step * 0.7;
      if (r < 0.35) continue;
      const cx = IMAGE.x + (x + 0.5 + (y % 2 ? 0.25 : -0.25)) * step;
      const cy = IMAGE.y + (y + 0.5) * step;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
    }
  }
  ctx.fill();
  ctx.restore();
}

function sheetFrame(ctx: Ctx, ink: string) {
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = ink;
  ctx.fillRect(270, 20, 1.2, 600);
  ctx.globalAlpha = 1;
}

function pill(ctx: Ctx, label: string, x: number, y: number, w: number, h: number, ink: string, options: { icon?: keyof typeof ICONS; solid?: boolean; size?: number; clip?: boolean; r?: number } = {}) {
  const { solid = false, size = 14, clip = false, r = h / 2 } = options;
  box(ctx, x, y, w, h, r, solid ? ink : "rgba(255,255,255,0.22)", ink, 1.3);
  ctx.font = `600 ${size}px ${FONT}`;
  const iconW = options.icon ? size + 5 : 0;
  const tw = ctx.measureText(label).width + iconW;
  const color = solid ? "#ffffff" : ink;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x + 1, y, w - 2, h, r);
  ctx.clip();
  // the cut label starts on the left and runs out of the pill, as it did in the product
  const tx = clip ? x + 5 : x + (w - tw) / 2;
  if (options.icon) icon(ctx, options.icon, tx, y + (h - size) / 2, size, color, 2.2);
  text(ctx, label, tx + iconW, y + h / 2 + size * 0.35, size, color, 600);
  ctx.restore();
}

export function drawSheet(ctx: Ctx, id: Exclude<LayerId, "shipped">, image: CanvasImageSource) {
  ctx.clearRect(0, 0, CARD.w, CARD.h);

  if (id === "skeleton") {
    drawSkeleton(ctx);
    return;
  }

  sheetFrame(ctx, INK);

  if (id === "generating" || id === "failed") {
    text(ctx, "Prompt", 24, 42, 13, INK, 600);
    paragraph(ctx, PROMPT, 24, 80, 222, 15, 22.5, INK, 5);
    box(ctx, IMAGE.x, IMAGE.y, IMAGE.w, IMAGE.h, 12, undefined, INK, 1.4);
  }

  if (id === "generating") generatingCopy(ctx, "4s", INK);

  if (id === "failed") {
    const cx = IMAGE.x + IMAGE.w / 2;
    icon(ctx, "alert", cx - 13, 226, 26, INK);
    text(ctx, "Image failed to generate.", cx, 284, 19, INK, 600, "center");
    paragraph(ctx, "The model didn't return a result. Try again or choose another model.", cx, 312, 330, 14, 21, INK, 3, "", "center");
    text(ctx, "Your reserved 5 cr. were returned.", cx, 362, 14, INK, 600, "center");
    pill(ctx, "Retry image", cx - 62, 382, 124, 38, INK, { solid: true });
    const w = text(ctx, "Report a problem", cx, 449, 13, INK, 500, "center");
    ctx.fillStyle = INK;
    ctx.fillRect(cx - w / 2, 453, w, 1);
  }

  if (id === "pills") {
    text(ctx, "Prompt", 24, 42, 13, INK, 600);
    paragraph(ctx, PROMPT, 32, 78, 206, 15, 22.5, INK, 7, "italic");
    halftone(ctx, image, INK, 0.62);
    pill(ctx, "Origin: Feed", 20, 400, 232, 32, INK);
    pill(ctx, "Nano Banana 2", 20, 437, 232, 32, INK);
    pill(ctx, "1:1", 20, 474, 74, 32, INK, { icon: "image" });
    pill(ctx, "Extend from here", 20, 511, 113, 32, INK, { clip: true });
    pill(ctx, "Reuse setup", 139, 511, 113, 32, INK, { size: 13.5 });
    pill(ctx, "Regenerate", 20, 548, 113, 32, INK, { size: 13.5 });
    pill(ctx, "Next frame", 139, 548, 113, 32, INK, { size: 13.5 });
    pill(ctx, "Remove", 20, 585, 113, 32, INK, { solid: true, size: 13.5 });
  }

  if (id === "chips") {
    text(ctx, "PROMPT", 24, 40, 11, INK, 600);
    paragraph(ctx, PROMPT, 32, 70, 206, 13, 18.5, INK, 17, "italic");
    halftone(ctx, image, INK, 0.62);
    const s = { size: 11.5, r: 5 };
    pill(ctx, "Origin: Feed", 20, 484, 98, 26, INK, { ...s, solid: true });
    pill(ctx, "Nano Banana 2", 20, 516, 112, 26, INK, s);
    pill(ctx, "1:1", 138, 516, 48, 26, INK, s);
    pill(ctx, "Rerun", 20, 548, 64, 26, INK, s);
    pill(ctx, "Next Frame", 90, 548, 90, 26, INK, s);
    pill(ctx, "Reuse prompt", 20, 580, 102, 26, INK, s);
    pill(ctx, "Delete card", 128, 580, 92, 26, INK, s);
  }
}

function dimension(ctx: Ctx, x1: number, y1: number, x2: number, y2: number, label: string) {
  const flat = y1 === y2;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  for (const [x, y] of [[x1, y1], [x2, y2]]) {
    ctx.moveTo(x - (flat ? 0 : 5), y - (flat ? 5 : 0));
    ctx.lineTo(x + (flat ? 0 : 5), y + (flat ? 5 : 0));
  }
  ctx.stroke();
  text(ctx, label, (x1 + x2) / 2 + (flat ? 0 : 10), (y1 + y2) / 2 + (flat ? -8 : 4), 13, INK, 600, flat ? "center" : "left");
}

function drawSkeleton(ctx: Ctx) {
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = INK;
  for (let x = 20; x < CARD.w; x += 20) ctx.fillRect(x, 0, 0.8, CARD.h);
  for (let y = 20; y < CARD.h; y += 20) ctx.fillRect(0, y, CARD.w, 0.8);
  ctx.restore();
  box(ctx, 20, 20, 226, 600, 2, "rgba(255,255,255,0.35)", INK, 1.5);
  box(ctx, IMAGE.x, IMAGE.y, IMAGE.w, IMAGE.h, 12, "rgba(255,255,255,0.35)", INK, 1.5);
  ctx.strokeStyle = INK;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(IMAGE.x + 4, IMAGE.y + 4);
  ctx.lineTo(IMAGE.x + IMAGE.w - 4, IMAGE.y + IMAGE.h - 4);
  ctx.moveTo(IMAGE.x + IMAGE.w - 4, IMAGE.y + 4);
  ctx.lineTo(IMAGE.x + 4, IMAGE.y + IMAGE.h - 4);
  ctx.stroke();
  ctx.globalAlpha = 1;
  dimension(ctx, 20, 308, 270, 308, "250 px");
  dimension(ctx, IMAGE.x, 560, IMAGE.x + IMAGE.w, 560, "all remaining width");

  // reading path: result → prompt → next step
  const stops: [number, number, string][] = [[594, 250, "Result"], [130, 110, "Prompt"], [130, 530, "Next step"]];
  ctx.strokeStyle = "#e2571e";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(594, 250);
  ctx.bezierCurveTo(480, 70, 300, 60, 130, 110);
  ctx.bezierCurveTo(10, 190, 10, 430, 130, 530);
  ctx.stroke();
  stops.forEach(([x, y, label]) => {
    ctx.font = `600 15px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    box(ctx, x - w / 2, y - 17, w, 34, 17, "#e2571e");
    text(ctx, label, x, y + 5, 15, "#ffffff", 600, "center");
  });
}

/** The whole front card on one canvas, for the page without motion. */
export function drawFrontStill(ctx: Ctx, image: CanvasImageSource) {
  const scale = ctx.canvas.width / CARD.w;
  const layers = [
    (c: Ctx) => drawFrontBase(c, null, false),
    (c: Ctx) => drawFrontParts(c, null, false),
    (c: Ctx) => drawFrontImage(c, image, null),
  ];
  for (const paint of layers) {
    const piece = makeCanvas(scale);
    paint(piece.ctx);
    ctx.drawImage(piece.canvas, 0, 0, CARD.w, CARD.h);
  }
}

/* ── assets ─────────────────────────────────────────────────── */

export async function loadCardAssets(): Promise<HTMLImageElement> {
  const fonts = [400, 500, 600].map(async (weight) => {
    const face = new FontFace("Exploded Schibsted", `url(/lab/exploded/schibsted-grotesk-${weight}-latin.woff2)`, { weight: String(weight) });
    document.fonts.add(await face.load());
  });
  const image = new Image();
  image.src = "/lab/exploded/tote.jpg";
  await Promise.all([image.decode(), ...fonts]);
  return image;
}

export function makeCanvas(scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(CARD.w * scale);
  canvas.height = Math.round(CARD.h * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas is unavailable");
  ctx.scale(scale, scale);
  return { canvas, ctx };
}
