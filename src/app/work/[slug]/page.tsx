import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import rehypePrettyCode from "rehype-pretty-code";
import remarkGfm from "remark-gfm";

import { getAllSlugs, getCase, getAdjacentCases } from "@/lib/content";
import { mdxComponents } from "@/components/mdx-components";
import { CaseRoom, NextRoom } from "@/components/case-room";
import { SiteNav } from "@/components/site-nav";
import { LightboxProvider } from "@/components/lightbox";
import { CaseMetaRail } from "@/components/case-meta-rail";
import { CaseRouteReset } from "@/components/case-route-reset";
import { ContactForm } from "@/components/forms/contact-form";
import { CONTACT } from "@/lib/data";
import {
  SITE,
  absoluteUrl,
  getCaseBreadcrumbJsonLd,
  getCaseJsonLd,
  getProjectImageUrl,
} from "@/lib/seo";

type Params = Promise<{ slug: string }>;

// Unknown slugs must return a real 404. With the default dynamicParams=true,
// a missing case streams the loading shell first, so notFound() can no longer
// change the status code and crawlers/CDNs see a soft 404 (HTTP 200).
export const dynamicParams = false;

export async function generateStaticParams() {
  const slugs = await getAllSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const c = await getCase(slug);
  if (!c) return {};
  const title = c.title;
  const ogTitle = `${c.title} · Ilya Moskovkin`;
  const url = absoluteUrl(`/work/${c.slug}`);
  const ogImage = getProjectImageUrl(c.cover);

  return {
    title,
    description: c.blurb,
    alternates: {
      canonical: `/work/${c.slug}`,
    },
    keywords: [...c.tags, SITE.author, "case study", "frontend engineering"],
    openGraph: {
      title: ogTitle,
      description: c.blurb,
      url,
      siteName: SITE.name,
      type: "article",
      images: [{ url: ogImage, width: 1200, height: 630, alt: ogTitle }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: c.blurb,
      images: [ogImage],
    },
  };
}

export default async function CasePage({ params }: { params: Params }) {
  const { slug } = await params;
  const c = await getCase(slug);
  if (!c) notFound();
  const caseJsonLd = getCaseJsonLd(c);
  const breadcrumbJsonLd = getCaseBreadcrumbJsonLd(c);
  const { next } = await getAdjacentCases(slug);

  return (
    <>
      <SiteNav />
      <main id="main" key={c.slug}>
      <CaseRouteReset />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify([caseJsonLd, breadcrumbJsonLd]).replace(/</g, "\\u003c"),
        }}
      />
      <CaseRoom slug={c.slug} title={c.title} when={c.role} blurb={c.blurb} />

      <div className="mx-auto max-w-[1160px] px-5 pb-24 pt-14 sm:px-8 sm:pt-20">
      {/* reading column on the left, facts on the right; stacked on a phone */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start lg:gap-x-20">
        <CaseMetaRail role={c.role} year={c.year} links={c.links} tags={c.tags} />

        <div className="mt-12 lg:col-start-1 lg:row-start-1 lg:mt-0">
          <LightboxProvider>
            <article>
              <MDXRemote
                source={c.content}
                components={mdxComponents}
                options={{
                  mdxOptions: {
                    remarkPlugins: [remarkGfm],
                    rehypePlugins: [
                      [
                        rehypePrettyCode,
                        {
                          theme: { dark: "github-light", light: "github-light" },
                          keepBackground: false,
                        },
                      ],
                    ],
                  },
                }}
              />
            </article>
          </LightboxProvider>
        </div>
      </div>

      <CaseContactCTA caseTitle={c.title} />

      </div>
      <NextRoom next={next} />
    </main>
    </>
  );
}

type ContactKey = (typeof CONTACT)[number]["key"];

function contactHref(key: ContactKey) {
  const href = CONTACT.find((item) => item.key === key)?.href;
  if (!href) {
    throw new Error(`Missing CONTACT entry for key: ${key}`);
  }
  return href;
}

function CaseContactCTA({ caseTitle }: { caseTitle: string }) {
  const emailHref = `${contactHref("email")}?subject=${encodeURIComponent(
    `Project inquiry after reading ${caseTitle}`,
  )}`;
  const resumeHref = contactHref("résumé");
  const linkedinHref = contactHref("linkedin");

  return (
    <section className="mt-16 overflow-hidden rounded-md border border-line-soft bg-bg-2/70 p-6 shadow-[0_24px_80px_rgba(0,0,0,0.18)] sm:p-8">
      <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div className="max-w-[58ch]">
          <p className="mb-3 font-mono text-[14px] text-fg-dim">
            Available for product engineering
          </p>
          <h2 className="m-0 font-sans text-[30px] font-medium leading-[1.08] tracking-[-0.02em] text-fg sm:text-[38px]">
            Hiring for work like this?
          </h2>
          <p className="mt-4 max-w-[52ch] font-mono text-[16px] leading-[1.6] text-fg-muted">
            I work in React, Next.js, Vue and Nuxt, from the first product decision to code in production.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-[15px]">
          <a
            href={emailHref}
            className="btn-gradient-border inline-flex items-center gap-2 rounded-md px-3 py-2 font-medium text-fg transition-colors hover:text-[var(--accent)]"
          >
            Email me <span aria-hidden="true">↗</span>
          </a>
          <a
            href={resumeHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-fg-muted transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            Résumé <span aria-hidden="true">↗</span>
          </a>
          <a
            href={linkedinHref}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 rounded-md border border-line px-3 py-2 text-fg-muted transition-colors hover:border-[var(--accent)] hover:text-[var(--accent)]"
          >
            LinkedIn <span aria-hidden="true">↗</span>
          </a>
        </div>
      </div>

      <div className="mt-8 border-t border-line-soft pt-6">
        <div className="mb-5 max-w-[58ch]">
          <p className="mb-2 font-mono text-[14px] text-fg-dim">
            Write to me about it
          </p>
          <p className="m-0 text-[16px] leading-relaxed text-fg-muted">
            Your message will mention this case study.
          </p>
        </div>
        <ContactForm caseTitle={caseTitle} />
      </div>
    </section>
  );
}
