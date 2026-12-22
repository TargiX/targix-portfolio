import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight } from "lucide-react";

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
    <main className="mx-auto min-h-screen w-full max-w-[1280px] px-5 pb-20 pt-5 sm:px-8 sm:pt-8">
      <nav className="flex items-center justify-between gap-4 border-b border-line-soft pb-4">
        <Link
          href="/"
          className="inline-flex items-center gap-2 font-mono text-[11px] lowercase tracking-[0.08em] text-fg-dim transition-colors hover:text-[var(--accent)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          <ArrowLeft className="size-3.5" aria-hidden="true" />
          Back to portfolio
        </Link>
        <Link
          href="/lab/review-relay"
          className="inline-flex items-center gap-1.5 text-[12px] font-medium text-fg transition-colors hover:text-[var(--accent)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
        >
          Review Relay
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </Link>
      </nav>

      <section className="grid gap-8 py-12 lg:grid-cols-[minmax(0,0.9fr)_minmax(420px,1.1fr)] lg:items-end lg:py-16">
        <div>
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--accent)]">
            Interaction lab
          </div>
          <h1 className="mt-4 max-w-[11ch] font-sans text-[clamp(42px,7vw,88px)] font-medium leading-[0.92] tracking-[-0.06em] text-fg">
            Product behavior, not mockups.
          </h1>
        </div>
        <p className="max-w-[52ch] text-[15px] leading-relaxed text-fg-muted lg:pb-1">
          Four compact systems that make the actual work visible: editing under constraints, turning
          visual choices into model instructions, safe AI interaction, and a decision flow that ends
          in a concrete handoff.
        </p>
      </section>

      <Link
        href="/lab/exploded"
        className="group relative mb-10 block overflow-hidden rounded-xl bg-[#a9c9d6] font-sans text-[#0d2439]! focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)] md:aspect-[16/7]"
      >
        <div className="relative z-10 p-6 sm:p-8 md:absolute md:inset-y-0 md:left-0 md:flex md:w-[34%] md:flex-col md:justify-center md:p-10">
          <h2 className="m-0 font-sans text-[clamp(24px,2.6vw,36px)] font-semibold leading-[1.05] tracking-[-0.035em]">
            The Phosphene result card, taken apart
          </h2>
          <p className="mt-3 max-w-[34ch] text-[15px] leading-relaxed">
            Pull one product card open to see its states and the versions it replaced.
          </p>
          <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-semibold underline decoration-[1.5px] underline-offset-4">
            Open the card
            <ArrowUpRight
              className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </span>
        </div>
        <div className="relative aspect-[4/3] md:absolute md:inset-0 md:aspect-auto">
          <Image
            src="/lab/exploded/cover.jpg"
            alt=""
            fill
            preload
            sizes="(min-width: 1280px) 1216px, 100vw"
            className="object-cover object-[58%_50%] transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.015] md:object-center"
          />
        </div>
      </Link>

      <ExperimentGallery />
    </main>
  );
}
