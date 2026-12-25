import Link from "next/link";

import { SiteNav } from "@/components/site-nav";

export default function NotFound() {
  return (
    <>
      <SiteNav />
      <main id="main" className="flex min-h-svh flex-col items-start justify-center px-5 sm:px-[4.4vw]">
        <h1 className="display text-[clamp(40px,6vw,92px)] text-fg">Page not found</h1>
        <p className="mb-7 mt-5 max-w-[40ch] text-[18px] leading-[1.5]">
          This address has no page. The work is on the home page.
        </p>
        <Link href="/" className="font-semibold underline! decoration-[1.5px] underline-offset-[5px]">
          Go to the home page
        </Link>
      </main>
    </>
  );
}
