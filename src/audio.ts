/** The soundtrack is synthesised live, so there are no audio files and no licences. */
export interface Mood { level: 0 | 1 | 2 | 3; cutoff: number; shift: number }

const STEP = 60 / 112 / 4;
const CHORDS = [[53, 60, 63, 68], [49, 56, 60, 65], [56, 60, 63, 67], [51, 58, 62, 65]];
const LEAD = [0, 2, 1, 3, 2, 1, 3, 2];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Soundtrack {
  muted = false;
  private ctx?: AudioContext;
  private out!: GainNode;
  private filter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private mood: Mood = { level: 0, cutoff: 6000, shift: 0 };
  private step = 0;
  private next = 0;
  private timer = 0;

  /** Must be called from a click or key press, or the browser keeps audio silent. */
  start() {
    if (!this.ctx) {
      const c = (this.ctx = new AudioContext());
      this.out = c.createGain();
      this.out.gain.value = this.muted ? 0 : 0.5;
      const squash = c.createDynamicsCompressor();
      this.out.connect(squash).connect(c.destination);
      this.filter = c.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 6000;
      this.filter.connect(this.out);
      this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    void this.ctx.resume();
    clearInterval(this.timer);
    this.step = 0;
    this.next = this.ctx.currentTime + 0.08;
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  stop() {
    clearInterval(this.timer);
    void this.ctx?.suspend();
  }

  pause(hidden: boolean) {
    if (!this.ctx || !this.timer) return;
    if (hidden) void this.ctx.suspend();
    else void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.out.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.03);
  }

  setMood(m: Mood) {
    this.mood = m;
    if (this.ctx) this.filter.frequency.setTargetAtTime(m.cutoff, this.ctx.currentTime, 0.3);
  }

  swoosh() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t);
    f.frequency.exponentialRampToValueAtTime(3800, t + 0.28);
    f.connect(this.out);
    this.hiss(t, 0.32, 0.22, f);
  }

  /** A pop for hearts and emoji. */
  pop() {
    if (this.ctx) this.tone(this.ctx.currentTime, hz(76 + Math.floor(Math.random() * 5) * 2), 'sine', 0.16, 0.12, this.out);
  }

  /** A rising chord for the big reveal. */
  fanfare() {
    if (this.ctx) [65, 68, 72, 77, 80].forEach((m, i) => this.tone(this.ctx!.currentTime + i * 0.07, hz(m), 'sawtooth', 0.12, 0.9, this.out, 2400));
  }

  tick(p: number) {
    if (this.ctx) this.tone(this.ctx.currentTime, hz(72 + Math.round(p * 12)), 'square', 0.03, 0.04, this.out);
  }

  private schedule() {
    const c = this.ctx!;
    // After the tab was throttled, continue from now and skip the missed notes.
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.18) {
      this.play(this.step++, this.next);
      this.next += STEP;
    }
  }

  private play(n: number, t: number) {
    const { level, shift } = this.mood;
    const s = n % 16;
    const chord = CHORDS[Math.floor(n / 16) % 4].map((m) => m + shift);
    if (s === 0) for (const m of chord) this.tone(t, hz(m), 'triangle', 0.075, STEP * 15, this.filter);
    if (level >= 1 && s % 2 === 0) {
      this.tone(t, hz(chord[LEAD[(n / 2) % 8]] + 12), 'triangle', 0.09, 0.22, this.filter);
    }
    if (level >= 1 && [0, 3, 6, 10, 11].includes(s)) {
      this.tone(t, hz(chord[0] - 24 + (s === 11 ? 12 : 0)), 'sawtooth', 0.16, 0.2, this.filter, 420);
    }
    if (level >= 2 && s % 4 === 0) this.kick(t);
    if (level >= 2 && s % 4 === 2) this.hiss(t, 0.05, 0.1, this.high());
    if (level >= 3 && s % 8 === 4) this.hiss(t, 0.14, 0.26, this.filter);
    if (level >= 3 && s % 2 === 1) this.hiss(t, 0.025, 0.045, this.high());
  }

  private high() {
    const f = this.ctx!.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    f.connect(this.out);
    return f;
  }

  private env(t: number, vol: number, len: number, to: AudioNode) {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(to);
    return g;
  }

  private tone(t: number, f: number, type: OscillatorType, vol: number, len: number, to: AudioNode, lowpass?: number) {
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.value = f;
    let dest: AudioNode = this.env(t, vol, len, to);
    if (lowpass) {
      const lp = this.ctx!.createBiquadFilter();
      lp.frequency.value = lowpass;
      lp.connect(dest);
      dest = lp;
    }
    o.connect(dest);
    o.start(t);
    o.stop(t + len + 0.02);
  }

  private kick(t: number) {
    const o = this.ctx!.createOscillator();
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.11);
    o.connect(this.env(t, 0.7, 0.24, this.out));
    o.start(t);
    o.stop(t + 0.26);
  }

  private hiss(t: number, len: number, vol: number, to: AudioNode) {
    const b = this.ctx!.createBufferSource();
    b.buffer = this.noise;
    b.connect(this.env(t, vol, len, to));
    b.start(t, Math.random() * 0.5, len + 0.02);
  }
}
