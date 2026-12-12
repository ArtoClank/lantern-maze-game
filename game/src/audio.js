// All sound is synthesised with WebAudio — no audio files, no network.
// A soft night-garden pad under the run, and short chimes for every event:
// star, key, gate, oil, portal, wisp sting, hint moth and the exit fanfare.

export class GardenAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.padNodes = null;
  }

  ensureStarted() {
    if (this.ctx) {
      // Browsers may suspend the context until a user gesture; every click
      // and key press routes through here, so resume whenever it is asleep.
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    if (typeof window === 'undefined' || !window.AudioContext) return;
    this.ctx = new window.AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startPad();
  }

  startPad() {
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.035;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    // A slow Am–F–C–G root drift, two detuned triangles per chord.
    const chords = [110, 87.31, 130.81, 98];
    chords.forEach((root, index) => {
      for (const detune of [-4, 4]) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = root * 2;
        osc.detune.value = detune;
        const voice = ctx.createGain();
        voice.gain.value = 0;
        const period = 16;
        const start = ctx.currentTime + index * 4;
        voice.gain.setValueCurveAtTime(
          new Float32Array([0, 0.6, 0.6, 0]), start, 4,
        );
        // Loop the swell with a slow LFO so the pad never stops.
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 1 / period;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = 0.22;
        lfo.connect(lfoGain);
        lfoGain.connect(voice.gain);
        osc.connect(voice);
        voice.connect(filter);
        osc.start();
        lfo.start(start);
      }
    });
    filter.connect(gain);
    gain.connect(this.master);
    this.padNodes = { gain };
  }

  tone(freq, { type = 'sine', seconds = 0.25, volume = 0.18, delay = 0, slideTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  }

  play(event) {
    if (!this.ctx || this.muted) return;
    if (event === 'star') {
      this.tone(1318.5, { seconds: 0.18, volume: 0.14 });
      this.tone(1760, { seconds: 0.28, volume: 0.12, delay: 0.07 });
    } else if (event === 'key') {
      [880, 1108.7, 1318.5].forEach((f, i) => this.tone(f, { type: 'triangle', seconds: 0.3, delay: i * 0.09 }));
    } else if (event === 'gate') {
      this.tone(196, { type: 'sawtooth', seconds: 0.5, volume: 0.07, slideTo: 392 });
      this.tone(587.3, { type: 'triangle', seconds: 0.45, delay: 0.18 });
    } else if (event === 'oil') {
      this.tone(523.3, { type: 'triangle', seconds: 0.22, slideTo: 784 });
    } else if (event === 'portal') {
      this.tone(440, { seconds: 0.45, volume: 0.13, slideTo: 1568 });
      this.tone(1568, { seconds: 0.35, volume: 0.08, delay: 0.3, slideTo: 880 });
    } else if (event === 'wisp') {
      this.tone(740, { type: 'square', seconds: 0.22, volume: 0.07, slideTo: 311 });
    } else if (event === 'hint') {
      [1568, 1318.5, 1760].forEach((f, i) => this.tone(f, { seconds: 0.2, volume: 0.08, delay: i * 0.11 }));
    } else if (event === 'exit') {
      [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) =>
        this.tone(f, { type: 'triangle', seconds: 0.55, volume: 0.16, delay: i * 0.12 }));
    } else if (event === 'click') {
      this.tone(880, { seconds: 0.08, volume: 0.08 });
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
