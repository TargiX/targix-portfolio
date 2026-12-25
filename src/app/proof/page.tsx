import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";

import { SiteNav } from "@/components/site-nav";
import { ProofPathBuilder } from "@/components/proof-path-builder";
import { getProofMode } from "@/lib/proof-path";

export const metadata: Metadata = {
  title: "Case Study Routes",
  description:
    "Three short routes through Ilya Moskovkin's work in B2B SaaS, applied AI, and design engineering.",
  alternates: { canonical: "/proof" },
};

export default async function ProofPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const mode = getProofMode(typeof query.for === "string" ? query.for : undefined);

  return (
    <>
    <SiteNav />
    <main id="main" className="min-h-screen px-5 pb-16 pt-16 sm:px-8 sm:pb-24">
      <div className="mx-auto w-full max-w-[1280px]">
        <header className="grid gap-8 pb-10 pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)] lg:items-end lg:gap-16 lg:pb-14 lg:pt-20">
          <div>
            <h1 className="display max-w-[940px] text-[clamp(38px,6vw,84px)]">
              Case studies by type of work
            </h1>
          </div>
          <div className="border-l border-line-soft pl-5 sm:pl-7">
            <p className="max-w-[44ch] text-[16px] leading-relaxed text-fg-muted">
              Choose the kind of product you are hiring for. I grouped three relevant case studies
              for each.
            </p>
          </div>
        </header>

        <ProofPathBuilder initialModeId={mode.id} />

        <footer className="mt-10 flex flex-col gap-4 border-t border-line-soft pt-7 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-[58ch] text-[14px] leading-relaxed text-fg-dim">
            Need another example? Email me with the product, role, or problem you are hiring for.
          </p>
          <a
            href="mailto:hello@ilyamoskovkin.com?subject=Product%20problem%20to%20review"
            className="group inline-flex shrink-0 items-center gap-2 font-mono text-[14px] text-fg-muted transition-colors hover:text-[var(--accent)] focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent)]"
          >
            Email Ilya
            <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
          </a>
        </footer>
      </div>
    </main>
    </>
  );
}
