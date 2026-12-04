import { RELEASES } from './data.js';

/**
 * Hybrid Audio Engine:
 * 1) Plays authentic official Apple Music AAC 30s previews when previewUrl exists.
 * 2) Falls back seamlessly to a real-time Web Audio API 129 BPM Analog Tech-House
 *    groove generator for tracks without public preview streams (or offline mode),
 *    so every track in the Vinyl Vault spins with real beat-synced audio & spectrum.
 */
export class VinylAudioEngine {
  constructor() {
    this.currentIdx = RELEASES.findIndex((r) => r.id === 'too-cool');
    if (this.currentIdx < 0) this.currentIdx = 0;

    this.isPlaying = false;
    this.mode = 'preview'; // 'preview' | 'synth'
    this.audio = new Audio();
    this.audio.crossOrigin = 'anonymous';
    this.audio.preload = 'none';

    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.synthTimer = null;
    this.synthStep = 0;
    this.synthStartTime = 0;
    this.synthProgressRaf = null;
    this.rafSpectrum = null;

    this.els = {
      disc: document.getElementById('active-vinyl-disc'),
      arm: document.getElementById('turntable-arm'),
      art: document.getElementById('active-vinyl-art'),
      catalog: document.getElementById('active-release-catalog'),
      title: document.getElementById('active-release-title'),
      credits: document.getElementById('active-release-credits'),
      stream: document.getElementById('active-release-stream'),
      playBtn: document.getElementById('deck-play-btn'),
      statusText: document.getElementById('deck-status-text'),
      audioMode: document.getElementById('deck-audio-mode'),
      progressBar: document.getElementById('deck-progress-bar'),
      progressFill: document.getElementById('deck-progress-fill'),
      timeCur: document.getElementById('deck-time-cur'),
      timeDur: document.getElementById('deck-time-dur'),
      canvas: document.getElementById('spectrum-canvas'),
      catalogWrap: document.getElementById('vault-catalog'),
      miniPlayer: document.getElementById('mini-player'),
      miniArt: document.getElementById('mini-art'),
      miniTitle: document.getElementById('mini-title'),
      miniPlayBtn: document.getElementById('mini-play-btn'),
      miniPrevBtn: document.getElementById('mini-prev-btn'),
      miniNextBtn: document.getElementById('mini-next-btn'),
    };

    this.renderCatalog();
    this.bindEvents();
    this.selectRelease(0, false);
    this.drawIdleSpectrum();
  }

  renderCatalog() {
    if (!this.els.catalogWrap) return;
    this.els.catalogWrap.innerHTML = RELEASES.map(
      (rel, idx) => `
      <div class="release-row" data-release-idx="${idx}" tabindex="0" role="button" aria-label="Select ${rel.title}">
        <div class="release-row__cover">
          <img src="${rel.cover}" alt="${rel.title} cover art" loading="lazy" />
        </div>
        <div>
          <div class="release-row__title">${rel.title}</div>
          <div class="release-row__sub">${rel.label} · ${rel.year}</div>
        </div>
        <div class="release-row__bpm">${rel.bpm} BPM / ${rel.key}</div>
        <button class="release-row__play" type="button" data-row-play="${idx}" aria-label="Play ${rel.title}">
          ▶
        </button>
      </div>`
    ).join('');
  }

  bindEvents() {
    this.els.catalogWrap?.addEventListener('click', (e) => {
      const playBtn = e.target.closest('[data-row-play]');
      if (playBtn) {
        e.stopPropagation();
        const idx = Number(playBtn.dataset.rowPlay);
        if (idx === this.currentIdx && this.isPlaying) {
          this.pause();
        } else {
          this.selectRelease(idx, true);
        }
        return;
      }
      const row = e.target.closest('[data-release-idx]');
      if (row) {
        this.selectRelease(Number(row.dataset.releaseIdx), true);
      }
    });

    this.els.playBtn?.addEventListener('click', () => {
      if (this.isPlaying) this.pause();
      else this.play();
    });

    this.els.miniPlayBtn?.addEventListener('click', () => {
      if (this.isPlaying) this.pause();
      else this.play();
    });

    this.els.miniPrevBtn?.addEventListener('click', () => {
      const prev = (this.currentIdx - 1 + RELEASES.length) % RELEASES.length;
      this.selectRelease(prev, true);
    });

    this.els.miniNextBtn?.addEventListener('click', () => {
      const next = (this.currentIdx + 1) % RELEASES.length;
      this.selectRelease(next, true);
    });

    this.els.progressBar?.addEventListener('click', (e) => {
      if (this.mode !== 'preview' || !this.audio.duration) return;
      const rect = this.els.progressBar.getBoundingClientRect();
      const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      this.audio.currentTime = pct * this.audio.duration;
    });

    this.audio.addEventListener('timeupdate', () => {
      if (this.mode !== 'preview' || !this.audio.duration) return;
      const cur = this.audio.currentTime;
      const dur = this.audio.duration || 30;
      this.updateProgressUI(cur, dur);
    });

    this.audio.addEventListener('ended', () => {
      const next = (this.currentIdx + 1) % RELEASES.length;
      this.selectRelease(next, true);
    });

    this.audio.addEventListener('error', () => {
      // Fallback cleanly to built-in 129 BPM tech-house synth if CDN is blocked/offline
      if (this.isPlaying && this.mode === 'preview') {
        this.startSynthMode();
      }
    });
  }

