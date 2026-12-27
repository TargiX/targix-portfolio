/** The home page is one walk through the work: products first, then the apps, ending at night. */
export type StopId =
  | "broker"
  | "phosphene"
  | "signalops"
  | "roomboard"
  | "phosphene-app"
  | "frume"
  | "hatchling"
  | "inkprint"
  | "sleepy-agi";

export type StopLink = { label: string; href: string };

export type Stop = {
  id: StopId;
  title: string;
  when: string;
  /** the one sentence to read when nothing else is read */
  lead: string;
  text?: string;
  /** what the visitor is looking at, when the picture needs an explanation */
  caption?: string;
  /** a phone in the scene, with the store as its only link */
  app?: boolean;
  links: StopLink[];
  still: { src: string; alt: string; width: number; height: number };
};

const PHONE = { width: 880, height: 1913 };

export const STOPS: Stop[] = [
  {
    id: "broker",
    title: "Broker Online Exchange",
    when: "2021 to 2026, lead frontend",
    lead: "Energy brokers run their customers, quotes and contracts in it.",
    text: "I led two engineers for nearly five years. After AppDirect acquired the company, we moved the platform to a new design system in slices while features kept shipping.",
    caption: "Screen redrawn from the company's public walkthrough.",
    links: [{ label: "Read the case study", href: "/work/broker-online-exchange" }],
    still: { src: "/story/broker.webp", alt: "Customer profile with quotes in Broker Online Exchange", width: 1672, height: 940 },
  },
  {
    id: "phosphene",
    title: "Phosphene",
    when: "2024 to now, founder",
    lead: "AI pictures, short films and small games, on web and iPhone.",
    text: "I design it, build it and run it, including payments, servers and support. This is its result card, with the states and earlier versions behind it.",
    links: [
      { label: "Take the card apart", href: "/lab/exploded" },
      { label: "Read the case study", href: "/work/phosphene" },
      { label: "Open Phosphene", href: "https://phosphene.cc" },
    ],
    still: { src: "/lab/exploded/opened.jpg", alt: "The Phosphene result card in front of its earlier versions", width: 1600, height: 900 },
  },
  {
    id: "signalops",
    title: "SignalOps",
    when: "2026, my own product",
    lead: "It shows which AI provider is slow, and what rerouting the jobs would change.",
    text: "Phosphene depends on several providers, and each one fails in its own way. It was the first product to send SignalOps real events.",
    caption: "Screen shows sample data.",
    links: [
      { label: "Read the case study", href: "/work/signalops" },
      { label: "Open SignalOps", href: "https://signalops.cc" },
    ],
    still: { src: "/story/signalops.webp", alt: "SignalOps dashboard with throughput and latency charts", width: 1440, height: 900 },
  },
  {
    id: "roomboard",
    title: "Roomboard",
    when: "2026, my own product",
    lead: "Pictures, comments and the decision, together in one private room.",
    text: "Design feedback tends to scatter across screenshots, chats and file links. Here people join from a link with just a name.",
    links: [
      { label: "Read the case study", href: "/work/roomboard" },
      { label: "Open Roomboard", href: "https://roomboard.online" },
    ],
    still: { src: "/story/roomboard.webp", alt: "A Roomboard canvas with connected cards and comments", width: 1600, height: 1000 },
  },
  {
    id: "phosphene-app",
    title: "Phosphene for iPhone",
    when: "On the App Store, 1 of 5",
    lead: "Pick a look, add a photo, and get a finished picture or a short video.",
    app: true,
    links: [{ label: "Open in the App Store", href: "https://apps.apple.com/app/id6787385939" }],
    still: { src: "/story/apps/phosphene.webp", alt: "A dog photo about to be brought to life in Phosphene", ...PHONE },
  },
  {
    id: "frume",
    title: "Frume",
    when: "On the App Store, 2 of 5",
    lead: "Any photo becomes a jigsaw puzzle, cut into 16 to 400 pieces.",
    app: true,
    links: [{ label: "Open in the App Store", href: "https://apps.apple.com/app/id1639767109" }],
    still: { src: "/story/apps/frume.webp", alt: "A penguin photo being put together in Frume", ...PHONE },
  },
  {
    id: "hatchling",
    title: "Hatchling",
    when: "On the App Store, 3 of 5",
    lead: "Hatch a creature, feed it, play with it, and choose how it grows.",
    app: true,
    links: [{ label: "Open in the App Store", href: "https://apps.apple.com/app/id6814337355" }],
    still: { src: "/story/apps/hatchling.webp", alt: "A hatched creature at home in Hatchling", ...PHONE },
  },
  {
    id: "inkprint",
    title: "Inkprint",
    when: "On the App Store, 4 of 5",
    lead: "Describe a tattoo, try it on, and print the stencil at true size.",
    app: true,
    links: [{ label: "Open in the App Store", href: "https://apps.apple.com/app/id6817196456" }],
    still: { src: "/story/apps/inkprint.webp", alt: "A tiger tattoo tried on an upper arm in Inkprint", ...PHONE },
  },
  {
    id: "sleepy-agi",
    title: "Sleepy AGI",
    when: "On the App Store, 5 of 5",
    lead: "The day's AI and tech news as a calm audio briefing for bedtime.",
    app: true,
    links: [{ label: "Open in the App Store", href: "https://apps.apple.com/app/id6788091465" }],
    still: { src: "/story/apps/sleepy.webp", alt: "Sleepy AGI playing tonight's episode", ...PHONE },
  },
];

