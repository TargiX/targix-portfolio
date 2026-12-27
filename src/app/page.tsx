import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, LayoutDashboard, PackageCheck, UserCheck } from "lucide-react";

import { Section } from "@/components/section";
import { GitHubActivity } from "@/components/server/github-activity";
import { GitHubContributions } from "@/components/server/github-contributions";
import { SiteNav } from "@/components/site-nav";
import { CompactProjectCard } from "@/components/compact-project-card";
import { ROOMS, STOPS } from "@/components/story/stops";
import { Story } from "@/components/story/story";
import styles from "@/components/story/story.module.css";
import { VietnamClock } from "@/components/vietnam-clock";
import { WorkScrollMemory } from "@/components/work-scroll-memory";
import { CONTACT, FEATURED, MORE, IOS_APPS } from "@/lib/data";
import { getHomeJsonLd } from "@/lib/seo";

const EMAIL_HREF = "mailto:hello@ilyamoskovkin.com?subject=Product%20engineering%20role";
/** The walk above already covers SignalOps. */
const MORE_PROJECTS = MORE.filter((project) => project.caseSlug !== "signalops");

const PAGE = "mx-auto w-full max-w-[1280px] px-5 sm:px-8";

const CAPABILITIES = [
  {
    title: "Complex product UI",
    body: "Dashboards, multi-step forms, data grids, permissions, and the awkward states around them.",
    icon: LayoutDashboard,
  },
  {
    title: "AI features people can correct",
    body: "Bill extraction and image generation with review, retry, and clear failure states.",
    icon: UserCheck,
  },
  {
    title: "Ownership through release",
    body: "I work from product decisions and Figma through frontend architecture, APIs, tests, and deployment.",
    icon: PackageCheck,
  },
] as const;

const PROOF_PATHS = [
  {
    href: "/proof?for=operator",
    eyebrow: "B2B SaaS",
    title: "Dashboards and operator workflows",
    body: "Broker Online Exchange, SignalOps, and Roomboard.",
  },
  {
    href: "/proof?for=ai",
    eyebrow: "Applied AI",
    title: "AI features with review built in",
    body: "Phosphene, bill extraction, and generation infrastructure.",
  },
  {
    href: "/proof?for=ownership",
    eyebrow: "Design engineering",
    title: "Products I designed and built",
    body: "Phosphene, Anchor, and Roomboard.",
  },
] as const;

