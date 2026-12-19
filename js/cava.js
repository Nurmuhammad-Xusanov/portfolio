import { audioEngine } from './audio.js';

/**
 * Monochrome OLED CAVA Audio Visualizer
 * Matches ~/.config/cava/nismo-bar.conf (24 bars, stereo center-mirrored)
 * + ~/.config/cava/themes/omarchy (#2a2a2a -> #c6c6c6 vertical gradient)
 * + Visualizer.qml smoothing (fast rise, 0.75 decay).
 */
let cavaRaf = null;
let smoothBars = [];

export function stopCava() {
  if (cavaRaf !== null) {
    cancelAnimationFrame(cavaRaf);
    cavaRaf = null;
  }
}

export function startCava(canvas) {
  stopCava();
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function frame() {
    if (!document.body.contains(canvas)) {
      stopCava();
      return;
    }

    const size = resize();
    if (size && !document.hidden) {
      const { w, h } = size;
      const isWhite = document.documentElement.getAttribute('data-theme') === 'white';
      const bg = isWhite ? '#fcfcfc' : '#040404';
      const dimColor = isWhite ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.16)';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Tight 3px gap on PC, even bar count for symmetric stereo mirroring
      const padX = 12;
      const padY = 6;
      const usableW = w - padX * 2;
      const gap = w > 420 ? 3 : 2;
      const rawCount = Math.max(24, Math.min(48, Math.floor(usableW / 14)));
      const barCount = rawCount % 2 === 0 ? rawCount : rawCount - 1;
      if (smoothBars.length !== barCount) {
        smoothBars = new Array(barCount).fill(0);
      }

      const raw = audioEngine.getBars(barCount);
      const slotW = (usableW + gap) / barCount;
      const barW = Math.max(3, Math.round(slotW - gap));
      const maxH = h - padY * 2;

      // Omarchy Cava vertical gradient (#2a2a2a -> #c6c6c6, or inverted in white theme)
      const grad = ctx.createLinearGradient(0, h - padY, 0, padY);
      if (isWhite) {
        grad.addColorStop(0.0, '#b5b5b5');
        grad.addColorStop(0.4, '#636363');
        grad.addColorStop(0.8, '#2a2a2a');
        grad.addColorStop(1.0, '#0a0a0a');
      } else {
        grad.addColorStop(0.0, '#2a2a2a');
        grad.addColorStop(0.25, '#474747');
        grad.addColorStop(0.5, '#636363');
        grad.addColorStop(0.75, '#8d8d8d');
        grad.addColorStop(0.9, '#aaaaaa');
        grad.addColorStop(1.0, '#e6e6e6');
      }

      for (let i = 0; i < barCount; i++) {
        const target = raw[i];
        // Visualizer.qml smoothing: rise fast, fall smoothly (0.78 decay)
        if (target > smoothBars[i]) {
          smoothBars[i] = target;
        } else {
          smoothBars[i] = smoothBars[i] * 0.78 + target * 0.22;
          if (smoothBars[i] < 0.005) smoothBars[i] = 0;
        }

        const val = smoothBars[i];
        const bh = Math.max(2, Math.round(val * maxH));
        const x = Math.round(padX + i * slotW);
        const y = h - padY - bh;

        if (audioEngine.isPlaying || val > 0.015) {
          ctx.fillStyle = grad;
          ctx.fillRect(x, y, barW, bh);
        } else {
          ctx.fillStyle = dimColor;
          ctx.fillRect(x, h - padY - 2, barW, 2);
        }
      }
    }

    cavaRaf = requestAnimationFrame(frame);
  }

  cavaRaf = requestAnimationFrame(frame);
}
