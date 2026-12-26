/** The home page is one walk through the work, in the order it happened. */
export type StopId = "broker" | "phosphene" | "signalops" | "roomboard" | "ios";

export type StopLink = { label: string; href: string };

export type Stop = {
  id: StopId;
  title: string;
  when: string;
  text: string;
  /** what the visitor is looking at, when the picture needs an explanation */
  caption?: string;
  links: StopLink[];
  still: { src: string; alt: string; width: number; height: number }[];
};

export const STOPS: Stop[] = [
  {
    id: "broker",
    title: "Broker Online Exchange",
    when: "2021 to 2026, lead frontend",
    text: "Energy brokers run their customers, quotes and contracts in it. I led two engineers for nearly five years. After AppDirect acquired the company, we moved the platform to a new design system in slices while features kept shipping.",
    caption: "Screen redrawn from the company's public walkthrough.",
    links: [{ label: "Read the case study", href: "/work/broker-online-exchange" }],
    still: [{ src: "/story/broker.webp", alt: "Customer profile with quotes in Broker Online Exchange", width: 1672, height: 940 }],
  },
  {
    id: "phosphene",
    title: "Phosphene",
    when: "2024 to now, founder",
    text: "While leading that team I started a product of my own: AI images and video, on web and iOS. I design it, build it and run it, including payments, servers and support. This is its result card, with the states and earlier versions behind it.",
    links: [
      { label: "Take the card apart", href: "/lab/exploded" },
      { label: "Read the case study", href: "/work/phosphene" },
      { label: "Open Phosphene", href: "https://phosphene.cc" },
    ],
    still: [{ src: "/lab/exploded/opened.jpg", alt: "The Phosphene result card in front of its earlier versions", width: 1600, height: 900 }],
  },
  {
    id: "signalops",
    title: "SignalOps",
    when: "2026, my own product",
    text: "Phosphene depends on several AI providers, and each one fails in its own way. SignalOps shows which provider is slow, which jobs it hit and what rerouting them would change. Phosphene was the first product to send it real events.",
    caption: "Screen shows sample data.",
    links: [
      { label: "Read the case study", href: "/work/signalops" },
      { label: "Open SignalOps", href: "https://signalops.cc" },
    ],
    still: [{ src: "/story/signalops.webp", alt: "SignalOps dashboard with throughput and latency charts", width: 1440, height: 900 }],
  },
  {
    id: "roomboard",
    title: "Roomboard",
    when: "2026, my own product",
    text: "Design feedback tends to scatter across screenshots, chats and file links. Roomboard keeps the pictures, the comments and the decision in one private room. People join from a link with just a name.",
    links: [
      { label: "Read the case study", href: "/work/roomboard" },
      { label: "Open Roomboard", href: "https://roomboard.online" },
    ],
    still: [{ src: "/story/roomboard.webp", alt: "A Roomboard canvas with connected cards and comments", width: 1600, height: 1000 }],
  },
  {
    id: "ios",
    title: "Five apps on the App Store",
    when: "My own products, iPhone",
    text: "Phosphene turns your photos into finished looks and videos. Frume cuts a photograph into a puzzle. In Hatchling you hatch a creature and raise it. Inkprint draws a tattoo and prints the stencil at true size. Sleepy AGI tells the day's AI and tech news as a calm audio briefing. I designed, built and published all five.",
    links: [
      { label: "Phosphene", href: "https://apps.apple.com/app/id6787385939" },
      { label: "Frume", href: "https://apps.apple.com/app/id1639767109" },
      { label: "Hatchling", href: "https://apps.apple.com/app/id6814337355" },
      { label: "Inkprint", href: "https://apps.apple.com/app/id6817196456" },
      { label: "Sleepy AGI", href: "https://apps.apple.com/app/id6788091465" },
    ],
    still: [
      { src: "/story/phosphene-ios.webp", alt: "Phosphene template catalog", width: 780, height: 1620 },
      { src: "/story/frume-game.webp", alt: "A penguin photo being put together in Frume", width: 780, height: 1620 },
      { src: "/story/hatchling.webp", alt: "A hatched creature at home in Hatchling", width: 780, height: 1620 },
      { src: "/story/inkprint.webp", alt: "A tiger tattoo tried on an upper arm in Inkprint", width: 780, height: 1620 },
      { src: "/story/sleepy-agi.webp", alt: "Sleepy AGI playing tonight's episode", width: 780, height: 1620 },
    ],
  },
];

/** fan: how strongly the glass throws its colour across the wall. None where the mix turns brown. */
type Room = { low: string; high: string; glow: string; fan: number };

/** The wall takes the colour of what stands in front of it: morning first, evening last. */
export const ROOMS: Room[] = [
  { low: "#dbe5f6", high: "#f7f6fa", glow: "#fff4e2", fan: 1 },
  { low: "#8dbde2", high: "#cfe5f4", glow: "#fff4dc", fan: 0.7 },
  { low: "#eaa98a", high: "#f8dcc8", glow: "#fff1d2", fan: 0 },
  { low: "#8ac9af", high: "#d2ecdd", glow: "#fffbd8", fan: 0.7 },
  { low: "#a9a0de", high: "#dedaf5", glow: "#ffe8ee", fan: 0.7 },
  { low: "#f6cd83", high: "#fdedc9", glow: "#fff8e2", fan: 0 },
  { low: "#10183a", high: "#3a4478", glow: "#f08a55", fan: 1 },
];

export const EVENING = ROOMS.length - 1;
