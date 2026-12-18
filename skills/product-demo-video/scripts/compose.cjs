// All motion uses a frame clock, even on slow hosts.
const { spring } = require("motion");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
const out = (x) => 1 - (1 - clamp(x)) ** 4;
const mix = (a, b, p) => a + (b - a) * p;
const pad = (n) => String(n).padStart(2, "0");
const white = "#fff",
  ink = "#14182b";
function register() {
  for (const w of [400, 700])
    GlobalFonts.registerFromPath(
      require.resolve(
        "@fontsource/space-grotesk/files/space-grotesk-latin-" +
          w +
          "-normal.woff",
      ),
      "Room" + w,
    );
  GlobalFonts.registerFromPath(
    require.resolve("@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff"),
    "Time",
  );
}
function fit(iw, ih, z, [fx, fy]) {
  const ratio = Math.min(1744 / iw, 802 / ih),
    width = ratio * iw,
    height = ratio * ih;
  const x = (1920 - width) / 2,
    y = 524 - height / 2;
  const left = x - width * (z - 1) * clamp(fx),
    top = y - height * (z - 1) * clamp(fy);
  return { x, y, width, height, left, top, w: width * z, h: height * z };
}
function composer(plan, timeline) {
  register();
  const W = (plan.resolution * 16) / 9,
    H = plan.resolution,
    canvas = createCanvas(W, H),
    c = canvas.getContext("2d");
  const accent = plan.accent;
  const reduced = plan.motion === "reduced";
  const pop = spring({ keyframes: [0, 1], duration: 480, bounce: 0.28 });
  const response = (t) => (reduced ? 1 : pop.next(Math.max(t, 0) * 1000).value);
  const travel = (t) =>
    reduced ? 1 : clamp(t) ** 3 * (10 - 15 * clamp(t) + 6 * clamp(t) ** 2);
  function spotlight([x, y, w, h], geo, time) {
    if (time < 0) return;
    const progress = response(time);
    c.save();
    c.globalAlpha = clamp(progress);
    const pad = 9 + 16 * (1 - progress);
    const left = geo.left + x * geo.w - pad,
      top = geo.top + y * geo.h - pad;
    const width = w * geo.w + pad * 2,
      height = h * geo.h + pad * 2;
    c.beginPath();
    c.rect(geo.x, geo.y, geo.width, geo.height);
    c.roundRect(left, top, width, height, 18);
    c.fillStyle = "#1016352b";
    c.fill("evenodd");
    c.beginPath();
    c.roundRect(left, top, width, height, 18);
    c.lineWidth = 4;
    c.strokeStyle = accent;
    c.stroke();
    c.restore();
  }
  c.scale(W / 1920, W / 1920);
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  function round(x, y, w, h, r, fill) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
  }
  function words(
    str,
    x,
    y,
    size,
    face = 700,
    color = ink,
    align = "left",
    limit = 1750,
  ) {
    c.fillStyle = color;
    c.textBaseline = "middle";
    c.textAlign = align;
    const set = () => {
      c.font = size + "px " + (face === "mono" ? "Time" : "Room" + face);
    };
    set();
    while (c.measureText(str).width > limit && size > 21) {
      size--;
      set();
    }
    c.fillText(str, x, y, limit);
  }
  function pointer(x, y, u, tilt, held, hover) {
    c.save();
    c.translate(x, y);
    c.rotate(tilt);
    const r = hover || reduced ? 1 : smooth(u / 0.52);
    if (r > 0 && r < 1) {
      c.save();
      c.globalAlpha = 1 - r;
      c.lineWidth = 5;
      c.strokeStyle = accent;
      c.beginPath();
      c.arc(0, 0, 19 + 55 * r, 0, 2 * Math.PI);
      c.stroke();
      c.restore();
    }
    const press =
      hover || reduced
        ? 0
        : held
          ? 0.9
          : u <= 0
            ? Math.exp((-u * u) / 0.005)
            : 1 - response(u);
    c.scale(1 + 0.085 * press, 1 - 0.23 * press);
    c.shadowColor = "#0005";
    c.shadowBlur = 10;
    c.shadowOffsetY = 5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(10, 52);
    c.lineTo(22, 34);
    c.lineTo(38, 54);
    c.lineTo(48, 46);
    c.lineTo(32, 27);
    c.lineTo(52, 23);
    c.closePath();
    c.fillStyle = "#101635";
    c.fill();
    c.shadowColor = "transparent";
    c.strokeStyle = white;
    c.lineJoin = "round";
    c.lineWidth = 4;
    c.stroke();
    c.restore();
  }
  const bg = createCanvas(W, H),
    g = bg.getContext("2d");
  g.scale(W / 1920, W / 1920);
  g.fillStyle = "#f4f5f2";
  g.fillRect(0, 0, 1920, 1080);
  for (const [x, y, r, a] of [
    [100, 280, 850, "22"],
    [1830, 900, 910, "2d"],
  ]) {
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, accent + a);
    grad.addColorStop(1, accent + "00");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1920, 1080);
  }
  g.fillStyle = "#14182b15";
  for (let i = 0; i < 1920; i += 26)
    for (let j = 12; j < 1080; j += 26) g.fillRect(i, j, 1.65, 1.65);
  const total = timeline.at(-1).end;
  function frame(img, shot, index, tick, prior) {
    const u = tick / plan.fps,
      seconds = (shot.end - shot.start) / plan.fps,
      p = u / seconds;
    const click = Math.min(1.45, seconds * 0.43);
    const step = tick - Math.ceil(click * plan.fps);
    const path = shot.sequence || [];
    const endTime = click + path.length / plan.fps;
    const pointerFocus = path[clamp(step, 0, path.length - 1)]?.position ??
      shot.pointer ?? [0.5, 0.5];
    const dest = shot.focus || pointerFocus;
    const pan = smooth((u - endTime + 0.02) / Math.min(0.85, seconds * 0.35));
    const focus = shot.pointer
      ? pointerFocus.map((n, i) => mix(n, dest[i], pan))
      : dest;
    const zoom = reduced
      ? 1
      : 1 +
        (shot.zoom - 1) *
          smooth(p / 0.66) *
          (1 - 0.27 * smooth((p - 0.7) / 0.3));
    const geo = fit(img.width, img.height, zoom, focus);
    const { x, y, width: w, height: h, left, top } = geo;
    c.drawImage(bg, 0, 0, 1920, 1080);
    c.save();
    c.translate(105, 60);
    c.rotate(-0.2);
    for (const [i, r] of [
      [0, 13],
      [1, 24],
      [2, 32],
    ])
      round(i * 13 - 21, -r / 2, 10, r, 5, accent);
    c.restore();
    words(plan.title, 151, 62, 38, 700, ink, "left", 700);
    words(shot.name, 1678, 62, 32, 700, ink, "right", 715);
    round(1712, 33, 121, 55, 27, "#181e31");
    words(
      pad(index + 1) + " / " + pad(timeline.length),
      1772,
      61,
      22,
      "mono",
      white,
      "center",
    );
    c.save();
    c.shadowColor = "#0a173638";
    c.shadowBlur = 35;
    c.shadowOffsetY = 15;
    round(x - 3, y - 3, w + 6, h + 6, 25, "#ffffff");
    c.restore();
    c.save();
    round(x, y, w, h, 22);
    c.clip();
    c.drawImage(img, left, top, geo.w, geo.h);
    if (shot.spot)
      spotlight(shot.spot, geo, u - (shot.pointer ? endTime + 0.04 : 0.2));
    if (shot.pointer) {
      const m = travel((u - 0.12) / (click - 0.18)),
        tx = left + geo.w * pointerFocus[0],
        ty = top + geo.h * pointerFocus[1];
      const px = mix(x + w * (pointerFocus[0] > 0.6 ? 0.33 : 0.75), tx, m);
      const py = mix(y + h * 0.69, ty, m) - Math.sin(m * Math.PI) * 54;
      const a =
        shot.kind === "recording"
          ? 1 - smooth((u - click - 0.36) / 0.42)
          : 1 - smooth((u - endTime - 0.12) / 0.34);
      if (shot.kind === "recording") {
        // Existing footage can contain a real cursor. Mark the target without simulating a second click.
        c.save();
        c.globalAlpha = a * smooth(u / 0.34);
        const radius = reduced ? 44 : 44 + 10 * Math.sin(u * 6);
        for (const [colour, weight] of [
          [white, 10],
          [accent, 6],
        ]) {
          c.lineWidth = weight;
          c.strokeStyle = colour;
          c.beginPath();
          c.arc(tx, ty, radius, 0, 2 * Math.PI);
          c.stroke();
        }
        c.restore();
      } else if (a > 0) {
        c.globalAlpha = a * smooth(u / 0.2);
        const velocity = m - travel((u - 0.12 - 1 / plan.fps) / (click - 0.18));
        const tilt = reduced
          ? 0
          : clamp((velocity * (tx - x - w * 0.54)) / 220, -0.22, 0.22);
        const pressed =
          ["drag", "hold"].includes(shot.kind) && u >= click && u < endTime;
        if (shot.kind === "hold" && pressed) {
          c.beginPath();
          c.arc(
            px,
            py,
            43,
            -Math.PI / 2,
            -Math.PI / 2 + Math.PI * 2 * clamp((u - click) / (endTime - click)),
          );
          c.lineWidth = 8;
          c.strokeStyle = accent;
          c.stroke();
        }
        pointer(px, py, u - click, tilt, pressed, shot.kind === "hover");
      }
    }
    c.restore();
    const phase = reduced ? 1 : response(u);
    c.save();
    c.globalAlpha = clamp(0.25 + 0.75 * phase);
    words(
      shot.caption,
      960,
      985 + 16 * (1 - phase),
      43,
      700,
      ink,
      "center",
      1730,
    );
    c.restore();
    const offset = shot.start + tick + 1;
    const gap = 8,
      space = 1744 - (timeline.length - 1) * gap;
    timeline.forEach(({ start, end }, i) => {
      const l = 88 + (start / total) * space + i * gap,
        len = ((end - start) / total) * space;
      round(l, 1045, len, 6, 3, "#131e381e");
      if (offset > start)
        round(
          l,
          1045,
          len * clamp((offset - start) / (end - start)),
          6,
          3,
          accent,
        );
    });
    if (prior && u < 0.18) {
      c.save();
      c.globalAlpha = 1 - smooth(u / 0.18);
      c.beginPath();
      c.rect(0, 110, 1920, 834);
      c.clip();
      c.drawImage(prior, 0, 0, 1920, 1080);
      c.restore();
    }
  }
  async function* frames(dir) {
    let prev;
    for (const [index, shot] of timeline.entries()) {
      const before = shot.first && (await loadImage(shot.first)),
        after = shot.last && (await loadImage(shot.last));
      const count = shot.end - shot.start;
      for (let k = 0; k < count; k++) {
        const click = Math.min(1.45, (count / plan.fps) * 0.43);
        const sample = shot.sequence?.[k - Math.ceil(click * plan.fps)];
        const img = sample
          ? await loadImage(sample.frame)
          : shot.frames
            ? await loadImage(shot.frames[Math.min(k, shot.frames.length - 1)])
            : before && k / plan.fps < click
              ? before
              : after;
        frame(img, shot, index, k, prev);
        if (index === 0 && k === Math.floor(count * 0.77))
          require("node:fs").writeFileSync(
            require("node:path").join(dir, "poster.jpg"),
            canvas.toBuffer("image/jpeg", 92),
          );
        if (k === count - 1) {
          prev = createCanvas(W, H);
          prev.getContext("2d").drawImage(canvas, 0, 0);
        }
        yield Buffer.from(canvas.data());
      }
    }
  }
  return { canvas, frames, W, H };
}
module.exports = { composer, fit };
