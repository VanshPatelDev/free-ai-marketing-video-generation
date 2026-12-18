#!/usr/bin/env node
const {
  fs,
  path,
  z,
  css,
  masks,
  url,
  autoMask,
  parse,
  stop,
  load,
  produce,
  launch,
  visit,
  snapshot,
  action,
  locate,
  execute,
} = require("./browser.cjs");
const render = require("./report.cjs");
const config = z.strictObject({
  url,
  title: z.string().trim().min(1).max(70).optional(),
  ready: css.optional(),
  masks,
  settle: z.number().int().min(0).max(4000).default(450),
  steps: z.array(action).max(10).default([]),
  views: z
    .array(
      z.tuple([
        z.number().int().min(300).max(2000),
        z.number().int().min(400).max(1600),
      ]),
    )
    .min(1)
    .max(5)
    .default([
      [1440, 900],
      [390, 844],
    ]),
  evidenceLimit: z.number().int().min(0).max(24).default(8),
});
function layoutChecks() {
  const vw = document.documentElement.clientWidth;
  const selector = (el) => {
    const parts = [];
    while (el && el !== document.body) {
      const n = Array.from(el.parentElement?.children || []).indexOf(el) + 1;
      parts.unshift(el.localName + ":nth-child(" + n + ")");
      el = el.parentElement;
    }
    return ["body", ...parts].join(" > ");
  };
  const findings = [];
  function add(node, id, title, detail, fix, level = "review") {
    findings.push({
      id,
      selector: selector(node),
      title,
      detail,
      level,
      fix,
      origin: "Layout",
    });
  }
  const excess = document.documentElement.scrollWidth - vw;
  if (excess > 2) {
    const wide = [...document.body.querySelectorAll("*")].find((e) => {
      const box = e.getBoundingClientRect();
      return (
        box.width > 0 &&
        box.right > vw + 2 &&
        getComputedStyle(e).visibility === "visible"
      );
    });
    add(
      wide || document.body,
      "horizontal-overflow",
      "Content extends past the viewport",
      "Document width " +
        (vw + excess) +
        " px at " +
        vw +
        " px. Check the first element beyond the right edge.",
      "Inspect minimum widths and wrapping. Keep wide tables in their own scrollable region.",
      "serious",
    );
  }
  const items = [
    ...document.querySelectorAll(
      "a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=switch],[tabindex]",
    ),
  ].filter((el) => {
    const r = el.getBoundingClientRect();
    return (
      r.width > 0 &&
      r.height > 0 &&
      getComputedStyle(el).visibility === "visible" &&
      !el.matches(":disabled") &&
      !el.closest("[inert]")
    );
  });
  for (const el of items) {
    const r = el.getBoundingClientRect();
    const href = el.getAttribute("href");
    // Compare the actual destination, including relative paths and <base>.
    let fragment = "";
    if (el.matches("a[href]") && href) {
      try {
        const target = new URL(href, document.baseURI);
        const here = new URL(document.URL);
        const hash = target.hash.slice(1).split(":~:")[0];
        target.hash = here.hash = "";
        if (here.href === target.href) fragment = hash;
      } catch {
        // Invalid URLs are outside this check.
      }
    }
    if (fragment) {
      let id;
      try {
        id = decodeURIComponent(fragment);
      } catch {
        id = fragment;
      }
      if (
        id.toLowerCase() !== "top" &&
        !document.getElementById(id) &&
        !Array.from(document.getElementsByName(id)).some((n) =>
          n.matches("a[name]"),
        )
      )
        add(
          el,
          "missing-anchor",
          "Fragment target missing",
          "The current document has no matching target. Client-side routing can handle this separately.",
          "Check the destination ID and activate the link with a keyboard.",
        );
    }
    if (el.tabIndex > 0)
      add(
        el,
        "tab-order",
        "Custom keyboard order",
        "This control has a positive tabindex.",
        "Verify the tab sequence against visual order. Prefer DOM order.",
      );
    if (
      (r.width < 24 || r.height < 24) &&
      el.matches(
        "a[href],button,input,select,textarea,summary,[role=button],[role=link],[role=switch]",
      ) &&
      !(
        el.matches("a") &&
        el.closest("p") &&
        getComputedStyle(el).display === "inline"
      ) &&
      !Array.from(el.labels || []).some((label) => {
        const box = label.getBoundingClientRect();
        return (
          box.width >= 24 &&
          box.height >= 24 &&
          getComputedStyle(label).visibility === "visible"
        );
      })
    )
      add(
        el,
        "target-size",
        "Review small controls",
        r.width.toFixed(1) +
          " × " +
          r.height.toFixed(1) +
          " CSS px. Spacing and alternative controls can change the result.",
        "Check adjacent targets and touch spacing. Increase padding where possible.",
      );
  }
  return { items: items.length, findings };
}
async function inspect(page, privacy) {
  const source = fs.readFileSync(
    require.resolve("axe-core/axe.min.js"),
    "utf8",
  );
  // Use a local library in the page, no third-party reporting service.
  await page.evaluate(source);
  return page.evaluate(
    async (privateSelectors) => {
      const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
      const r = await window.axe.run(document, {
        runOnly: { type: "tag", values: tags },
        iframes: false,
      });
      return {
        engine: r.testEngine.version,
        passes: r.passes.length,
        incomplete: r.incomplete.map((x) => x.id),
        findings: r.violations.flatMap((v) =>
          v.nodes.map((n) => {
            let safeSelector = "(nested DOM)";
            if (n.target.length === 1 && typeof n.target[0] === "string") {
              const selector = n.target[0];
              const node = document.querySelector(selector);
              if (
                (node &&
                  privateSelectors.some(
                    (s) => node.closest(s) || node.querySelector(s),
                  )) ||
                /@|[0-9]{7}/.test(selector)
              ) {
                safeSelector = "(withheld)";
              } else safeSelector = selector;
            }
            const contrast = n.any.find((a) => a.id === "color-contrast")?.data;
            return {
              id: v.id,
              title: v.help,
              selector: safeSelector,
              level: n.impact || v.impact || "moderate",
              detail: contrast?.contrastRatio
                ? "Contrast ratio " +
                  contrast.contrastRatio +
                  " to 1. " +
                  v.description
                : v.description,
              fix:
                {
                  "button-name":
                    "Give the button a visible name or an accurate accessible label.",
                  "link-name":
                    "Give the link text that explains its destination.",
                  "image-alt":
                    "Describe informative images and mark decorative images with empty alt text.",
                  label: "Connect a visible label to its form field.",
                  "color-contrast":
                    "Adjust the text or background colour, then recheck every state.",
                  "html-has-lang":
                    "Set the primary document language on the root html element.",
                  "document-title":
                    "Give this page a distinct, meaningful title.",
                }[v.id] ||
                "Use the linked rule guidance and retest the interaction.",
              reference: v.helpUrl,
              origin: "axe-core",
            };
          }),
        ),
      };
    },
    [autoMask, ...privacy],
  );
}
async function proof(page, selector, privacy) {
  if (selector.startsWith("(")) return null;
  let box;
  try {
    const target = page.locator("css=" + selector);
    if ((await target.count()) !== 1 || !(await target.isVisible()))
      return null;
    await target.evaluate((el) =>
      el.scrollIntoView({
        block: "center",
        behavior: "instant",
        inline: "nearest",
      }),
    );
    await page.waitForTimeout(140);
    box = await target.boundingBox();
  } catch {
    return null;
  }
  if (!box) return null;
  const { width, height } = page.viewportSize(),
    x = Math.max(0, box.x),
    y = Math.max(0, box.y);
  const w = Math.min(width, x + box.width, box.x + box.width) - x,
    h = Math.min(height, box.y + box.height) - y;
  if (w < 1 || h < 1) return null;
  return {
    box: [
      (x / width) * 100,
      (y / height) * 100,
      (w / width) * 100,
      (h / height) * 100,
    ],
    jpeg: (await snapshot(page, privacy, "jpeg")).toString("base64"),
  };
}
const ranks = ["critical", "serious", "moderate", "minor", "review"];
async function run(input, dir) {
  const plan = parse(config, input);
  await produce(dir, async (tmp) => {
    const browser = await launch();
    const report = {
      title: plan.title || new URL(plan.url).hostname,
      created: new Date().toISOString(),
      browser: browser.version(),
      states: [],
    };
    const images = [];
    try {
      for (const [width, height] of plan.views) {
        const { ctx, page, stats } = await visit(browser, plan, {
          width,
          height,
        });
        for (const step of plan.steps) {
          const { loc } = await locate(page, step, plan.masks);
          await execute(page, step, loc, plan.settle);
        }
        const shot = (await snapshot(page, plan.masks, "jpeg")).toString(
          "base64",
        );
        const layout = await page.evaluate(layoutChecks);
        const { findings, ...meta } = await inspect(page, plan.masks);
        const issues = [...findings, ...layout.findings].sort(
          (a, b) => ranks.indexOf(a.level) - ranks.indexOf(b.level),
        );
        const state = {
          width,
          height,
          controls: layout.items,
          ...meta,
          issues,
          stats,
          actions: plan.steps.length,
        };
        const image = { shot, evidence: [] };
        const seen = new Set();
        for (const item of issues) {
          if (image.evidence.length >= plan.evidenceLimit) break;
          if (seen.has(item.selector)) continue;
          const capture = await proof(page, item.selector, plan.masks);
          if (capture) {
            item.proof = image.evidence.length;
            image.evidence.push(capture);
            seen.add(item.selector);
          }
        }
        report.states.push(state);
        images.push(image);
        await ctx.close();
      }
    } finally {
      await browser.close();
    }
    fs.writeFileSync(
      path.join(tmp, "audit.json"),
      JSON.stringify(report, null, 2),
    );
    fs.writeFileSync(path.join(tmp, "index.html"), render(report, images));
    console.log(
      report.states
        .map(
          (s) =>
            s.width +
            "px • " +
            s.issues.length +
            " findings • " +
            s.passes +
            " passing rules • " +
            s.incomplete.length +
            " inconclusive rules",
        )
        .join("\n"),
    );
  });
}
if (require.main === module) {
  const [input, dir] = process.argv.slice(2);
  if (input === "--help" || !input || !dir) {
    console.log("Usage: node audit.cjs URL_OR_PLAN.json NEW_DIRECTORY");
    if (input !== "--help") process.exitCode = 2;
  } else
    Promise.resolve()
      .then(() => run(load(input), dir))
      .catch((e) => {
        console.error("Audit stopped. " + e.message);
        process.exitCode = 1;
      });
}
module.exports = { run, config, layoutChecks };
