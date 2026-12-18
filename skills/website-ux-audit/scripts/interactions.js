// This script is embedded in the offline report. No network or saved state.
const tabs = [...document.querySelectorAll("nav button")],
  nav = document.querySelector("nav");
function align() {
  const b = nav.querySelector("[aria-selected=true]");
  for (const [k, v] of Object.entries({
    x: b.offsetLeft,
    y: b.offsetTop,
    w: b.offsetWidth,
    h: b.offsetHeight,
  }))
    nav.style.setProperty("--" + k, v + "px");
  nav.classList.add("ready");
}
tabs.forEach((b, i) => {
  function select() {
    tabs.forEach((t, j) => {
      t.setAttribute("aria-selected", i === j);
      t.tabIndex = i === j ? 0 : -1;
      document.getElementById(t.getAttribute("aria-controls")).hidden = i !== j;
    });
    align();
  }
  b.onclick = select;
  b.onkeydown = (e) => {
    const next = {
      ArrowLeft: i - 1,
      ArrowRight: i + 1,
      Home: 0,
      End: tabs.length - 1,
    }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const target = tabs[(next + tabs.length) % tabs.length];
    target.focus();
    target.click();
  };
  if (!i) select();
});
new ResizeObserver(align).observe(nav);
document.fonts.ready.then(align);
for (const img of document.images) {
  const box = img.closest("figure");
  box.classList.add("loading");
  img
    .decode()
    .catch(() => {})
    .finally(() => {
      box.classList.replace("loading", "loaded");
    });
}
const reset = document.querySelector("#clear"),
  output = document.querySelector("#export"),
  statusLine = document.querySelector("#announcement");
const filters = [];
for (const article of document.querySelectorAll("article")) {
  const search = article.querySelector("input"),
    toggle = article.querySelector(".pick>button"),
    pop = article.querySelector(".pop");
  let filter = "all";
  function apply() {
    const q = search.value.toLowerCase().trim();
    let shown = 0;
    for (const row of article.querySelectorAll("details")) {
      const l = row.dataset.level;
      const match =
        filter === "all" ||
        (filter === "high"
          ? ["serious", "critical"].includes(l)
          : l === filter);
      row.hidden = !(row.textContent.toLowerCase().includes(q) && match);
      if (!row.hidden) shown++;
    }
    article.querySelector(".empty").hidden = Boolean(shown);
  }
  function close() {
    pop.hidden = true;
    toggle.ariaExpanded = "false";
  }
  toggle.onclick = () => {
    pop.hidden = !pop.hidden;
    toggle.ariaExpanded = String(!pop.hidden);
  };
  article.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !pop.hidden) {
      close();
      toggle.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!toggle.parentElement.contains(e.target)) close();
  });
  function choose(b) {
    filter = b.value;
    for (const other of pop.children) other.ariaPressed = String(b === other);
    toggle.textContent = b.textContent + " ▾";
    close();
    apply();
  }
  for (const item of pop.children)
    item.onclick = () => {
      choose(item);
      toggle.focus();
    };
  search.oninput = apply;
  filters.push(() => {
    search.value = "";
    choose(pop.firstElementChild);
  });
}
let hold,
  complete = false;
function end() {
  cancelAnimationFrame(hold);
  reset.style.removeProperty("--done");
  reset.textContent = "Hold to reset filters";
}
function clearAll() {
  filters.forEach((fn) => fn());
  statusLine.textContent = "Search and filters reset.";
  end();
}
reset.onpointerdown = (e) => {
  if (e.button !== 0) return;
  reset.setPointerCapture(e.pointerId);
  const start = performance.now();
  complete = false;
  function tick(now) {
    const t = Math.min(1, Math.max(0, (now - start) / 750));
    reset.style.setProperty("--done", t * 100 + "%");
    if (t < 1) hold = requestAnimationFrame(tick);
    else {
      complete = true;
      clearAll();
    }
  }
  hold = requestAnimationFrame(tick);
};
reset.onpointerup = reset.onpointercancel = reset.onlostpointercapture = end;
reset.onclick = (e) => {
  if (e.detail === 0) {
    if (confirm("Reset filters on every viewport?")) clearAll();
  } else if (!complete)
    statusLine.textContent = "Hold for 0.75 seconds or press Enter to confirm.";
};
if (
  matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches
) {
  output.onpointermove = (e) => {
    const b = output.getBoundingClientRect();
    output.style.transform =
      "translate(" +
      (e.clientX - b.left - b.width / 2) * 0.06 +
      "px," +
      (e.clientY - b.top - b.height / 2) * 0.14 +
      "px)";
  };
  output.onpointerleave = () => output.style.removeProperty("transform");
}
output.onclick = async () => {
  const panel = document.querySelector("section:not([hidden])");
  const items = [...panel.querySelectorAll("details:not([hidden])")];
  if (!items.length) {
    statusLine.textContent = "No matching findings to export.";
    return;
  }
  output.disabled = true;
  output.textContent = "Preparing…";
  try {
    const lines = [
      document.querySelector("h1").textContent,
      nav.querySelector("[aria-selected=true]").textContent,
    ];
    for (const [index, item] of items.entries()) {
      lines.push(
        "",
        item.querySelector("summary").innerText,
        ...[...item.querySelectorAll("small, p, code")].map(
          (n) => n.textContent,
        ),
      );
      if (index % 25 === 0 || index === items.length - 1) {
        output.style.setProperty(
          "--done",
          ((index + 1) / items.length) * 100 + "%",
        );
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
    }
    const url = URL.createObjectURL(
      new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "ux-findings.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    statusLine.textContent =
      "Prepared " +
      items.length +
      " matching " +
      (items.length === 1 ? "finding." : "findings.");
  } catch {
    statusLine.textContent = "Unable to export. Open the report in a browser.";
  } finally {
    output.disabled = false;
    output.textContent = "Export findings";
    output.style.removeProperty("--done");
  }
};
