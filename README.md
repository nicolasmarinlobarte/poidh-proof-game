# PROOF! — pics or it didn't happen

A 90-second, mobile-first poidh arcade. Catch real photo proof in your viewfinder, tap out the AI fakes, and bank 30 pics before the claim window slams shut.

![PROOF! — a poidh arcade](./og.png)

- **Play:** open `index.html`, or serve the folder locally (see below).
- **Bounty:** [poidh #1584 — Make the best poidh mobile game](https://poidh.xyz/base/bounty/1584)
- **License:** MIT. No build step, no dependencies, no external requests.

## The game

You are the last proof photographer on the feed. Polaroids fall past your desk. Most are real. Some are synthetic.

- **White polaroids** are real proof. Drag the viewfinder under one and it is claimed. Each proof pays points and counts toward your 30-pic goal.
- **Red polaroids** are AI fakes: glitch scanlines, chromatic ghosts, no EXIF, impossible details. Tap one anywhere to reject it for points. If your viewfinder catches one, you take a strike.
- **Gold polaroids** are open bounties. Claiming one is worth +2 pics and 400 × your multiplier, and it clears one strike.
- **The claim window is 90 seconds.** Bank 30 pics to claim the bounty. A run ends at 00:00, or immediately at three strikes.

Fakes that fall off the desk are harmless. Letting one into the viewfinder is not. Dropping a real pic breaks your streak but does not cost a strike. Every three correct actions in a row raises the multiplier, up to ×5. A missed real pic or a caught fake resets it.

Your score is paid in **proof points**. The high score and mute preference are saved on your device with `localStorage` (wrapped in `try/catch`, so private mode is fine).

## Controls

| Action | Touch | Mouse / keyboard |
| --- | --- | --- |
| Aim the viewfinder | Drag anywhere on the feed | Move the mouse, or ← / → (A / D) |
| Claim real proof | Let the frame catch it | Same |
| Reject a fake | Tap the red card | Click the red card |
| Pause / resume | Pause button in the footer | `P` or `Esc`, or the footer button |
| Mute | Speaker button in the footer | `M` |
| Start / restart | The button on screen | Focus + Enter/Space |

All menus and buttons are keyboard focusable. The mute toggle and pause state are announced on the buttons themselves.

## Run it locally

No install, no build, no package manager.

```sh
cd 1584-poidh-game
python3 -m http.server 8000
```

Open <http://localhost:8000>. Opening `index.html` directly from disk also works because the game uses no modules or fetches. A local server is closer to how it behaves on the web.

## Deploy on GitHub Pages

This is a plain static site. Commit or upload the folder and point Pages at it. Every site path is relative (`./css/style.css`, `./js/game.js`, `./og.png`), so it works under a project subpath such as `https://you.github.io/repo/`.

One deployment note: Open Graph scrapers generally require an absolute image URL. Once you know the final Pages URL, replace the relative values of `og:image` and `twitter:image` in `index.html` with the full `https://…/og.png` URL. Everything else is already relative.

## Why it is a poidh game

poidh is built on a blunt rule: *pics or it didn't happen*. The game turns that rule into a two-second judgment you make over and over. Real proof is warm, bordered, captioned and stamped. Synthetic proof is technically shiny and fundamentally wrong — scanlines, extra appendages, no EXIF, no source. You are not sorting abstract shapes; you are deciding what counts as evidence and getting paid for the ones that do. The bounty board, the claim window, the strikes and the payout language all come from that same idea.

The visual language is a photo lab contact sheet: black felt, paper polaroids, acid-yellow viewfinder marks, red grease pencil, crop marks, sprocket holes. Display type is the system UI face; scores, captions and labels are system monospace. There are no web fonts, images, trackers or network requests — the art is CSS, canvas, inline SVG and system emoji.

## Tech notes

- Canvas 2D game loop with a cached static background; device pixel ratio capped at 2 for mobile performance.
- Synthesized WebAudio sound effects (shutter, claim, reject, strike, bounty fanfare). No audio files. Audio starts on the first gesture and is muted persistently.
- `prefers-reduced-motion`: removes screen shake, reduces particles, and stops the decorative menu-card drift.
- Responsive from 320 px up, safe-area aware, 44 px minimum controls, no horizontal scroll. Overlay sheets scroll when a short screen needs it.
- Pause is automatic when the page becomes hidden. No mid-run state is saved; the high score is.
- The `og.png` card is generated with Pillow from `tools/make_og.py` (DejaVu fonts only, original vector artwork).

## Files

```
index.html          page, overlays, no-JS message, OG meta tags
css/style.css       visual system, responsive layout, reduced-motion rules
js/game.js          canvas game, scoring, screens, input, audio
og.png              1200×630 social card
LICENSE             MIT
README.md           this file
tools/make_og.py    reproducible OG image generator (not loaded by the site)
```

## License

MIT — see [LICENSE](./LICENSE). Copyright (c) 2026 the project authors.

---

Made for [poidh bounty #1584](https://poidh.xyz/base/bounty/1584). Pics or it didn't happen.
