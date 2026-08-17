import { COLORS, type ColorKey } from "./ColorMath";

interface Layer {
  gain: GainNode;
  /** Ordre de disparition quand le Gris avance (0 = meurt en premier). */
  fragility: number;
  target: number;
}

/**
 * Bande son entièrement synthétisée (Web Audio) : aucun fichier audio.
 * Chaque domaine a sa tonalité, chaque couleur sa note, et le Gris
 * éteint les instruments un par un au fur et à mesure de son avancée.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private layers: Layer[] = [];
  private stepTimer: number | null = null;
  private step = 0;
  private scale: number[] = [220, 261.63, 293.66, 349.23, 392.0];
  private pulseMs = 460;
  private decay = 0;
  private muted = false;

  get enabled(): boolean {
    return this.ctx !== null && !this.muted;
  }

  /** À appeler depuis un geste utilisateur (clic / touche). */
  unlock(): void {
    if (this.ctx) {
      void this.ctx.resume();
      return;
    }
    const Ctor: typeof AudioContext | undefined =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(
        this.muted ? 0 : 0.32,
        this.ctx.currentTime,
        0.1,
      );
    }
    return this.muted;
  }

  /** Démarre la nappe + séquence d'un domaine. */
  startDomain(tonic: number, mode: "tribal" | "aerial" | "liquid"): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    this.stopDomain();

    this.scale = [1, 1.2, 1.5, 1.8, 2].map((r) => tonic * r);
    this.pulseMs = mode === "tribal" ? 380 : mode === "aerial" ? 520 : 640;

    const pad = this.makeLayer(0.22, 2);
    this.droneChord(pad.gain, tonic);

    this.makeLayer(0.16, 1); // arpèges (joués par le séquenceur)
    this.makeLayer(0.2, 0); // percussions

    this.step = 0;
    this.stepTimer = window.setInterval(() => this.tick(mode), this.pulseMs);
  }

  stopDomain(): void {
    if (this.stepTimer !== null) {
      window.clearInterval(this.stepTimer);
      this.stepTimer = null;
    }
    for (const layer of this.layers) layer.gain.disconnect();
    this.layers = [];
  }

  /** progress 0 → 1 : plus le Gris avance, plus la musique perd d'instruments. */
  setGrayDecay(progress: number): void {
    this.decay = Math.max(0, Math.min(1, progress));
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    for (const layer of this.layers) {
      const threshold = layer.fragility / Math.max(this.layers.length, 1);
      const alive = 1 - Math.min(1, Math.max(0, (this.decay - threshold) * 2.4));
      layer.gain.gain.setTargetAtTime(layer.target * alive, now, 0.4);
    }
  }

  /** Note d'absorption : chaque couleur sonne différemment. */
  playColor(key: ColorKey): void {
    this.blip(COLORS[key].note, key === "gray" ? "sawtooth" : "sine", 0.5);
  }

  playMix(key: ColorKey): void {
    this.blip(COLORS[key].note, "triangle", 0.7);
    window.setTimeout(() => this.blip(COLORS[key].note * 1.5, "sine", 0.5), 90);
  }

  playImpact(): void {
    this.blip(96, "square", 0.35, 0.12);
  }

  playGrayHit(): void {
    this.blip(72, "sawtooth", 0.5, 0.5);
  }

  private makeLayer(target: number, fragility: number): Layer {
    const gain = this.ctx!.createGain();
    gain.gain.value = target;
    gain.connect(this.master!);
    const layer: Layer = { gain, fragility, target };
    this.layers.push(layer);
    return layer;
  }

  private droneChord(out: GainNode, tonic: number): void {
    const ctx = this.ctx!;
    for (const ratio of [0.5, 1, 1.5]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = tonic * ratio;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.08 + Math.random() * 0.12;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 1.6;
      lfo.connect(lfoGain).connect(osc.frequency);
      osc.connect(out);
      osc.start();
      lfo.start();
    }
  }

  private tick(mode: "tribal" | "aerial" | "liquid"): void {
    if (!this.ctx || this.layers.length < 3) return;
    this.step = (this.step + 1) % 8;
    const arp = this.layers[1];
    const perc = this.layers[2];

    const note = this.scale[(this.step * 3) % this.scale.length];
    this.voice(note * (this.step % 4 === 0 ? 2 : 1), "triangle", 0.35, arp.gain);

    if (mode === "tribal" && this.step % 2 === 0) {
      this.voice(70, "square", 0.14, perc.gain);
    } else if (mode !== "tribal" && this.step % 4 === 0) {
      this.voice(110, "sine", 0.3, perc.gain);
    }
  }

  private voice(
    freq: number,
    type: OscillatorType,
    duration: number,
    out: GainNode,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    env.gain.setValueAtTime(0, ctx.currentTime);
    env.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.012);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(env).connect(out);
    osc.start();
    osc.stop(ctx.currentTime + duration + 0.05);
  }

  private blip(
    freq: number,
    type: OscillatorType,
    volume: number,
    duration = 0.28,
  ): void {
    this.unlock();
    if (!this.ctx || !this.master || this.muted) return;
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    gain.connect(this.master);
    this.voice(freq, type, duration, gain);
    window.setTimeout(() => gain.disconnect(), (duration + 0.3) * 1000);
  }
}

export const audio = new AudioEngine();
