/**
 * Hybrid Web Audio API Engine
 * - Plays `./assets/ask_eternity.mp3` through stereo AnalyserNodes (L + R)
 *   matching ~/.config/cava/nismo-bar.conf (channels=stereo, reverse=1, 50Hz-8kHz).
 * - Keeps procedural synth tracks as extra playlists on `next`.
 */

export const TRACKS = [
  { id: 'ask_eternity', name: 'ask_eternity.mp3',   src: './assets/ask_eternity.mp3' },
  { id: 'vantablack',   name: 'vantablack.flac',    bpm: 72, root: 55.0,  scale: [0, 3, 7, 10, 14] },
  { id: 'omarchy',      name: 'omarchy_rain.ogg',   bpm: 84, root: 65.41, scale: [0, 2, 7, 9, 14] },
  { id: 'silicon',      name: 'silicon_pulse.wav',  bpm: 92, root: 49.0,  scale: [0, 3, 7, 11, 14] }
];

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.filter = null;
    this.splitter = null;
    this.analyserL = null;
    this.analyserR = null;
    this.freqL = null;
    this.freqR = null;
    this.audioEl = null;
    this.mediaSrc = null;
    this.mediaGain = null;
    this.isPlaying = false;
    this.trackIndex = 0;
    this.volume = 0.55;
    this.stepTimer = null;
    this.step = 0;
    this.autoSens = 1.6;
    this.listeners = new Set();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach(fn => fn(this.getState()));
  }

  getState() {
    return {
      isPlaying: this.isPlaying,
      track: TRACKS[this.trackIndex],
      trackIndex: this.trackIndex,
      volume: this.volume
    };
  }

  ensureContext() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AudioCtx();

    this.master = this.ctx.createGain();
    this.master.gain.value = 0.0001;

    this.filter = this.ctx.createBiquadFilter();
    this.filter.type = 'lowpass';
    this.filter.frequency.value = 1450;
    this.filter.Q.value = 0.7;

    // Stereo splitter + dual 2048-FFT analysers for true cava stereo mode
    this.splitter = this.ctx.createChannelSplitter(2);
    this.analyserL = this.ctx.createAnalyser();
    this.analyserR = this.ctx.createAnalyser();
    for (const an of [this.analyserL, this.analyserR]) {
      an.fftSize = 2048;
      an.smoothingTimeConstant = 0.65;
      an.minDecibels = -88;
      an.maxDecibels = -18;
    }
    this.freqL = new Uint8Array(this.analyserL.frequencyBinCount);
    this.freqR = new Uint8Array(this.analyserR.frequencyBinCount);

    this.filter.connect(this.master);
    this.master.connect(this.splitter);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);
    this.master.connect(this.ctx.destination);

    this.audioEl = new Audio();
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';
    this.mediaGain = this.ctx.createGain();
    this.mediaGain.gain.value = 1.0;
    this.mediaSrc = this.ctx.createMediaElementSource(this.audioEl);
    this.mediaSrc.connect(this.mediaGain);
    this.mediaGain.connect(this.master);
  }

  start() {
    this.ensureContext();
    if (this.isPlaying) return;

    this.isPlaying = true;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(this.volume, now + 0.35);

    this.playCurrentTrack();
    this.emit();
  }

  playCurrentTrack() {
    clearInterval(this.stepTimer);
    this.stepTimer = null;
    if (this.audioEl) this.audioEl.pause();

    const track = TRACKS[this.trackIndex];
    if (track.src) {
      if (this.audioEl.getAttribute('src') !== track.src) {
        this.audioEl.src = track.src;
      }
      const p = this.audioEl.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {});
      }
    } else {
      this.startSequencer();
    }
  }

  pause() {
    if (!this.isPlaying || !this.ctx) return;
    this.isPlaying = false;
    clearInterval(this.stepTimer);
    this.stepTimer = null;
    if (this.audioEl) this.audioEl.pause();

    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setValueAtTime(Math.max(0.0001, this.master.gain.value), now);
    this.master.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    this.emit();
  }

  toggle() {
    if (this.isPlaying) this.pause();
    else this.start();
  }

  nextTrack() {
    this.trackIndex = (this.trackIndex + 1) % TRACKS.length;
    this.step = 0;
    if (this.isPlaying) this.playCurrentTrack();
    this.emit();
  }

  prevTrack() {
    this.trackIndex = (this.trackIndex - 1 + TRACKS.length) % TRACKS.length;
    this.step = 0;
    if (this.isPlaying) this.playCurrentTrack();
    this.emit();
  }

  setVolume(val) {
    this.volume = Math.max(0.05, Math.min(0.95, val));
    if (this.ctx && this.isPlaying) {
      this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
    this.emit();
  }

  midiRatio(semitones) {
    return Math.pow(2, semitones / 12);
  }

  triggerVoice(freq, duration, gainLevel, type = 'sine', detune = 0) {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainLevel, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(this.filter);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  triggerSoftKick() {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);
    env.gain.setValueAtTime(0.32, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
    osc.connect(env);
    env.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  triggerSoftHat() {
    if (!this.ctx || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.035);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5500;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.055, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.035);
    src.connect(hp);
    hp.connect(env);
    env.connect(this.master);
    src.start(now);
  }

  startSequencer() {
    const track = TRACKS[this.trackIndex];
    const stepMs = (60 / track.bpm / 2) * 1000;
    const tick = () => {
      if (!this.isPlaying) return;
      const s = this.step % 16;
      if (s === 0 || s === 8) {
        const bassShift = s === 8 ? 5 : 0;
        const bassFreq = track.root * this.midiRatio(bassShift);
        this.triggerVoice(bassFreq, 2.2, 0.24, 'triangle', 0);
        this.triggerVoice(bassFreq * 2, 2.1, 0.08, 'sine', 4);
      }
      if (s === 0 || s === 6 || s === 10) this.triggerSoftKick();
      if (s % 2 === 1) this.triggerSoftHat();
      if (s % 2 === 0 || Math.random() > 0.55) {
        const degree = track.scale[(s * 3 + Math.floor(this.step / 16)) % track.scale.length];
        const octave = s % 4 === 0 ? 2 : 4;
        const freq = track.root * octave * this.midiRatio(degree);
        this.triggerVoice(freq, 0.95, 0.09, 'sine', -3);
        this.triggerVoice(freq, 0.85, 0.04, 'triangle', 3);
      }
      this.step++;
    };
    tick();
    this.stepTimer = setInterval(tick, stepMs);
  }

  /**
   * Computes logarithmic octave bands (50Hz - 7500Hz) for one channel,
   * with cava-style sensitivity + gentle treble compensation.
   */
  sampleBands(freqArray, halfCount) {
    const bands = new Array(halfCount).fill(0);
    const sampleRate = this.ctx.sampleRate || 48000;
    const nyquist = sampleRate / 2;
    const binCount = freqArray.length;
    const fMin = 55;
    const fMax = 7500;

    for (let i = 0; i < halfCount; i++) {
      const fLow = fMin * Math.pow(fMax / fMin, i / halfCount);
      const fHigh = fMin * Math.pow(fMax / fMin, (i + 1) / halfCount);
      const bStart = Math.max(1, Math.floor((fLow / nyquist) * binCount));
      const bEnd = Math.min(binCount - 1, Math.max(bStart, Math.ceil((fHigh / nyquist) * binCount)));

      let peak = 0;
      let sum = 0;
      for (let b = bStart; b <= bEnd; b++) {
        const v = freqArray[b];
        if (v > peak) peak = v;
        sum += v;
      }
      const val = (peak * 0.6 + (sum / (bEnd - bStart + 1)) * 0.4) / 255;
      // Gentle psychoacoustic tilt so mids & highs dance cleanly alongside bass
      const eqBoost = 1 + (i / halfCount) * 0.65;
      bands[i] = val * eqBoost;
    }
    return bands;
  }

  /**
   * Mirrors ~/.config/cava/nismo-bar.conf:
   * - channels = stereo, reverse = 1 (center-mirrored bass -> outer highs)
   * - autosens dynamic scaling
   */
  getBars(barCount = 24) {
    const out = new Array(barCount).fill(0);
    if (!this.analyserL || !this.isPlaying) return out;

    this.analyserL.getByteFrequencyData(this.freqL);
    this.analyserR.getByteFrequencyData(this.freqR);

    const half = Math.floor(barCount / 2);
    const leftBands = this.sampleBands(this.freqL, half);
    const rightBands = this.sampleBands(this.freqR, barCount - half);

    // Left half reversed (highs -> bass at center), Right half normal (bass at center -> highs)
    const raw = [];
    for (let i = half - 1; i >= 0; i--) raw.push(leftBands[i]);
    for (let i = 0; i < rightBands.length; i++) raw.push(rightBands[i]);

    // Cava-style autosens: prevent clipping & boost quiet passages
    let frameMax = 0;
    for (let i = 0; i < raw.length; i++) {
      if (raw[i] > frameMax) frameMax = raw[i];
    }
    const scaledMax = frameMax * this.autoSens;
    if (scaledMax > 1.0) {
      this.autoSens = Math.max(0.6, this.autoSens * 0.94);
    } else if (frameMax > 0.04 && scaledMax < 0.72) {
      this.autoSens = Math.min(2.6, this.autoSens * 1.015);
    }

    for (let i = 0; i < barCount; i++) {
      out[i] = Math.min(1, raw[i] * this.autoSens);
    }
    return out;
  }
}

export const audioEngine = new AudioEngine();
