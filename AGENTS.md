# Agent notes

The rings screen is `components/rings`. Touch dragging lives in `ring-field.tsx`. The hit rules are in `lib/touch-drop.ts`. The landing seat is `components/rings/drop-preview.tsx`.

- Movable faces use pointer events and `touch-action: none`, so the page does not scroll while a finger is on a face. The rings card and the fit-to-width wrapper set it too, outside the scaled field: a CSS transform can make a browser ignore `touch-action` on the face itself. A non-passive `touchmove` listener is the backup while a finger is down. Window pointer listeners keep the drag if capture fails or the finger leaves the field.
- The ring under the finger holds 16 field pixels past the midpoint (`RING_HOLD`). Outside parties have a 40px capture (`OUTSIDE_CAPTURE`) and cannot join the inner rings.
- The landing label stays inside the viewport. It sits on the outer side of the seat, and moves to the hub side when that word would leave the screen.
- Hit areas grow toward 44px and stop at 20 field pixels so neighbours stay grabbable. The extra area is an absolutely positioned `::before`, so the layout does not move.
- A tap, or keyboard focus, shows the tooltip. Hover still works for a mouse.
- Arrow keys, Home, and End move a focused face. That is the keyboard path. Someone who set their own ring does not move.
- `prefers-reduced-motion` drops the seat slide and the landing spring. The face still ends on the ring.
- Tests: `e2e/drag-face.spec.ts` is the mouse path. `e2e/touch-drag.spec.ts` is the 390×844 touch path.

Do not add Motion, react-spring, or another animation library. Use CSS and `requestAnimationFrame`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
