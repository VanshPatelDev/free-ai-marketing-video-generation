function fontNotice() {
  const path = require("node:path");
  const dir = path.dirname(
    require.resolve("@fontsource/space-grotesk/package.json"),
  );
  return fs
    .readFileSync(path.join(dir, "LICENSE"), "utf8")
    .replaceAll("-->", "—>");
}
const asset = (file) =>
  fs.readFileSync(require("node:path").join(__dirname, file), "utf8");
const fs = require("node:fs");
const esc = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
function font(w) {
  const bytes = fs.readFileSync(
    require.resolve(
      "@fontsource/space-grotesk/files/space-grotesk-latin-" +
        w +
        "-normal.woff2",
    ),
  );
  return (
    "@font-face{font-family:Grotesk;font-weight:" +
    w +
    ";src:url(data:font/woff2;base64," +
    bytes.toString("base64") +
    ') format("woff2")}'
  );
}
function issue(row, i, images) {
  const proof = images.evidence[row.proof];
  const guide = /^https:\/\/dequeuniversity\.com\//.test(row.reference || "")
    ? '<a href="' +
      esc(row.reference) +
      '" rel="noreferrer">Rule guidance ↗</a>'
    : "";
  const target = proof
    ? '<figure><img alt="Captured page with the affected element outlined" src="data:image/jpeg;base64,' +
      proof.jpeg +
      '"><b style="left:' +
      proof.box[0] +
      "%;top:" +
      proof.box[1] +
      "%;width:" +
      proof.box[2] +
      "%;height:" +
      proof.box[3] +
      '%"></b></figure>'
    : "";
  return (
    '<details data-level="' +
    esc(row.level) +
    '" ' +
    (i === 0 ? "open" : "") +
    '><summary><span class="severity ' +
    esc(row.level) +
    '">' +
    esc(row.level) +
    "</span><strong>" +
    esc(row.title) +
    '</strong><span class="expand" aria-hidden="true"></span></summary><div class="detail"><small>' +
    esc(row.origin) +
    " / " +
    esc(row.id) +
    "</small><p>" +
    esc(row.detail) +
    "</p><code>" +
    esc(row.selector) +
    "</code>" +
    target +
    "<p><strong>Suggested fix</strong> &nbsp; " +
    esc(row.fix) +
    "</p>" +
    guide +
    "</div></details>"
  );
}
function content(s, images, i) {
  const review = s.issues.filter((a) => a.level === "review").length;
  const card = (name, n) =>
    "<div><small>" + name + "</small><strong>" + n + "</strong></div>";
  return (
    '<section role="tabpanel" id="panel' +
    i +
    '" aria-labelledby="tab' +
    i +
    '" ' +
    (i ? "hidden" : "") +
    '><div class="metrics">' +
    card("Findings", s.issues.length - review) +
    card("Layout flags", review) +
    card("Rules passed", s.passes) +
    card("Inconclusive", s.incomplete.length) +
    "</div>" +
    '<div class="grid"><aside><div class="bar"><small>Captured state</small><span>' +
    s.width +
    " × " +
    s.height +
    '</span></div><figure class="preview"><img src="data:image/jpeg;base64,' +
    images.shot +
    '" alt="Page at ' +
    s.width +
    ' pixels"></figure>' +
    "<p>" +
    s.controls +
    " visible controls · " +
    s.actions +
    " scripted actions<br>" +
    s.stats.errors +
    " page errors · " +
    s.stats.blocked +
    " blocked requests</p>" +
    "<p>Chromium " +
    esc(s.browser) +
    " · axe-core " +
    esc(s.engine) +
    "</p></aside>" +
    '<article><div class="bar"><h2>Findings</h2><div class="tools"><input type="search" placeholder="Search" aria-label="Search findings"><div class="pick"><button aria-expanded="false">All results ▾</button><div class="pop" hidden><button value="all" aria-pressed="true">All results</button><button value="high" aria-pressed="false">Critical or serious</button><button value="review" aria-pressed="false">Layout review</button></div></div></div></div>' +
    '<div class="list">' +
    s.issues.map((r, j) => issue(r, j, images)).join("") +
    '</div><p class="empty" ' +
    (s.issues.length ? "hidden" : "") +
    ">No findings in this selection.</p>" +
    "<h3>Needs human review</h3><p>Try the main task with a keyboard. Check whether focus stays visible, errors explain how to recover and the result is announced. Repeat with zoom and a screen reader.</p>" +
    (s.incomplete.length
      ? "<p>Inconclusive axe rules</p><code>" +
        esc(s.incomplete.join(" · ")) +
        "</code>"
      : "") +
    "</article></div></section>"
  );
}
module.exports = (
  report,
  images,
) => `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; font-src data:; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${esc(report.title)} — Website UX Audit</title>
<!-- ${fontNotice()} -->
<style>${font(400) + font(700)}
*{box-sizing:border-box}body{margin:0;background:#f8f9f6;color:#132622;font:16px/1.5 Grotesk,Arial,sans-serif}
main{width:min(1220px,93%);margin:auto;padding-bottom:42px}
header,.bar,nav,.brand{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
header{padding:27px 0;border-bottom:1px solid #ccd4cd}.brand{font-size:19px;letter-spacing:-.5px}.symbol{border:3px solid;display:grid;place-items:center;transform:rotate(-38deg);border-radius:70% 10%;width:28px;height:28px}.symbol:after{content:'';display:block;border-radius:50%;background:#00765f;width:12px;height:12px}
small,header time,.severity,aside span{font:600 12px/1.5 ui-monospace,monospace;text-transform:uppercase;letter-spacing:1.1px}
h1,h2,h3,p,figure{margin:0}h1{font-size:clamp(37px,5vw,72px);line-height:1.02;letter-spacing:-.065em;margin:36px 0 22px;overflow-wrap:anywhere}
h2{font-size:27px;letter-spacing:-1px}h3{margin:28px 0 8px}p{color:#425650;margin:12px 0}
nav{justify-content:flex-start;gap:8px}button,select{cursor:pointer;border:1px solid #b8c3bc;border-radius:30px;padding:9px 17px;font:700 15px Grotesk,Arial,sans-serif;background:white;color:inherit;min-height:42px}button[aria-selected=true]{background:#132622;color:white;border-color:#132622}
button:focus-visible,summary:focus-visible,a:focus-visible,select:focus-visible{outline:3px solid #0052dd;outline-offset:2px}
.metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:27px 0 34px}.metrics div{padding:20px 24px;border-radius:18px;background:#e7eee8}.metrics div:first-child{background:#d7f77a}.metrics strong{display:block;font-size:50px;letter-spacing:-3px;line-height:1.2}
.grid{display:grid;grid-template-columns:39fr 61fr;gap:5%;align-items:start}.grid>*{min-width:0}.bar{margin-bottom:12px;min-height:43px}
figure{position:relative}img{width:100%;display:block}.preview{border:1px solid #d6ddd6;border-radius:14px;overflow:hidden;width:fit-content;margin:auto}.preview img{max-height:60vh;object-fit:contain}
figure b{position:absolute;outline:3px solid #ff2e3d;box-shadow:0 0 0 5px #fff9,0 0 0 9999px #17222840}.detail figure{overflow:hidden;max-width:100%;width:fit-content;margin:15px auto}.detail img{max-height:540px;width:auto;max-width:100%}
details{border-top:1px solid #bbc7c1}summary{display:flex;align-items:center;gap:13px;cursor:pointer;padding:20px 0}summary::-webkit-details-marker{display:none}summary strong{font-size:18px;line-height:1.3;letter-spacing:-.3px}.severity{padding:4px 8px;border-radius:6px;font-size:11px;background:#ece5ff;color:#412389}
.critical,.serious{background:#ffdfd8;color:#8a2414}.moderate,.minor{background:#ffeaba;color:#723800}
.expand{margin-left:auto}.expand:after{content:'+';font-size:24px}details[open] .expand:after{content:'−'}
.detail{padding:0 0 22px}code{background:#e8eee9;border-radius:6px;padding:9px;display:block;font:14px/1.55 monospace;overflow-wrap:anywhere}
a{font-weight:bold;color:#005c51}footer{border-top:1px solid #bbc7c1;padding-top:16px;margin-top:30px;color:#41534d}aside p,footer{font-size:14px}aside{position:sticky;top:18px}
@media(max-width:760px){.metrics{grid-template-columns:1fr 1fr;gap:7px}.metrics div{padding:13px}.metrics strong{font-size:35px}.grid{display:block}aside{position:static;margin-bottom:25px}summary{gap:8px}summary strong{font-size:16px}main{width:91%}h1{margin-top:24px}}
@media print{section[hidden],details>*{display:block!important}.grid{display:block}aside{position:static}.metrics{break-inside:avoid}nav,select{display:none}}
${asset("interactions.css")}
</style></head><body><main>
<header><strong class="brand"><i class="symbol"></i>Website UX Audit</strong><time>${esc(report.created.slice(0, 10))} UTC</time></header>
<h1>${esc(report.title)}</h1><nav role="tablist" aria-label="Viewport width">${report.states.map((s, i) => '<button role="tab" aria-selected="' + !i + '" aria-controls="panel' + i + '" id="tab' + i + '">' + (s.width < 600 ? "Mobile" : s.width < 1050 ? "Tablet" : "Desktop") + " · " + s.width + "px</button>").join("")}</nav>
<div class="toolbar"><div class="tools"><button id="export">Export findings</button><button id="clear">Hold to reset filters</button></div><span id="announcement" role="status"></span></div>
${report.states.map((s, i) => content({ ...s, browser: report.browser }, images[i], i)).join("")}
<footer>One captured state per viewport. Counts refer to rule matches on individual elements. Passing and inconclusive totals count rules. Includes selected WCAG A and AA checks plus layout heuristics. Embedded frames and unvisited states are excluded. This report cannot establish accessibility conformance.</footer>
</main><script>
${asset("interactions.js")}
</script></body></html>`;
