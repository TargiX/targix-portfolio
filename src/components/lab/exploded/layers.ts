/** Every layer is a real state or a real earlier version of Phosphene's result card. */
export type LayerId = "shipped" | "generating" | "failed" | "pills" | "chips" | "skeleton";

export type Layer = {
  id: LayerId;
  name: string;
  note: string;
  date: string;
  /** acrylic colour, sRGB hex */
  tint: string;
  /** how strongly the sheet colours what is seen through it */
  density: number;
  /** 0 = clear, 1 = opaque */
  body: number;
  /** blur level of what is seen through it */
  frost: number;
};

export const LAYERS: Layer[] = [
  {
    id: "shipped",
    name: "The card people use",
    note: "The picture is the only thing that asks for attention. Settings read as a list, frequent actions as rows, and rare ones wait in the menu.",
    date: "Live since 30 September 2026",
    tint: "#171614",
    density: 1,
    body: 0.96,
    frost: 0,
  },
  {
    id: "generating",
    name: "Generating",
    note: "The wait happens on the card you are waiting for. Cancel sits under the clock, so the composer below keeps its shape.",
    date: "Live since 28 October 2026",
    tint: "#cdeff0",
    density: 0.7,
    body: 0.1,
    frost: 1.2,
  },
  {
    id: "failed",
    name: "Failed",
    note: "One explanation in one place: what happened, that the credits came back, and what to press next.",
    date: "Live since 28 October 2026",
    tint: "#ffa06b",
    density: 0.72,
    body: 0.2,
    frost: 2.4,
  },
  {
    id: "pills",
    name: "Replaced: equal pills",
    note: "Settings and actions wore the same pill, so facts looked clickable. At half width, “Extend from here” lost its last letter.",
    date: "Replaced 30 September 2026",
    tint: "#4db6d2",
    density: 0.7,
    body: 0.22,
    frost: 3,
  },
  {
    id: "chips",
    name: "Replaced: first chips",
    note: "Every control was a small chip, and violet competed with the product's blue. The violet went first, then the chips.",
    date: "Violet removed July 2026",
    tint: "#a18af7",
    density: 0.72,
    body: 0.24,
    frost: 3,
  },
  {
    id: "skeleton",
    name: "The skeleton",
    note: "A 250 px text column, and the picture takes the rest. The reading order is result, then prompt, then the next step.",
    date: "Desktop layout",
    tint: "#fff3df",
    density: 0.55,
    body: 0.22,
    frost: 1.5,
  },
];

export const CARD = { w: 914, h: 640, r: 18 } as const;
export const IMAGE = { x: 294, y: 20, w: 600, h: 600 } as const;
