import Phaser from "phaser";
import { COLORS, type ColorKey } from "../utils/ColorMath";
import type { ParticlePool } from "../utils/ParticlePool";

/**
 * Créature vidée par le Gris : elle bloque un passage tant qu'on ne lui
 * a pas rendu sa couleur. Cible de puzzle, pas ennemie.
 */
export class GrayCreature extends Phaser.Physics.Arcade.Image {
  readonly accepts: ColorKey;
  readonly label: string;
  private awakened = false;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    accepts: ColorKey,
    label: string,
  ) {
    super(scene, x, y, "creature");
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.accepts = accepts;
    this.label = label;
    this.setDepth(22);
    this.setTint(COLORS.gray.hex);
    this.setScale(0.33);
    this.setOrigin(0.5, 1);
    this.refreshBody();
  }

  get isAwake(): boolean {
    return this.awakened;
  }

  /** Renvoie true si la couleur projetée était la bonne. */
  hit(color: ColorKey, particles: ParticlePool): boolean {
    if (this.awakened) return false;
    if (color !== this.accepts) {
      particles.burst(this.x, this.y - 20, COLORS[color].hex, 8, 120);
      this.scene.tweens.add({
        targets: this,
        x: this.x + 4,
        duration: 60,
        yoyo: true,
        repeat: 2,
      });
      return false;
    }

    this.awakened = true;
    const hex = COLORS[this.accepts].hex;
    particles.burst(this.x, this.y - 22, hex, 34, 260);
    particles.ring(this.x, this.y - 20, hex, 150);
    this.setTint(hex);

    const body = this.body as Phaser.Physics.Arcade.StaticBody;
    body.enable = false;
    this.scene.physics.world.disableBody(body);

    // la créature se liquéfie et s'écoule hors du passage
    this.scene.tweens.add({
      targets: this,
      scaleY: 0.16,
      scaleX: 1.5,
      y: this.y + 6,
      alpha: 0.55,
      duration: 620,
      ease: "Quad.easeOut",
    });
    return true;
  }
}
