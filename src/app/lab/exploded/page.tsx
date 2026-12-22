import type { Metadata } from "next";
import { Archivo } from "next/font/google";
import Link from "next/link";

import { ExplodedCard } from "@/components/lab/exploded/exploded-card";
import styles from "@/components/lab/exploded/exploded.module.css";
import { LAYERS } from "@/components/lab/exploded/layers";
import { absoluteUrl } from "@/lib/seo";

const display = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-exploded" });

const TITLE = "The Phosphene result card, taken apart";
const DESCRIPTION =
  "One card from Phosphene, separated into the states and earlier versions behind it. Designed and built by Ilya Moskovkin.";
const PREVIEW = {
  url: absoluteUrl("/lab/exploded/og.jpg"),
  width: 1200,
  height: 630,
  alt: "Six coloured acrylic sheets behind a product card, spread out in a lit studio",
};

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/lab/exploded" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: absoluteUrl("/lab/exploded"), type: "article", images: [PREVIEW] },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION, images: [PREVIEW.url] },
};

export default function ExplodedPage() {
  return (
    <main id="main" className={display.variable}>
      <nav className={styles.bar}>
        <Link href="/lab">Back to the lab</Link>
      </nav>
      <ExplodedCard>
        <section className={styles.section}>
          <div className={styles.copy}>
            <h1 className={styles.title}>The Phosphene result card, taken apart</h1>
            <p className={styles.note}>
              I designed and built this card. Behind it are the states it has to survive and the versions it replaced.
            </p>
            <p className={`${styles.date} ${styles.motionOnly}`}>
              Press its buttons, drag to pull it open, or scroll to go through the layers.
            </p>
          </div>
        </section>
        <section className={`${styles.section} ${styles.overview} ${styles.motionOnly}`}>
          <p className={styles.note}>Six layers, front to back. Pick a name to go straight to it.</p>
        </section>
        {LAYERS.map((layer) => (
          <section key={layer.id} id={`layer-${layer.id}`} data-layer={layer.id} className={styles.section}>
            <div className={styles.copy}>
              <h2 className={styles.name}>{layer.name}</h2>
              <p className={styles.note}>{layer.note}</p>
              <p className={styles.date}>{layer.date}</p>
            </div>
            <div className={styles.still} data-still style={{ background: layer.tint }} />
          </section>
        ))}
        <section className={styles.section}>
          <div className={styles.copy}>
            <h2 className={styles.name}>Back in one piece</h2>
            <p className={styles.note}>The card is live in Phosphene on the web. The case study covers the product around it.</p>
            <p className={styles.links}>
              <Link href="/work/phosphene">Read the case study</Link>
              <a href="mailto:hello@ilyamoskovkin.com?subject=Product%20engineering%20role">Email Ilya</a>
            </p>
          </div>
        </section>
      </ExplodedCard>
    </main>
  );
}
