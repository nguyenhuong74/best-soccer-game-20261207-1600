// Sunset Strikers — sound, synthesized live, no audio files.
//
// Every sound is a small WebAudio sketch: a thump for a kick, a
// two-tone whistle, a rising cheer for a goal. Nothing is loaded, so
// the game stays a handful of static files. Audio starts only after
// the first key or click, as browsers require.

export function createAudio() {
  const audio = {
    ctx: null,

    // Create the context on first use (after a user gesture).
    ensure() {
      if (this.ctx) return true;
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        this.ctx = new AC();
      } catch {
        return false;
      }
      return true;
    },

    // A short sine blip at `freq` Hz, fading out over `seconds`.
    blip(freq, seconds, volume, when = 0) {
      if (!this.ensure()) return;
      const t0 = this.ctx.currentTime + when;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(volume, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    },

    // A low thump: a sine that drops in pitch, for kicks and traps.
    thump() {
      if (!this.ensure()) return;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160, t0);
      osc.frequency.exponentialRampToValueAtTime(55, t0 + 0.12);
      gain.gain.setValueAtTime(0.25, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    },

    // The referee's whistle: two sharp blasts.
    whistle(long = false) {
      this.blip(2350, long ? 0.5 : 0.16, 0.12);
      this.blip(2350, long ? 0.5 : 0.16, 0.12, long ? 0.55 : 0.22);
      if (long) this.blip(2350, 0.5, 0.12, 1.1);
    },

    // A goal: a rising three-note cheer.
    cheer() {
      this.blip(523, 0.18, 0.14);
      this.blip(659, 0.18, 0.14, 0.12);
      this.blip(784, 0.4, 0.18, 0.24);
      this.blip(1046, 0.5, 0.12, 0.4);
    },

    // A soft click for the menus.
    click() {
      this.blip(880, 0.06, 0.08);
    },
  };
  return audio;
}
