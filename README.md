# Meme & Subtitle

A fast, zero-watermark, offline-ready web tool for **movie subtitle stitch collages** and **classic top/bottom memes** — runs on iPhone, iPad, Android phones and tablets, and desktop browsers with no login, no uploads, and no ads.

> Live site (pending initial GitHub Pages publication): `https://peterkuo.github.io/meme-caption/`
> Directory: [TaiOne Web Apps](https://peterkuo.github.io/webApps/)

## Features

- **Subtitle Stitch mode** — Stack up to 12 movie screenshots seamlessly. Frame 1 keeps the full scene while subsequent frames crop cleanly to the adjustable subtitle band (`12%`–`45%`) with per-frame vertical crop offset. Leave text empty to preserve original movie subtitles, or type crisp aligned captions.
- **Classic Meme mode** — Top/bottom meme creator with `Overlay`, `White bar`, and `Black bar` layouts, plus `Original`, `1:1`, and `4:5` aspect ratios.
- **One-click Font & Outline Sync** — Switch between `Cinema`, `Impact`, `Clean`, and `Caption box` presets, or tune font family, size, outline thickness, vertical margin, alignment, colors, and uppercase casing for every line at once.
- **Zero watermark & private by design** — Export crisp `PNG` or `JPG` files, copy images directly to the clipboard, or share via the native Web Share sheet. Everything renders locally using Canvas 2D; uploaded images never leave device memory.
- **Memory-safe for iOS Safari** — Automatically downscales imported photos to `1600px` max edge and keeps output canvas area within `12 MP` to avoid mobile browser crashes.
- **Built-in cinematic samples** — Opens immediately with three original procedural cinema scenes (and a classic golden-hour desk scene) so you can test and export in seconds.

## Shortcuts & input

- Drag and drop images onto the preview stage
- Paste screenshots from the clipboard with `Ctrl+V` / `⌘V` (or tap **Paste**)
- Press `?` for Help, `Esc` to close dialogs, and `Ctrl+S` / `⌘S` to download the standalone offline HTML

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/meme-caption/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments, user input, images and actions. Local previews, offline launches and downloaded files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy. Use **? → Check for updates and install** in the installed app to upgrade it. Both modes can use their last complete copy offline.

With the page focused, use `Ctrl+S`, `⌘S`, or **? → Download offline HTML** to save a standalone fixed-version HTML file. The saved file never auto-updates, even online.

For iPhone and iPad, use Safari’s Share menu → **Add to Home Screen**. For Android phones and tablets, open Chrome’s menu → **Install** or **Add to Home screen**.

## Languages

`v001 · Beta` provides full **English** and **Traditional Chinese (`zh-TW`)** UI copy, alongside the 18-language Help/install/update shell and automatic primary-language detection (falling back to English for unsupported languages).

## Version history

Open Help (`?`) and expand **Version history** while online to open or download earlier fixed releases (isolated preferences).

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open `http://127.0.0.1:4173/`. All 18 localized public directory names live in `tools/directory-names.json`.

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md) · [Rights](docs/RIGHTS.md)
