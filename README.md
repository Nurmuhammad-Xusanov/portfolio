# portfolio

My personal site at [nurmuhammad-portfolio.pages.dev](https://nurmuhammad-portfolio.pages.dev), styled after my Arch Linux (Omarchy), Hyprland, and Neovim desktop.

## Stack

- Vanilla HTML, CSS, and ES modules with no build step and no runtime dependencies
- GitHub REST API with `localStorage` caching and an offline fallback
- Web Audio API stereo `AnalyserNode` for the `cava` visualizer and Canvas telemetry views
- Cloudflare Pages Functions in `functions/`

## Local dev

```bash
python3 -m http.server 4173
```
