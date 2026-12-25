// Run in the homepage browser console. The studio must draw at the top, rest while
// the page body covers it, and draw again on the way back.
(async () => {
  const root = document.querySelector("[data-mode]");
  // a slow machine may be handing over to the still page right now
  if (!root?.querySelector("canvas")) await new Promise((resolve) => setTimeout(resolve, 1500));
  if (root?.dataset.mode === "still") return { mode: "still" };
  const canvas = root?.querySelector("canvas");
  if (!canvas) throw new Error("Story canvas missing");
  const proto = WebGL2RenderingContext.prototype;
  const original = proto.clear;
  let paints = 0;
  proto.clear = function (...args) {
    if (this.canvas === canvas) paints++;
    return original.apply(this, args);
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const settle = async (top) => {
    window.scrollTo({ top, behavior: "instant" });
    await wait(600);
    paints = 0;
    await wait(1200);
    return paints;
  };
  try {
    const start = await settle(0);
    if (root.dataset.mode === "still") return { mode: "still" };
    const cover = document.querySelector("[data-cover]").getBoundingClientRect();
    const covered = await settle(window.scrollY + cover.top + 200);
    const again = await settle(0);
    if (root.dataset.mode === "still") return { mode: "still" };
    if (start === 0) throw new Error("The studio does not draw at the top");
    if (covered !== 0) throw new Error(`Covered studio painted ${covered} times`);
    if (again === 0) throw new Error("The studio did not resume");
    return { mode: "live", start, covered, again };
  } finally {
    proto.clear = original;
  }
})();
