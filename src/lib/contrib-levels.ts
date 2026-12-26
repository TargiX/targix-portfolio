export type Level = 0 | 1 | 2 | 3 | 4;
export type Day = { date: string; count: number; level: Level };

/** An empty day is an empty frame; any day with work in it is clearly filled. */
export const LEVEL_FILL = ["transparent", "#a6d2ef", "#55a6dd", "#1c74b6", "#0b3b6e"] as const;

/**
 * GitHub grades each day against the busiest day of the year, so one record day
 * turns the rest pale. Grade against the other active days instead: a quarter of
 * them lands in each step.
 */
export function gradeDays(weeks: Omit<Day, "level">[][]): Day[][] {
  const active = weeks.flat().map((day) => day.count).filter((count) => count > 0).sort((a, b) => a - b);
  const at = (part: number) => active[Math.floor((active.length - 1) * part)] ?? 0;
  const [low, middle, high] = [at(0.25), at(0.5), at(0.75)];
  const grade = (count: number): Level => (count === 0 ? 0 : count <= low ? 1 : count <= middle ? 2 : count <= high ? 3 : 4);
  return weeks.map((week) => week.map((day) => ({ ...day, level: grade(day.count) })));
}
