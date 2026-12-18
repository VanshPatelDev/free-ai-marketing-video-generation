# Interaction design and capture

A viewer should be able to identify both the control that changed and the result. The walkthrough explains one path. The report helps reviewers reproduce a finding.

| Interaction | Where to try it | What should happen |
| --- | --- | --- |
| Toggle squash | Round up in Split Check | The thumb stretches and the total rounds up to the next whole dollar. |
| Hold to confirm | Reset report filters | A 750 ms press fills the control. Release early to cancel. Enter offers keyboard confirmation. |
| Magnetic button | Hover over Export findings | The button moves a few pixels. Touch and reduced-motion modes keep the target still. |
| Sliding selection | Choose a guest count or report viewport | One pill moves between the available options. The selected control exposes its state to assistive technology. |
| Skeleton handoff | Open the report | A placeholder gives way to decoded screenshots without an artificial delay. |
| Button progress | Export the filtered findings | Progress reflects rows processed before creating the text file. |
| Menu origin | Choose a severity filter | The menu expands from its trigger corner. Escape closes it and returns focus. |
| Search expansion | Focus the search field | The field widens. Type a rule or selector to filter the list. |
| Velocity tilt | Drag the tip slider | Drag speed affects the receipt angle within a small range. The rendered pointer also leans during travel. |
| Heart response | Save a split | The heart compresses and rebounds. Its pressed state follows local storage. |

## Timing and evidence

1. Validate the input and reject existing output directories. A film uses a single browser context. Each audit viewport uses a fresh one.
2. Sample drag positions and masked browser images together. Native animation capture pauses and samples finite Web Animations. This can affect timing-dependent logic. Prefer a recording for continuous or complex motion.
3. Keep a selected point fixed during zoom. A result spotlight uses the measured bounds of the element. Reduced motion keeps the camera still but cannot remove movement in a source recording.
4. Round each cumulative scene boundary to the nearest frame. The pointer, captions and audio cues share the same clock. FFmpeg encodes raw frames. Inspect the output codec, frame count and dimensions before returning the files.
5. Report available evidence, incomplete rules and small-control warnings separately. Spacing, inline targets and equivalent alternatives all matter.

## Design and technical references

- [Screen Studio animation controls](https://screen.studio/guide/animations) informed the separate camera and pointer treatments. The renderer is independent.
- [Motion spring generator](https://motion.dev/docs/spring) supplies time-sampled curves for the caption, pointer and focus outline.
- [Apple motion guidance](https://developer.apple.com/design/human-interface-guidelines/motion) informed the reduced-motion path.
- [Playwright screenshots](https://playwright.dev/docs/api/class-page#page-screenshot) provide pixels and locator masks.
- [FFmpeg filters](https://ffmpeg.org/ffmpeg-filters.html) handle crops, masks, sampling and scaling.
- [axe-core](https://github.com/dequelabs/axe-core) and [WCAG 2.2 target size](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) inform the audit and its exceptions.
- [Space Grotesk](https://github.com/floriankarsten/space-grotesk) and [IBM Plex Mono](https://github.com/IBM/plex) are supplied by Fontsource under the SIL Open Font License. The offline report embeds the Space Grotesk notice with the font.
