import type { ColorSlot } from "./ColorSystem";

/**
 * Chrono-dégradation : une couleur absorbée s'estompe.
 * Plus la couleur est "pure" (primaire), plus elle tient ; les mélanges
 * sont instables et fondent vite — d'où la tension des puzzles.
 */
export class ChromoTimer {
  /** Multiplicateur de domaine (le Gris accélère la dégradation). */
  public pressure = 1;

  private readonly baseRate: number;

  constructor(baseRate = 0.055) {
    this.baseRate = baseRate;
  }

  rateFor(slot: ColorSlot): number {
    const instability =
      slot.key === "white" ? 3.4 : slot.mixed ? 2.1 : 1;
    return this.baseRate * instability * this.pressure;
  }

  /** Applique la dégradation ; renvoie les slots totalement fanés. */
  apply(slots: ColorSlot[], deltaMs: number): ColorSlot[] {
    const faded: ColorSlot[] = [];
    const dt = deltaMs / 1000;
    for (const slot of slots) {
      slot.charge -= this.rateFor(slot) * dt;
      if (slot.charge <= 0) {
        slot.charge = 0;
        faded.push(slot);
      }
    }
    return faded;
  }

  /** Secondes restantes avant extinction d'un slot. */
  secondsLeft(slot: ColorSlot): number {
    return slot.charge / this.rateFor(slot);
  }
}
