import Phaser from "phaser";
import { COLORS, blendColors, findMix, type ColorKey } from "../utils/ColorMath";
import { ChromoTimer } from "./ChromoTimer";
import { audio } from "../utils/AudioEngine";

export interface ColorSlot {
  key: ColorKey;
  /** 1 = saturation maximale, 0 = fanée. */
  charge: number;
  /** Les mélanges se dégradent plus vite. */
  mixed: boolean;
}

export const MAX_SLOTS = 3;

/**
 * Stock chromatique d'Iris : absorption, sélection, mélange, dégradation.
 * Émet : "change" | "absorb" | "mix" | "fade" | "drain" | "empty".
 */
export class ColorSystem extends Phaser.Events.EventEmitter {
  readonly timer = new ChromoTimer();
  private slots: ColorSlot[] = [];
  private active = 0;

  get all(): readonly ColorSlot[] {
    return this.slots;
  }

  get activeIndex(): number {
    return this.active;
  }

  get activeSlot(): ColorSlot | null {
    return this.slots[this.active] ?? null;
  }

  get isEmpty(): boolean {
    return this.slots.length === 0;
  }

  /** Couleur composite de l'aura (blanc quand Iris est vide → lumière nue). */
  auraColor(): number {
    if (this.slots.length === 0) return COLORS.white.hex;
    return blendColors(this.slots.map((slot) => COLORS[slot.key].hex));
  }

  /** Saturation moyenne : pilote l'anneau autour d'Iris. */
  saturation(): number {
    if (this.slots.length === 0) return 0;
    const sum = this.slots.reduce((acc, slot) => acc + slot.charge, 0);
    return sum / MAX_SLOTS;
  }

  absorb(key: ColorKey): boolean {
    const existing = this.slots.find((slot) => slot.key === key);
    if (existing) {
      existing.charge = 1;
    } else if (this.slots.length < MAX_SLOTS) {
      this.slots.push({ key, charge: 1, mixed: false });
      this.active = this.slots.length - 1;
    } else {
      // remplace la couleur la plus fanée
      let weakest = 0;
      this.slots.forEach((slot, i) => {
        if (slot.charge < this.slots[weakest].charge) weakest = i;
      });
      this.slots[weakest] = { key, charge: 1, mixed: false };
      this.active = weakest;
    }
    audio.playColor(key);
    this.emit("absorb", key);
    this.emit("change");
    return true;
  }

  select(index: number): void {
    if (index < 0 || index >= this.slots.length) return;
    this.active = index;
    this.emit("change");
  }

  cycle(direction = 1): void {
    if (this.slots.length === 0) return;
    this.active =
      (this.active + direction + this.slots.length) % this.slots.length;
    this.emit("change");
  }

  /** Consomme la couleur active (projection). */
  consumeActive(): ColorSlot | null {
    const slot = this.slots[this.active];
    if (!slot) return null;
    this.slots.splice(this.active, 1);
    this.active = Math.max(0, Math.min(this.active, this.slots.length - 1));
    this.emit("change");
    if (this.slots.length === 0) this.emit("empty");
    return slot;
  }

  /** Mélange TOUTES les couleurs tenues selon la théorie chromatique. */
  mix(): ColorKey | null {
    if (this.slots.length < 2) return null;
    const rule = findMix(this.slots.map((slot) => slot.key));
    if (!rule) return null;
    const charge = Math.min(...this.slots.map((slot) => slot.charge));
    this.slots = [{ key: rule.result, charge, mixed: true }];
    this.active = 0;
    audio.playMix(rule.result);
    this.emit("mix", rule.result, rule.effect, rule.description);
    this.emit("change");
    return rule.result;
  }

  /** Iris se vide volontairement : mode Gris (invisible mais vulnérable). */
  releaseAll(): ColorSlot[] {
    const released = this.slots;
    this.slots = [];
    this.active = 0;
    this.emit("change");
    if (released.length > 0) this.emit("empty");
    return released;
  }

  /** Le Gris arrache une couleur. Renvoie false si Iris était déjà vide. */
  drain(): boolean {
    if (this.slots.length === 0) return false;
    let weakest = 0;
    this.slots.forEach((slot, i) => {
      if (slot.charge < this.slots[weakest].charge) weakest = i;
    });
    const [lost] = this.slots.splice(weakest, 1);
    this.active = Math.max(0, Math.min(this.active, this.slots.length - 1));
    audio.playGrayHit();
    this.emit("drain", lost.key);
    this.emit("change");
    if (this.slots.length === 0) this.emit("empty");
    return true;
  }

  update(deltaMs: number): void {
    if (this.slots.length === 0) return;
    const faded = this.timer.apply(this.slots, deltaMs);
    if (faded.length === 0) return;
    this.slots = this.slots.filter((slot) => slot.charge > 0);
    this.active = Math.max(0, Math.min(this.active, this.slots.length - 1));
    for (const slot of faded) this.emit("fade", slot.key);
    this.emit("change");
    if (this.slots.length === 0) this.emit("empty");
  }
}
