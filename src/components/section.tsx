import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export function Section({
  id,
  title,
  className,
  children,
}: {
  id: string;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={cn("scroll-mt-20 border-t border-line py-14 first:border-0 sm:py-20", className)}>
      <h2 className="display mb-10 text-[clamp(30px,3.4vw,52px)] text-fg">{title}</h2>
      {children}
    </section>
  );
}