  selectRelease(idx, autoplay = false) {
    this.stopCurrentAudio();
    this.currentIdx = idx;
    const rel = RELEASES[idx];

    if (this.els.art) this.els.art.src = rel.cover;
    if (this.els.catalog) this.els.catalog.textContent = `${rel.label} // ${rel.year}`;
    if (this.els.title) this.els.title.textContent = rel.title;
    if (this.els.credits) this.els.credits.textContent = `${rel.credits} · ${rel.bpm} BPM`;
    if (this.els.stream) this.els.stream.href = rel.spotify;
    if (this.els.miniArt) this.els.miniArt.src = rel.cover;
    if (this.els.miniTitle) this.els.miniTitle.textContent = rel.title;

    this.updateProgressUI(0, 30);
    this.syncRowHighlight();

    if (autoplay) {
      this.play();
    } else {
      this.updatePlayUI(false);
    }
  }

  ensureAudioCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.78;
      this.analyser.connect(this.ctx.destination);
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  async play() {
    const rel = RELEASES[this.currentIdx];
    this.isPlaying = true;
    this.els.miniPlayer?.removeAttribute('hidden');
    this.updatePlayUI(true);

    if (rel.previewUrl) {
      this.mode = 'preview';
      if (this.els.audioMode) this.els.audioMode.textContent = 'OFFICIAL APPLE PREVIEW';
      if (this.els.statusText) this.els.statusText.textContent = `SPINNING // ${rel.title} (${rel.bpm} BPM)`;
      this.audio.src = rel.previewUrl;
      try {
        await this.audio.play();
        this.startSpectrumLoop();
      } catch {
        this.startSynthMode();
      }
    } else {
      this.startSynthMode();
    }
  }

  startSynthMode() {
    this.audio.pause();
    this.mode = 'synth';
    const rel = RELEASES[this.currentIdx];
    this.ensureAudioCtx();
    if (this.els.audioMode) this.els.audioMode.textContent = `ANALOG SYNTH // ${rel.bpm} BPM`;
    if (this.els.statusText) this.els.statusText.textContent = `SYNTH GROOVE // ${rel.title} (${rel.bpm} BPM)`;

    const stepMs = (60 / rel.bpm / 4) * 1000; // 16th-note pulse
    this.synthStep = 0;
    this.synthStartTime = performance.now();

    clearInterval(this.synthTimer);
    this.triggerGrooveStep(0, rel);
    this.synthTimer = setInterval(() => {
      if (!this.isPlaying) return;
      this.synthStep = (this.synthStep + 1) % 16;
      this.triggerGrooveStep(this.synthStep, rel);
    }, stepMs);

    const tickProgress = () => {
      if (!this.isPlaying || this.mode !== 'synth') return;
      const elapsed = ((performance.now() - this.synthStartTime) / 1000) % 30;
      this.updateProgressUI(elapsed, 30);
      this.synthProgressRaf = requestAnimationFrame(tickProgress);
    };
    this.synthProgressRaf = requestAnimationFrame(tickProgress);
    this.startSpectrumLoop();
  }

