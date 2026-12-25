"use client";

import { useVietnamTime } from "@/lib/use-vietnam-time";

export function VietnamClock() {
  const time = useVietnamTime();
  return <span suppressHydrationWarning>It is {time.slice(0, 5)} in Vietnam (UTC+7)</span>;
}