export default function Home() {
  const email = CONTACT.find((contact) => contact.key === "email") ?? CONTACT[0];
  const linkedin = CONTACT.find((contact) => contact.key === "linkedin");
  const resume = CONTACT.find((contact) => contact.key === "résumé");
  const homeJsonLd = getHomeJsonLd([...FEATURED, ...IOS_APPS, ...MORE]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(homeJsonLd).replace(/</g, "\u003c"),
        }}
      />
      <WorkScrollMemory />

      <Story>
        <SiteNav />
        <main id="main">
          <header data-stop className={`${styles.section} ${styles.hero}`}>
            <div className={`${styles.copy} ${styles.heroCopy}`} data-text>
              <h1 className={styles.big}>
                Ilya
                <br />
                Moskovkin
              </h1>
              <p className={styles.lead}>
                Product engineer. I design products, build them, and keep them running after launch.
              </p>
              <div className={styles.actions}>
                <a href={EMAIL_HREF} className={styles.button}>
                  Email Ilya
                </a>
                <a href="#broker" className="underline! decoration-[1.5px] underline-offset-[5px]">
                  See the work
                </a>
              </div>
            </div>
          </header>

          <div id="work">
            {STOPS.map((stop, i) => (
              <section
                key={stop.id}
                id={stop.id}
                data-stop
                data-app={stop.app || undefined}
                data-words={ROOMS[i + 1].words}
                className={styles.section}
                aria-labelledby={`${stop.id}-title`}
              >
                <div className={styles.copy} data-text>
                  <p className={styles.when}>{stop.when}</p>
                  <h2 id={`${stop.id}-title`} className={styles.title}>
                    {stop.title}
                  </h2>
                  <p className={styles.lead}>{stop.lead}</p>
                  {stop.text ? <p className={styles.text}>{stop.text}</p> : null}
                  {stop.caption ? <p className={styles.caption}>{stop.caption}</p> : null}
                  <ul className={styles.links}>
                    {stop.links.map((link) => (
                      <li key={link.href}>
                        {link.href.startsWith("/") ? (
                          <Link href={link.href}>{link.label}</Link>
                        ) : (
                          <a href={link.href} target="_blank" rel="noreferrer" className={stop.app ? styles.button : undefined}>
                            {link.label}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className={styles.still}>
                  <Image {...stop.still} alt={stop.still.alt} sizes={stop.app ? "320px" : "(min-width: 900px) 60vw, 100vw"} />
                </div>
              </section>
            ))}
          </div>

          <div data-cover className={styles.cover}>
            <div className={`${PAGE} py-16 sm:py-24`}>
              <Section id="more" title="More projects">
                <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {MORE_PROJECTS.map((project) => (
                    <li key={project.title} className="flex">
                      <CompactProjectCard project={project} />
                    </li>
                  ))}
                </ul>
              </Section>

              <Section id="about" title="About">
                <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-16">
                  <div>
                    <p className="max-w-[34ch] font-sans text-[24px] font-light leading-[1.35] text-fg sm:text-[30px]">
                      I build SaaS interfaces and lead frontend delivery.
                    </p>
                    <p className="mt-5 max-w-[68ch] text-[16px] leading-[1.75] text-fg-muted">
                      I have worked in frontend for more than 10 years. For nearly five of them I led
                      a team of two engineers at Broker Online Exchange, a B2B energy platform acquired by AppDirect.
                      The job covered quoting flows, dashboards, data-heavy forms, a design-system
                      migration, and day-to-day ownership of a production app.
                    </p>
                    <p className="mt-4 max-w-[68ch] text-[16px] leading-[1.75] text-fg-muted">
                      I work in Vue/Nuxt and React/Next.js. I also run Phosphene, so my work now includes
                      backend APIs, payments, analytics, deployment, and support. I am based in Vietnam
                      (UTC+7) and work remotely.
                    </p>

                    <div className="mt-8 grid gap-x-8 sm:grid-cols-2">
                      {CAPABILITIES.map((item) => {
                        const Icon = item.icon;
                        return (
                          <div key={item.title} className="border-t border-line-soft py-5">
                            <div className="mb-2 flex items-center gap-2.5">
                              <Icon className="size-4 text-[var(--accent)]" aria-hidden="true" />
                              <h3 className="font-sans text-[16px] font-medium text-fg">{item.title}</h3>
                            </div>
                            <p className="max-w-[46ch] text-[14px] leading-[1.65] text-fg-muted">
                              {item.body}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 font-mono text-[14px]">
                      <a href={email.href} className="text-fg transition-colors hover:text-[var(--accent)]">
                        Email me
                      </a>
                      <Link
                        href="/brief"
                        className="text-fg-muted transition-colors hover:text-[var(--accent)]"
                      >
                        Start a brief
                      </Link>
                      {resume && (
                        <a
                          href={resume.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-fg-muted transition-colors hover:text-[var(--accent)]"
                        >
                          Résumé
                        </a>
                      )}
                      {linkedin && (
                        <a
                          href={linkedin.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-fg-muted transition-colors hover:text-[var(--accent)]"
                        >
                          LinkedIn
                        </a>
                      )}
                    </div>
                  </div>

                  <aside className="lg:sticky lg:top-24">
                    <figure className="relative mx-auto aspect-[4/5] w-full max-w-[340px]">
                      <div className="relative size-full overflow-hidden rounded-sm bg-bg-2/30 shadow-[0_28px_80px_rgba(0,0,0,.28)]">
                        <Image
                          src="/about/ilya-2026.jpg"
                          alt="Ilya Moskovkin"
                          width={1540}
                          height={1924}
                          sizes="(min-width: 1024px) 340px, 80vw"
                          className="block size-full select-none object-cover object-[50%_38%] grayscale"
                        />
                      </div>
                    </figure>
                    <figcaption className="mx-auto mt-3 max-w-[340px] text-right font-mono text-[13px] text-fg-dim">
                      Ilya Moskovkin
                    </figcaption>
                  </aside>
                </div>
              </Section>

              <Section id="evidence" title="For hiring managers">
                <div className="grid gap-8 lg:grid-cols-[minmax(240px,0.7fr)_minmax(0,1.7fr)] lg:gap-14">
                  <div>
                    <p className="max-w-[24ch] font-sans text-[26px] font-light leading-[1.25] text-fg">
                      Looking for something specific?
                    </p>
                    <p className="mt-4 max-w-[42ch] text-[15px] leading-[1.7] text-fg-muted">
                      Choose the kind of work you are hiring for. Each route opens three relevant case
                      studies.
                    </p>
                    <Link
                      href="/proof"
                      className="group mt-6 inline-flex items-center gap-2 font-mono text-[14px] text-fg transition-colors hover:text-[var(--accent)]"
                    >
                      See all three
                      <ArrowUpRight className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div className="border-b border-line-soft">
                    {PROOF_PATHS.map((path, index) => (
                      <Link
                        key={path.href}
                        href={path.href}
                        className="group grid gap-2 border-t border-line-soft py-5 transition-colors sm:grid-cols-[150px_minmax(0,1fr)_auto] sm:items-center sm:gap-5"
                      >
                        <span className="font-mono text-[13px] text-fg-dim">
                          {path.eyebrow}
                        </span>
                        <span>
                          <strong className="block font-sans text-[17px] font-medium text-fg transition-colors group-hover:text-[var(--accent)]">
                            {path.title}
                          </strong>
                          <span className="mt-1 block max-w-[58ch] text-[14px] leading-[1.6] text-fg-muted">
                            {path.body}
                          </span>
                        </span>
                        <ArrowUpRight className="hidden size-4 text-fg-dim transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[var(--accent)] sm:block" aria-hidden="true" />
                      </Link>
                    ))}
                  </div>
                </div>
              </Section>

              <Section id="github" title="GitHub">
                <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(280px,1fr)] lg:items-start">
                  <div className="min-w-0">
                    <Suspense fallback={<GitHubFallback />}>
                      <GitHubContributions username="TargiX" />
                    </Suspense>
                  </div>
                  <div className="min-w-0">
                    <Suspense fallback={<GitHubFallback />}>
                      <GitHubActivity username="TargiX" />
                    </Suspense>
                  </div>
                </div>
              </Section>
            </div>
          </div>
        </main>

        <footer data-evening className={styles.evening}>
          <div className={styles.eveningCopy} data-text>
            <h2 className={styles.big}>Available for work</h2>
            <p className={styles.lead}>
              Product engineering roles, remote. <VietnamClock />.
            </p>
            <div className={styles.actions}>
              <a href={EMAIL_HREF} className={styles.button}>
                {email.label}
              </a>
            </div>
          </div>
          <div className={styles.foot} data-text>
            {CONTACT.filter((contact) => contact.key !== "email").map((contact) => (
              <a key={contact.key} href={contact.href} target="_blank" rel="noreferrer">
                {{ github: "GitHub", linkedin: "LinkedIn", "résumé": "Résumé (PDF)" }[contact.key as string] ?? contact.label}
              </a>
            ))}
            <span>© {new Date().getFullYear()} Ilya Moskovkin</span>
          </div>
        </footer>
      </Story>
    </>
  );
}

function GitHubFallback() {
  return (
    <div className="animate-pulse rounded-md border border-line-soft bg-bg-2/40 p-4">
      <div className="mb-3 h-3 w-40 rounded bg-bg-2" />
      <div className="space-y-2">
        <div className="h-3 w-full rounded bg-bg-2" />
        <div className="h-3 w-5/6 rounded bg-bg-2" />
        <div className="h-3 w-3/4 rounded bg-bg-2" />
      </div>
    </div>
  );
}
