import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";

import { SiteNav } from "@/components/site-nav";
import { ExperimentGallery } from "@/components/lab/experiment-gallery";

export const metadata: Metadata = {
  title: "Interaction Lab",
  description:
    "Four working interface studies by Ilya Moskovkin: editing, AI workflow, prompt compilation, and product handoff.",
  alternates: {
    canonical: "/lab",
  },
};

export default function LabPage() {
  return (
    <>
      <SiteNav />
      <main id="main" className="mx-auto min-h-screen w-full max-w-[1320px] px-5 pb-24 pt-28 sm:px-8 sm:pt-36">
      <header className="mb-10 max-w-[44rem] sm:mb-14">
        <h1 className="display text-[clamp(44px,6.4vw,96px)] text-fg">Lab</h1>
        <p className="mt-5 text-[18px] leading-[1.5] text-fg">
          Working pieces of interface you can press, drag and pull apart.
        </p>
      </header>

      <Link
        href="/lab/exploded"
        className="group relative mb-10 block overflow-hidden rounded-xl bg-[#ebeff8] font-sans text-[#0d2439]! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] md:aspect-[16/7]"
      >
        <div className="relative z-10 p-6 sm:p-8 md:absolute md:inset-y-0 md:left-0 md:flex md:w-[34%] md:flex-col md:justify-center md:p-10">
          <h2 className="m-0 display text-[clamp(24px,2.5vw,36px)]">
            The Phosphene result card, taken apart
          </h2>
          <p className="mt-3 max-w-[34ch] text-[16px] leading-relaxed">
            Pull one product card open to see its states and the versions it replaced.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[16px] font-semibold underline decoration-[1.5px] underline-offset-4">
            Open the card
            <ArrowUpRight
              className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
        <div className="relative aspect-[4/3] md:absolute md:inset-0 md:aspect-auto">
          <Image
            src="/lab/exploded/opened.jpg"
            alt=""
            fill
            preload
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover object-[58%_50%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.015] md:object-center"
          />
        </div>
      </Link>

      <h2 className="display mb-8 mt-20 text-[clamp(30px,3.4vw,52px)] text-fg">Smaller experiments</h2>
      <ExperimentGallery />
      <p className="mt-10 text-[16px]">
        <Link href="/lab/review-relay" className="font-semibold underline! decoration-[1.5px] underline-offset-[5px]">
          Open Review Relay, a decision flow from feedback to handoff
        </Link>
      </p>
    </main>
    </>
  );
}
