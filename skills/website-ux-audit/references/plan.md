# Audit plan

A direct URL uses 1440 × 900 and 390 × 844. A JSON plan can specify one to five viewports with widths 300–2000 and heights 400–1600. Each gets its own browser context. Only the reached state is measured. Use a separate run for other routes or flows.

```json
{
  "url":"http://127.0.0.1:4173/",
  "title":"Split Check",
  "views":[[1280,800],[390,844]],
  "ready":"#total",
  "steps":[{"op":"click","target":"#four","expect":"#four[aria-pressed=true]"}],
  "settle":400,
  "masks":[],
  "evidenceLimit":8
}
```

Steps accept show, click, hover, fill and select. Use unique CSS targets. Only fill and select require a value. An optional expect waits for a visible CSS match. Use at most ten steps. Allow 0–4000 ms to settle. Use 0–24 detail screenshots per viewport. Set masks to CSS selectors that must be present for every screenshot. Passwords, payment autocomplete fields and elements marked data-private or data-sensitive receive automatic masks. This does not find arbitrary sensitive text. Do not use real customer data.

The browser limits requests to GET and HEAD, blocks WebSockets, subframe navigation and service workers, and starts without saved credentials. These limits may alter the page. Third-party static assets can still load. Use a trusted environment.

Axe runs WCAG 2.0 A/AA, 2.1 A/AA and 2.2 AA tagged checks in the main document. Findings count elements. Passes and incomplete checks count rules. Layout checks include horizontal overflow, positive tabindex, missing anchor destinations and small targets. A dimension below 24 CSS px prompts a spacing and exception review. It does not prove failure. Client-side routes and a nearby label can change the result. Consult [WCAG target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) and [axe-core](https://github.com/dequelabs/axe-core).