type Room = {
  low: string;
  high: string;
  glow: string;
  /** how strongly the glass throws its colour across the wall */
  fan: number;
  /** the name on the wall */
  name: string;
  /** colour of the words on the page while this room is lit */
  words: "dark" | "light";
  stars?: number;
  /** pitch, yaw and roll of what stands in the room */
  pose?: [number, number, number];
};

/** Every room is painted for what stands in it. */
export const ROOMS: Room[] = [
  { low: "#dbe5f6", high: "#f7f6fa", glow: "#fff4e2", fan: 1, name: "#ffffff", words: "dark" },
  { low: "#3f9fee", high: "#7cc4ff", glow: "#d8efff", fan: 0.5, name: "#ffffff", words: "dark" },
  { low: "#ff8a5c", high: "#ffb48d", glow: "#ffe6c4", fan: 0, name: "#fff6ec", words: "dark" },
  { low: "#2fc592", high: "#74e3ba", glow: "#e6ffd8", fan: 0.5, name: "#ffffff", words: "dark" },
  { low: "#8f7bf7", high: "#b9abff", glow: "#ffe2f3", fan: 0.4, name: "#ffffff", words: "dark" },
  { low: "#9db4fb", high: "#c9d6ff", glow: "#fff3de", fan: 0, name: "#0b1026", words: "dark", pose: [0.06, -0.36, 0.03] },
  { low: "#04606b", high: "#0d8791", glow: "#5cc7bd", fan: 0, name: "#ffb48e", words: "light", pose: [0.1, -0.42, -0.045] },
  { low: "#0c2b20", high: "#1f5a3f", glow: "#7f9a3c", fan: 0, name: "#ffb43f", words: "light", pose: [0.03, -0.2, 0.02] },
  { low: "#ddd1bf", high: "#f3ebdf", glow: "#fffaf0", fan: 0, name: "#d6392b", words: "dark", pose: [0.08, -0.38, -0.03] },
  { low: "#0c0a26", high: "#2b2163", glow: "#5b459f", fan: 0, name: "#b7a2ff", words: "light", stars: 1, pose: [0.05, -0.3, 0.025] },
  { low: "#10183a", high: "#3a4478", glow: "#f08a55", fan: 1, name: "#ffffff", words: "light" },
];

export const POSE: [number, number, number] = [0.1, -0.3, 0];
export const EVENING = ROOMS.length - 1;
