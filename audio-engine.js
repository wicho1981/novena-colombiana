// Motor de audio real con muestras CC0 (dominio público)
// Fuentes: VSCO 2 Community Edition (Versilian Studios) & maximecb/groovie
// Precarga los clips en Web Audio AudioBuffer para reproducción instantánea y polifónica.

(() => {
  const SAMPLE_MAP = {
    maraca: ["./audio/maraca-1.mp3", "./audio/maraca-2.mp3"],
    pandereta: ["./audio/pandereta-1.mp3", "./audio/pandereta-2.mp3", "./audio/pandereta-shake.mp3"],
    cascabel: ["./audio/cascabel-1.mp3", "./audio/cascabel-2.mp3"],
    guiro: ["./audio/guiro.mp3"],
    chimeLow: ["./audio/chime-low.mp3"],
    chimeTurn: ["./audio/chime-turn.mp3"],
    belltree: ["./audio/belltree.mp3"]
  };

  class NovenaAudioEngine {
    constructor() {
      this.ctx = null;
      this.buffers = new Map();
      this.loadingPromise = null;
      this.rrIndex = {};
      this.enabled = true;
    }

    setEnabled(enabled) {
      this.enabled = Boolean(enabled);
    }

    ensureContext() {
      if (!this.ctx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        this.ctx = new Ctx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    // Desbloquea audio en iOS Safari y precarga todos los samples
    unlockAndPreload() {
      const ctx = this.ensureContext();
      if (!ctx) return Promise.resolve();
      if (!this.loadingPromise) {
        this.loadingPromise = this._loadAll(ctx);
      }
      return this.loadingPromise;
    }

    async _loadAll(ctx) {
      const tasks = [];
      Object.entries(SAMPLE_MAP).forEach(([key, urls]) => {
        this.buffers.set(key, []);
        urls.forEach((url, idx) => {
          tasks.push(
            fetch(url)
              .then((res) => (res.ok ? res.arrayBuffer() : null))
              .then((ab) => (ab ? ctx.decodeAudioData(ab.slice(0)) : null))
              .then((buf) => {
                if (buf) {
                  this.buffers.get(key)[idx] = buf;
                }
              })
              .catch(() => {
                // Si algún sample no carga, se ignora sin romper la app
              })
          );
        });
      });
      await Promise.all(tasks);
    }

    play(name, { volume = 0.9, pitchJitter = 0.025, rate = 1, remote = false } = {}) {
      if (!this.enabled) return false;
      const ctx = this.ensureContext();
      if (!ctx) return false;

      if (!this.loadingPromise) {
        this.unlockAndPreload();
      }

      const pool = (this.buffers.get(name) || []).filter(Boolean);
      if (pool.length === 0) {
        // Fallback ligero HTML5 mientras terminan de decodificarse los buffers
        const urls = SAMPLE_MAP[name];
        if (urls && urls[0]) {
          const el = new Audio(urls[0]);
          el.volume = Math.min(1, remote ? volume * 0.45 : volume);
          el.play().catch(() => {});
          return true;
        }
        return false;
      }

      const prev = this.rrIndex[name] || 0;
      const chosen = pool[prev % pool.length];
      this.rrIndex[name] = (prev + 1) % pool.length;

      const src = ctx.createBufferSource();
      src.buffer = chosen;
      const jitter = pitchJitter > 0 ? 1 + (Math.random() * 2 - 1) * pitchJitter : 1;
      src.playbackRate.value = rate * jitter;

      const gain = ctx.createGain();
      const vol = remote ? volume * 0.42 : volume;
      gain.gain.value = Math.max(0.05, Math.min(1.15, vol * (0.94 + Math.random() * 0.12)));

      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return true;
    }

    playInstrument(inst, remote = false) {
      if (inst === "maraca") return this.play("maraca", { volume: 1.0, pitchJitter: 0.04, remote });
      if (inst === "pandereta") return this.play("pandereta", { volume: 0.92, pitchJitter: 0.03, remote });
      if (inst === "cascabel" || inst === "campana") return this.play("cascabel", { volume: 0.85, pitchJitter: 0.025, remote });
      if (inst === "guiro") return this.play("guiro", { volume: 0.88, pitchJitter: 0.03, remote });
      return false;
    }

    playTurnBell() {
      if (!this.enabled) return;
      this.play("chimeLow", { volume: 0.48, pitchJitter: 0 });
      setTimeout(() => this.play("chimeTurn", { volume: 0.56, pitchJitter: 0 }), 140);
    }

    playBead(idx = 0) {
      if (!this.enabled) return;
      const rates = [0.89, 1.0, 1.12];
      this.play("chimeTurn", { volume: 0.44, pitchJitter: 0, rate: rates[idx % rates.length] });
    }

    playJoinChime() {
      if (!this.enabled) return;
      this.play("chimeTurn", { volume: 0.36, pitchJitter: 0.01, rate: 1.08 });
    }

    playCelebration() {
      if (!this.enabled) return;
      this.play("belltree", { volume: 0.68, pitchJitter: 0 });
      setTimeout(() => this.play("cascabel", { volume: 0.5, pitchJitter: 0.02 }), 320);
    }
  }

  window.novenaAudio = new NovenaAudioEngine();
})();