  triggerGrooveStep(step, rel) {
    if (!this.ctx || !this.analyser) return;
    const now = this.ctx.currentTime;

    // 4-on-the-floor punchy 909-style house kick
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.25);
    }

    // Off-beat crisp open hi-hat (steps 2, 6, 10, 14) + subtle shaker
    if (step % 4 === 2 || step % 2 === 1) {
      const isOff = step % 4 === 2;
      const len = Math.floor(this.ctx.sampleRate * (isOff ? 0.08 : 0.03));
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.35));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = isOff ? 6800 : 9200;
      const gain = this.ctx.createGain();
      gain.gain.value = isOff ? 0.14 : 0.045;
      noise.connect(hp);
      hp.connect(gain);
      gain.connect(this.analyser);
      noise.start(now);
    }

    // Syncopated minimal tech-house sub-bassline
    const bassPattern = { 2: 1, 3: 0.7, 6: 1, 10: 1.12, 11: 0.75, 14: 1.19 };
    if (bassPattern[step]) {
      const root = rel.synthFreq || 55.0;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(root * bassPattern[step], now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, now);
      filter.frequency.exponentialRampToValueAtTime(95, now + 0.14);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.17);
    }

    // Sparse dub chord stab on beat 4 / 12
    if (step === 6 || step === 14) {
      const osc = this.ctx.createOscillator();
      const bp = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime((rel.synthFreq || 55) * 4, now);
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(720, now);
      bp.Q.value = 3.2;
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
      osc.connect(bp);
      bp.connect(gain);
      gain.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  }

  pause() {
    this.isPlaying = false;
    this.stopCurrentAudio();
    this.updatePlayUI(false);
    if (this.els.statusText) {
      this.els.statusText.textContent = `PAUSED // ${RELEASES[this.currentIdx].title}`;
    }
  }

  stopCurrentAudio() {
    this.audio.pause();
    clearInterval(this.synthTimer);
    cancelAnimationFrame(this.synthProgressRaf);
    cancelAnimationFrame(this.rafSpectrum);
  }

  updatePlayUI(playing) {
    this.els.disc?.classList.toggle('is-spinning', playing);
    this.els.arm?.classList.toggle('is-engaged', playing);
    if (this.els.playBtn) {
      this.els.playBtn.textContent = playing ? '❚❚ PAUSE DECK' : '▶ AUDITION TRACK';
    }
    if (this.els.miniPlayBtn) {
      this.els.miniPlayBtn.textContent = playing ? '❚❚' : '▶';
    }
    this.syncRowHighlight();
    if (!playing) this.drawIdleSpectrum();
  }

  syncRowHighlight() {
    const rows = this.els.catalogWrap?.querySelectorAll('.release-row') || [];
    rows.forEach((row, idx) => {
      const active = idx === this.currentIdx;
      const playing = active && this.isPlaying;
      row.classList.toggle('is-active', active);
      row.classList.toggle('is-playing', playing);
      const btn = row.querySelector('[data-row-play]');
      if (btn) btn.textContent = playing ? '❚❚' : '▶';
    });
  }

  updateProgressUI(cur, dur) {
    const pct = Math.min(100, Math.max(0, (cur / dur) * 100));
    if (this.els.progressFill) this.els.progressFill.style.width = `${pct}%`;
    if (this.els.timeCur) this.els.timeCur.textContent = this.fmt(cur);
    if (this.els.timeDur) this.els.timeDur.textContent = this.fmt(dur);
  }

  fmt(sec) {
    const s = Math.floor(sec || 0);
    return `0:${String(s % 60).padStart(2, '0')}`;
  }

  startSpectrumLoop() {
    const canvas = this.els.canvas;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    const bars = 28;

    const render = () => {
      if (!this.isPlaying) return;
      ctx2d.clearRect(0, 0, canvas.width, canvas.height);

      let values = [];
      if (this.mode === 'synth' && this.analyser && this.freqData) {
        this.analyser.getByteFrequencyData(this.freqData);
        for (let i = 0; i < bars; i++) {
          values.push((this.freqData[i % this.freqData.length] || 18) / 255);
        }
      } else {
        // Beat-locked reactive spectrum when streaming external AAC preview
        const bpm = RELEASES[this.currentIdx]?.bpm || 129;
        const beatPhase = ((performance.now() / 1000) * (bpm / 60)) % 1;
        const kickEnv = Math.exp(-beatPhase * 4.5);
        for (let i = 0; i < bars; i++) {
          const wave = 0.25 + 0.45 * Math.sin(performance.now() * 0.008 + i * 0.65) ** 2;
          const lowBoost = i < 6 ? kickEnv * 0.72 : kickEnv * 0.22;
          values.push(Math.min(1, wave * 0.55 + lowBoost));
        }
      }

      const gap = 4;
      const bw = (canvas.width - (bars - 1) * gap) / bars;
      values.forEach((v, i) => {
        const h = Math.max(4, v * (canvas.height - 6));
        const x = i * (bw + gap);
        const y = canvas.height - h;
        ctx2d.fillStyle = i % 7 === 0 ? '#e8531e' : 'rgba(244, 242, 237, 0.72)';
        ctx2d.fillRect(x, y, bw, h);
      });

      this.rafSpectrum = requestAnimationFrame(render);
    };

    cancelAnimationFrame(this.rafSpectrum);
    this.rafSpectrum = requestAnimationFrame(render);
  }

  drawIdleSpectrum() {
    const canvas = this.els.canvas;
    if (!canvas) return;
    const ctx2d = canvas.getContext('2d');
    ctx2d.clearRect(0, 0, canvas.width, canvas.height);
    const bars = 28;
    const gap = 4;
    const bw = (canvas.width - (bars - 1) * gap) / bars;
    for (let i = 0; i < bars; i++) {
      const h = 4 + ((Math.sin(i * 0.55) + 1) * 4);
      ctx2d.fillStyle = 'rgba(244, 242, 237, 0.22)';
      ctx2d.fillRect(i * (bw + gap), canvas.height - h, bw, h);
    }
  }
}
