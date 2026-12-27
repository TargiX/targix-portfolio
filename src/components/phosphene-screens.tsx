"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";

import { useLightbox, type LightboxImage } from "@/components/lightbox";

const SCREENS = {
  home: {
    src: "/work/phosphene/home-2026-12.webp",
    width: 2000,
    height: 1250,
    alt: "Phosphene home page: a prompt box over a film of a man dancing in an empty ballroom",
    caption: "The home page in December 2026. The film behind the prompt box was made in Phosphene.",
  },
  graph: {
    src: "/work/phosphene/graph-builder.png",
    width: 1583,
    height: 1026,
    alt: "The earlier graph workspace with prompt parts as connected nodes",
    caption: "The earlier workspace. Every part of the prompt was a node to place and connect.",
  },
  template: {
    src: "/work/phosphene/template-2026-12.webp",
    width: 1800,
    height: 1264,
    alt: "The Pet action hero template: a photo field on the left, the finished example in the middle",
    caption: "A template today. The example shows the result, and the form asks for one photo.",
  },
  genema: {
    src: "/work/phosphene/genema-2026-12.webp",
    width: 1900,
    height: 1056,
    alt: "The Genema editor with four scenes of The First Loaf under the player",
    caption: "The same film in Genema. Visitors can recut it before they sign up.",
  },
} as const;

type ScreenKey = keyof typeof SCREENS;

const ORDER = Object.keys(SCREENS) as ScreenKey[];
const LB: LightboxImage[] = ORDER.map((k) => ({ src: SCREENS[k].src, alt: SCREENS[k].alt, label: SCREENS[k].caption }));

const FRAME = "block w-full overflow-hidden rounded-lg bg-[#0b0c0f] shadow-[0_18px_50px_-18px_rgba(24,32,60,0.45)]";
const CAPTION = "mt-3 text-[15px] leading-[1.55] text-fg-muted";

export function PhospheneScreen({ screen }: { screen: ScreenKey }) {
  const { open } = useLightbox();
  const item = SCREENS[screen];

  return (
    <figure className="my-10">
      <button
        type="button"
        onClick={() => open(LB, ORDER.indexOf(screen))}
        aria-label={`Open full screen: ${item.alt}`}
        className={`${FRAME} cursor-zoom-in`}
      >
        <Image
          src={item.src}
          alt={item.alt}
          width={item.width}
          height={item.height}
          sizes="(min-width: 1160px) 780px, 100vw"
          className="h-auto w-full"
        />
      </button>
      <figcaption className={CAPTION}>{item.caption}</figcaption>
    </figure>
  );
}

/** The whole demo film, with its sound. It loads when someone presses play. */
export function PhospheneFilm() {
  return (
    <figure className="my-10">
      <video
        src="/work/phosphene/media/first-loaf.mp4"
        poster="/work/phosphene/media/first-loaf.jpg"
        width={1120}
        height={640}
        controls
        playsInline
        preload="none"
        aria-label="The First Loaf, a 29-second film made in Genema"
        className={`${FRAME} h-auto`}
      />
      <figcaption className={CAPTION}>The First Loaf, 29 seconds, four scenes. Turn the sound on.</figcaption>
    </figure>
  );
}

const GAMES = {
  "dont-drop-the-loaf": {
    title: "Don't Drop the Loaf",
    sentence: "The baker catches falling bread before it hits the floor",
  },
  "mask-temple-dash": {
    title: "Mask Temple Dash",
    sentence: "A raccoon explorer runs through a jungle temple at sunset and collects golden masks",
  },
  "sausage-dash": {
    title: "Sausage Dash",
    sentence: "My dog steals sausages at a street market and runs from the butcher",
  },
} as const;

/** A round of a game. It runs while it is on screen, and a press stops it. */
export function PhospheneGame({ game }: { game: keyof typeof GAMES }) {
  const video = useRef<HTMLVideoElement>(null);
  const stopped = useRef(false);
  const [playing, setPlaying] = useState(false);
  const { title, sentence } = GAMES[game];

  useEffect(() => {
    const el = video.current;
    if (!el) return;
    stopped.current = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !stopped.current) void el.play().catch(() => {});
        else el.pause();
      },
      { threshold: 0.35 },
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  function toggle() {
    const el = video.current;
    if (!el) return;
    stopped.current = !el.paused;
    if (el.paused) void el.play().catch(() => {});
    else el.pause();
  }

  return (
    <figure className="m-0">
      <div className={`${FRAME} relative`}>
        <video
          ref={video}
          src={`/work/phosphene/media/${game}.mp4`}
          poster={`/work/phosphene/media/${game}.jpg`}
          width={960}
          height={540}
          muted
          loop
          playsInline
          preload="none"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          aria-label={`A round of ${title}`}
          className="block h-auto w-full"
        />
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? `Pause ${title}` : `Play the clip of ${title}`}
          className="absolute bottom-2 right-2 flex size-11 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/80"
        >
          {playing ? <Pause className="size-4" aria-hidden="true" /> : <Play className="size-4" aria-hidden="true" />}
        </button>
      </div>
      <figcaption className={CAPTION}>
        “{sentence}.”{" "}
        <a
          href={`https://phosphene.cc/play/${game}`}
          target="_blank"
          rel="noreferrer"
          className="whitespace-nowrap border-b border-current font-medium text-fg transition-colors hover:text-[var(--accent)]"
        >
          Play it
        </a>
      </figcaption>
    </figure>
  );
}

export function PhospheneGames() {
  return (
    <div className="my-10 grid gap-x-5 gap-y-8 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <PhospheneGame game="dont-drop-the-loaf" />
      </div>
      <PhospheneGame game="mask-temple-dash" />
      <PhospheneGame game="sausage-dash" />
    </div>
  );
}

/** The iPhone app next to its text. */
export function PhosphenePhone({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-6 grid items-center gap-8 sm:grid-cols-[minmax(0,1fr)_210px] sm:gap-12">
      <div>{children}</div>
      <Image
        src="/story/apps/phosphene.webp"
        alt="Phosphene on iPhone: a dog photo about to be brought to life"
        width={880}
        height={1913}
        sizes="210px"
        className="mx-auto h-auto w-[210px] rounded-[30px] shadow-[0_18px_50px_-18px_rgba(24,32,60,0.55)] ring-[5px] ring-[#15171c]"
      />
    </div>
  );
}
