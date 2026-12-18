const { z, css, stop, snapshot, ready, execute } = require("./browser.cjs");
const unit = z.number().min(0).max(1);
const point = z.tuple([unit, unit]);
const gesture = z
  .strictObject({
    op: z.literal("drag"),
    target: css,
    from: point,
    to: point,
    expect: css,
  })
  .or(
    z.strictObject({
      op: z.literal("hold"),
      target: css,
      ms: z.number().int().min(350).max(2000),
      expect: css,
    }),
  );

// Pointer positions and pixels share an index. No interpolation of browser state.
async function perform(page, loc, box, action, shot, plan, screen) {
  const { masks, settle, fps } = plan;
  const local = ([u, v]) => [
    (box.x + u * box.width) / screen.width,
    (box.y + v * box.height) / screen.height,
  ];
  const from = local(action.from || [0.5, 0.5]),
    to = local(action.to || [0.5, 0.5]);
  const move = ([x, y]) => page.mouse.move(x * screen.width, y * screen.height);
  const origin = new URL(page.url()).origin;
  const sequence = [];
  if ([...from, ...to].some((n) => n < 0 || n >= 1))
    stop("Gesture extends outside the viewport.");
  const first = await snapshot(page, masks);
  const take = async (position) =>
    sequence.push({
      position,
      frame: await snapshot(page, masks, "png", true),
    });
  if (action.op === "drag" || action.op === "hold") {
    const onTarget = await loc.evaluate(
      (el, [x, y]) =>
        el.contains(document.elementFromPoint(x * innerWidth, y * innerHeight)),
      from,
    );
    if (!onTarget) stop("Gesture start is covered by another element.");
    await move(from);
    await page.mouse.down();
    try {
      if (action.op === "drag") {
        const count = Math.round(fps * Math.min(1.15, shot.seconds * 0.33));
        for (let i = 0; i <= count; i++) {
          const t = i / count,
            k = t * t * t * (10 + t * (-15 + 6 * t));
          const pos = from.map((x, index) => x + (to[index] - x) * k);
          await move(pos);
          await take(pos);
        }
      } else {
        const start = performance.now();
        let previous;
        do {
          const current = await snapshot(page, masks, "png", true);
          const index = Math.min(
            Math.round((fps * action.ms) / 1000),
            Math.round(((performance.now() - start) * fps) / 1000),
          );
          while (sequence.length < index)
            sequence.push({ position: from, frame: previous || current });
          previous = current;
        } while (performance.now() - start < action.ms);
      }
    } finally {
      await page.mouse.up();
    }
  } else if (shot.animate) {
    // Pause finite native effects at start, then sample the browser's own timeline.
    await page.evaluate(() => {
      const freeze = (e) =>
        e.target.getAnimations({ subtree: true }).forEach((a) => {
          if (Number.isFinite(a.effect?.getComputedTiming().endTime)) a.pause();
        });
      document.addEventListener("transitionrun", freeze, {
        capture: true,
        signal: (window.__demoStop = new AbortController()).signal,
      });
      document.addEventListener("animationstart", freeze, {
        capture: true,
        signal: window.__demoStop.signal,
      });
    });
    await execute(page, { ...action, expect: undefined }, loc, 85);
    const duration = await page.evaluate(() => {
      window.__demoStop?.abort();
      const fx = document
        .getAnimations()
        .filter(
          (a) =>
            (a.playState === "paused" || a.playState === "running") &&
            Number.isFinite(a.effect?.getComputedTiming().endTime),
        );
      fx.forEach((a) => a.pause());
      window.__demoEffects = fx;
      return Math.max(
        0,
        ...fx.map((a) => a.effect.getComputedTiming().endTime),
      );
    });
    const count = Math.ceil(
      Math.min(duration / 1000, 0.85, shot.seconds * 0.3) * fps,
    );
    for (let index = 0; index < count; index++) {
      await page.evaluate(
        (ms) => window.__demoEffects?.forEach((a) => (a.currentTime = ms)),
        (index * 1000) / fps,
      );
      await take(from);
    }
    await page.evaluate(() => {
      window.__demoEffects?.forEach((a) => a.finish());
      delete window.__demoEffects;
      delete window.__demoStop;
    });
  } else {
    await execute(page, action, loc, settle);
    return { pointer: from, first, sequence };
  }
  if (new URL(page.url()).origin !== origin) stop("Unexpected navigation.");
  if (action.expect)
    await page.locator("css=" + action.expect).waitFor({ state: "visible" });
  await ready(page, settle);
  return { pointer: from, first, sequence };
}
module.exports = { gesture, perform };
