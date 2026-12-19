/**
 * Monochrome OLED Canvas Telemetry Scope
 * Renders ultra-clean 1px hardware/system signal visualizations at 60fps.
 * Automatically cleans up RAF when unmounted or when tab is hidden.
 */

let activeRaf = null;

export function stopTelemetry() {
  if (activeRaf !== null) {
    cancelAnimationFrame(activeRaf);
    activeRaf = null;
  }
}

export function startTelemetry(canvas, mode = 'ffb') {
  stopTelemetry();
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let t = 0;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w: rect.width, h: rect.height };
  }

  function getColors() {
    const isWhite = document.documentElement.getAttribute('data-theme') === 'white';
    return {
      bg: isWhite ? '#ffffff' : '#000000',
      grid: isWhite ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.06)',
      secondary: isWhite ? 'rgba(0,0,0,0.28)' : 'rgba(255,255,255,0.28)',
      primary: isWhite ? '#0a0a0a' : '#f2f2f2',
      accent: '#1793d1'
    };
  }

  function drawGrid(w, h, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const stepX = 32;
    const stepY = 23;
    for (let x = stepX; x < w; x += stepX) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = stepY; y < h; y += stepY) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
  }

  function frame() {
    if (!document.body.contains(canvas)) {
      stopTelemetry();
      return;
    }

    const size = resize();
    if (size && !document.hidden) {
      const { w, h } = size;
      const c = getColors();
      const mid = h / 2;

      ctx.fillStyle = c.bg;
      ctx.fillRect(0, 0, w, h);
      drawGrid(w, h, c.grid);

      if (mode === 'rf') {
        // 2.4 GHz RF Spectrum Analyzer bars
        const bars = Math.max(24, Math.floor(w / 10));
        const bw = (w - 16) / bars;
        for (let i = 0; i < bars; i++) {
          const norm = i / bars;
          const peak1 = Math.exp(-Math.pow((norm - 0.25) * 9, 2)) * 0.72;
          const peak2 = Math.exp(-Math.pow((norm - 0.62) * 11, 2)) * 0.85;
          const noise = (Math.sin(t * 2.4 + i * 1.7) * 0.5 + 0.5) * 0.22;
          const amp = Math.min(0.92, 0.08 + peak1 + peak2 * (0.7 + 0.3 * Math.sin(t * 1.5)) + noise);
          const bh = amp * (h - 18);
          ctx.fillStyle = amp > 0.68 ? c.primary : c.secondary;
          ctx.fillRect(8 + i * bw, h - 8 - bh, Math.max(2, bw - 3), bh);
        }
      } else if (mode === 'uds' || mode === 'hex') {
        // Digital CAN-Bus / UDS square frame waveform
        ctx.strokeStyle = c.primary;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        const seg = 12;
        const offset = Math.floor(t * 14);
        for (let x = 0; x <= w; x += seg) {
          const idx = Math.floor(x / seg) + offset;
          const bit = ((idx * 2654435761) >>> 28) & 1;
          const y = bit ? mid - 22 : mid + 22;
          if (x === 0) ctx.moveTo(x, y);
          else {
            ctx.lineTo(x, y);
          }
          ctx.lineTo(x + seg, y);
        }
        ctx.stroke();

        // Subtle clock rail below
        ctx.strokeStyle = c.secondary;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < w; x += 12) {
          const y = (Math.floor(x / 12) % 2 === 0) ? h - 14 : h - 8;
          ctx.lineTo(x, y);
          ctx.lineTo(x + 12, y);
        }
        ctx.stroke();
      } else if (mode === 'hypr' || mode === 'net') {
        // 120Hz frame-time / latency sparkline
        ctx.strokeStyle = c.secondary;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(0, mid + 8);
        ctx.lineTo(w, mid + 8);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = c.primary;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        for (let x = 0; x < w; x += 3) {
          const k = x * 0.045 + t * 2.2;
          const spike = Math.pow(Math.max(0, Math.sin(k * 0.7)), 14) * 26;
          const jitter = Math.sin(k * 3.1) * 3 + Math.cos(k * 1.9) * 2;
          const y = mid + 8 - spike + jitter;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      } else {
        // Force-Feedback / OLED dual analog oscilloscope
        ctx.strokeStyle = c.secondary;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const y = mid + Math.sin(x * 0.032 + t * 2.2) * 18 * Math.cos(x * 0.008 - t * 0.7);
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        ctx.strokeStyle = c.primary;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x < w; x += 2) {
          const y =
            mid +
            Math.sin(x * 0.045 - t * 3.1) * 19 +
            Math.sin(x * 0.11 + t * 4.5) * 6;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }

      // Live scan dot on the right edge
      ctx.fillStyle = c.accent;
      ctx.beginPath();
      ctx.arc(w - 10, 10, 2.5, 0, Math.PI * 2);
      ctx.fill();

      t += 0.025;
    }

    activeRaf = requestAnimationFrame(frame);
  }

  activeRaf = requestAnimationFrame(frame);
}
