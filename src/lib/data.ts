import { ANCHOR_DEPLOYED, ANCHOR_REPO_URL, ANCHOR_URL } from "@/lib/project-links";

export type CaseLink = { label: string; href: string };

export type Project = {
  index: string;
  year: string;
  role: string;
  title: string;
  blurb: string;
  tags: string[];
  links: CaseLink[];
  /** When present, the case-study link is wired to /work/<slug>. */
  caseSlug?: string;
  /** Small preview image shown beside the text on the home page card. */
  thumb?: string;
  /** Caption identifying the product evidence and personal contribution. */
  evidenceCaption?: string;
  /** Screens splayed as a fan in the media stage (mobile-style projects). */
  screens?: string[];
  /** Renders a live interactive demo in the media stage instead of images. */
  demo?: "phosphene" | "roomboard" | "broker";
};

// Featured work, ordered by depth of ownership and relevance to senior product roles.
export const FEATURED: Project[] = [
  {
    index: "①",
    year: "2021 – 2026",
    role: "Production · Lead Frontend",
    title: "Broker Online Exchange",
    blurb:
      "I led two engineers and owned frontend architecture for nearly five years. We shipped broker workflows and an incremental design-system migration; I also led bill extraction with editable human review.",
    tags: ["Vue 3", "React", "Design systems", "Complex SaaS", "AI review", "Team lead"],
    links: [
      { label: "public company site", href: "https://www.brokeronlinexchange.com/" },
      { label: "case study", href: "/work/broker-online-exchange" },
    ],
    caseSlug: "broker-online-exchange",
    thumb: "/work/broker/banner.webp",
    evidenceCaption: "Broker Online Exchange interface overview. My team built and maintained the frontend; the case study includes public product walkthroughs.",
  },
  {
    index: "②",
    year: "Ongoing",
    role: "Founder-led · Design + Engineering",
    title: "Phosphene",
    blurb:
      "My AI image product for web and iOS, built and operated end to end. It starts with templates and opens into graph-based tools for users who need more control.",
    tags: ["Nuxt 4", "Vue 3", "iOS", "AI workflows", "Product design", "Payments"],
    links: [
      { label: "phosphene.cc", href: "https://phosphene.cc" },
      { label: "App Store", href: "https://apps.apple.com/app/id6787385939" },
      { label: "case study", href: "/work/phosphene" },
    ],
    caseSlug: "phosphene",
    thumb: "/work/phosphene/phosphene-landing-showcase.jpg",
    evidenceCaption: "Phosphene landing page. I designed and built the web and iOS product, including payments and provider integration.",
  },
  {
    index: "③",
    year: "2026",
    role: "Independent product · Design + Engineering",
    title: "Roomboard",
    blurb:
      "A private canvas for reviewing landing pages and moodboards. I designed and built rooms, roles, comments, review states, and realtime collaboration.",
    tags: ["Next.js", "React", "Pixi.js", "Realtime", "Permissions", "Canvas UX"],
    links: [
      { label: "roomboard.online", href: "https://roomboard.online" },
      { label: "case study", href: "/work/roomboard" },
    ],
    caseSlug: "roomboard",
    thumb: "/work/roomboard/canvas-room.png",
    evidenceCaption: "A private review room with cards, comments, and sharing controls. I built the canvas and collaboration workflow.",
  },
];

// Smaller builds remain available without competing with the three main case studies.
export const MORE: Project[] = [
  {
    index: "④",
    year: "2026",
    role: "Independent system · React",
    title: "SignalOps",
    blurb:
      "A working incident dashboard for AI infrastructure, with provider health, guided replay, virtualized jobs, and routing controls.",
    links: [
      { label: "signalops.cc", href: "https://signalops.cc" },
      { label: "github", href: "https://github.com/TargiX/signalops" },
      { label: "case study", href: "/work/signalops" },
    ],
    tags: ["Next.js", "React", "Virtualized data", "Recharts"],
    caseSlug: "signalops",
    thumb: "/work/signalops/cockpit.png",
  },
  {
    index: "⑤",
    year: "2026 – now",
    role: "Independent product · Cross-platform",
    title: "Anchor",
    blurb:
      "A calm daily-ritual product shipped from one Next.js codebase to web, iOS, Android, and desktop.",
    tags: ["Next.js", "React", "Capacitor", "Electron"],
    links: [
      ...(ANCHOR_DEPLOYED ? [{ label: "anchorapp.cc", href: ANCHOR_URL }] : []),
      { label: "github", href: ANCHOR_REPO_URL },
      { label: "case study", href: "/work/anchor" },
    ],
    caseSlug: "anchor",
    thumb: "/work/anchor/anchor-laptop-hero.jpg",
  },
  {
    index: "⑥",
    year: "2026",
    role: "Full-stack product build · Vue",
    title: "TalentSignal",
    blurb:
      "An HR workspace for finding candidates, comparing profiles, messaging, and moderation.",
    tags: ["Nuxt 4", "Vue 3", "NestJS", "Search"],
    links: [
      { label: "live demo", href: "https://talentsignal.us" },
      { label: "github", href: "https://github.com/TargiX/TalentSignal" },
      { label: "case study", href: "/work/talentsignal" },
    ],
    caseSlug: "talentsignal",
    thumb: "/work/talentsignal/discover-desktop.png",
  },
  {
    index: "⑦",
    year: "2023 – 2026",
    role: "Independent system · Trading UI",
    title: "Injective Trading Terminal",
    blurb:
      "A Nuxt trading terminal for the Injective testnet with wallet state, live markets, order book, and candlestick charts.",
    tags: ["Nuxt 3", "TypeScript", "Trading UI", "gRPC-web"],
    links: [
      { label: "live app", href: "https://injective.ilyamoskovkin.com" },
      { label: "github", href: "https://github.com/TargiX/injective-testnet-dapp" },
      { label: "case study", href: "/work/injective" },
    ],
    caseSlug: "injective",
    thumb: "/work/injective/dashboard-dark.png",
  },
  {
    index: "⑧",
    year: "2025",
    role: "Solo · CMS marketing build",
    title: "Flux Sanity Site",
    blurb:
      "A small marketing-site build focused on turning polished comps into a CMS-driven landing-page system non-engineers can extend.",
    tags: ["Next.js", "Sanity CMS", "Vercel"],
    links: [
      { label: "live site", href: "https://sanity.ilyamoskovkin.com" },
      { label: "github", href: "https://github.com/TargiX/flux-sanity-site" },
      { label: "case study", href: "/work/flux-sanity-site" },
    ],
    caseSlug: "flux-sanity-site",
    thumb: "/work/flux-sanity/homepage.png",
  },
];


