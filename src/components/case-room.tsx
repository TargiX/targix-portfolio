import Image from "next/image";
import Link from "next/link";

import type { CaseMeta } from "@/lib/content";

/** The same sheet of glass, in the same coloured room, as on the home page. */
function RoomPicture({ slug, eager = false }: { slug: string; eager?: boolean }) {
  return (
    <Image
      src={`/story/rooms/${slug}.webp`}
      alt=""
      fill
      preload={eager}
      sizes="100vw"
      className="case-room-picture"
    />
  );
}

export function CaseRoom({ slug, title, when, blurb }: { slug: string; title: string; when: string; blurb: string }) {
  return (
    <header className="case-room">
      <div className="case-room-frame">
        <RoomPicture slug={slug} eager />
      </div>
      <div className="case-room-copy">
        <p className="m-0 mb-3 text-[15px] font-semibold">{when}</p>
        <h1 className="display text-[clamp(36px,4.3vw,72px)]">{title}</h1>
        <p className="mb-0 mt-5 text-[17px] leading-[1.55]">{blurb}</p>
      </div>
    </header>
  );
}

/** Walk on to the next product. After the last one, the way leads back to the start. */
export function NextRoom({ next }: { next: CaseMeta | null }) {
  if (!next) {
    return (
      <Link href="/" className="case-next case-next--home">
        <span className="case-room-copy">
          <span className="mb-3 block text-[15px] font-semibold">That was the last one</span>
          <span className="display block text-[clamp(32px,3.6vw,60px)]">Back to the start</span>
        </span>
      </Link>
    );
  }
  return (
    <Link href={`/work/${next.slug}`} className="case-next">
      <span className="case-room-frame">
        <RoomPicture slug={next.slug} />
      </span>
      <span className="case-room-copy">
        <span className="mb-3 block text-[15px] font-semibold">Next product</span>
        <span className="display block text-[clamp(32px,3.6vw,60px)]">{next.title}</span>
      </span>
    </Link>
  );
}
