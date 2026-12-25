import Link from "next/link";

const LINKS = [
  { href: "/#work", label: "Work" },
  { href: "/lab", label: "Lab" },
  { href: "/#about", label: "About" },
];

/** The same bar on every page. On the home page it is clear glass until the page body slides under it. */
export function SiteNav() {
  return (
    <nav className="site-nav" aria-label="Site">
      <Link href="/" className="site-nav-name">
        Ilya Moskovkin
      </Link>
      <div className="site-nav-links">
        {LINKS.map((link) => (
          <Link key={link.href} href={link.href}>
            {link.label}
          </Link>
        ))}
        <a href="/Ilya_Moskovkin_CV.pdf" target="_blank" rel="noreferrer">
          Résumé
        </a>
        <a href="mailto:hello@ilyamoskovkin.com" className="site-nav-email">
          Email
        </a>
      </div>
    </nav>
  );
}