export const CONTACT = [
  { key: "email", label: "hello@ilyamoskovkin.com", href: "mailto:hello@ilyamoskovkin.com" },
  { key: "github", label: "github.com/TargiX", href: "https://github.com/TargiX" },
  {
    key: "linkedin",
    label: "linkedin.com/in/ilya-moskovkin",
    href: "https://www.linkedin.com/in/ilya-moskovkin-963ab85b/",
  },
  { key: "résumé", label: "Ilya_Moskovkin_CV.pdf", href: "/Ilya_Moskovkin_CV.pdf" },
] as const;


export const IOS_APPS: (Project & { imageAlt: string; decision: string })[] = [
  {
    index: "phosphene-ios",
    year: "Published",
    role: "Independent iOS product · Design + Engineering",
    title: "Phosphene",
    blurb: "An AI photo and video studio with guided templates, reference photos, and a private gallery.",
    decision: "Connect generation to the iPhone photo picker, saving to Photos, and sharing results.",
    tags: ["iOS", "AI images", "Photos", "App Store"],
    links: [{ label: "App Store", href: "https://apps.apple.com/app/id6787385939" }],
    thumb: "/work/phosphene/app-store-1.jpg",
    imageAlt: "Phosphene App Store screenshot showing the visual template catalog",
  },
  {
    index: "frume",
    year: "Published",
    role: "Independent iOS product · Design + Engineering",
    title: "Frume",
    blurb: "A photo puzzle app with personal images, adjustable puzzle sizes, and saved progress.",
    decision: "Keep one-finger play available while using pinch to zoom into larger boards.",
    tags: ["iOS", "Gestures", "Photos", "App Store"],
    links: [{ label: "App Store", href: "https://apps.apple.com/app/id1639767109" }],
    thumb: "/story/frume-game.webp",
    imageAlt: "A penguin photo being put together in Frume, with the piece tray below",
  },
  {
    index: "sleepy-agi",
    year: "Published",
    role: "Independent iOS product · Design + Engineering",
    title: "Sleepy AGI",
    blurb: "Calm audio briefings across five channels, with a playback queue and saved listening position.",
    decision: "Let listening continue with the screen locked, with playback controls and a sleep timer.",
    tags: ["iOS", "Audio playback", "App Store"],
    links: [{ label: "App Store", href: "https://apps.apple.com/app/sleepy-agi/id6788091465" }],
    thumb: "/work/sleepy-agi/app-store-1.jpg",
    imageAlt: "Sleepy AGI App Store screenshot showing audio briefings and playback controls",
  },
  {
    index: "hatchling",
    year: "Published",
    role: "Independent iOS product · Design + Engineering",
    title: "Hatchling",
    blurb: "A creature game: choose what the egg is made of, hatch a companion of your own, feed it, play with it and take it on forest runs.",
    decision: "Let the food you give decide which form the creature grows into.",
    tags: ["iOS", "Game", "AI images", "App Store"],
    links: [{ label: "App Store", href: "https://apps.apple.com/app/id6814337355" }],
    thumb: "/story/hatchling.webp",
    imageAlt: "A hatched creature at home in Hatchling",
  },
  {
    index: "inkprint",
    year: "Published",
    role: "Independent iOS product · Design + Engineering",
    title: "Inkprint",
    blurb: "A tattoo stencil maker: describe an idea or start from a photo, then print the stencil at the exact size for your artist.",
    decision: "Print check bars on every PDF, so a person can measure that the printer kept the size.",
    tags: ["iOS", "AI images", "Vector PDF", "App Store"],
    links: [{ label: "App Store", href: "https://apps.apple.com/app/id6817196456" }],
    thumb: "/story/inkprint.webp",
    imageAlt: "A tiger tattoo tried on an upper arm in Inkprint",
  },
];
