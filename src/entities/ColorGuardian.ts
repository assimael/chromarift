import Phaser from "phaser";
import { COLORS, desaturate, type ColorKey } from "../utils/ColorMath";
import type { ParticlePool } from "../utils/ParticlePool";

/**
 * Gardien de Couleur endormi : mini-boss non violent.
 * Il faut lui rendre sa séquence chromatique dans l'ordre exact,
 * pendant qu'il expulse des éclats de Gris.
 */
export class ColorGuardian extends Phaser.Physics.Arcade.Image {
  readonly sequence: ColorKey[];
  readonly label: string;
  readonly pulses: Phaser.Physics.Arcade.Group;
  private progress = 0;
  private awake = false;
  private nextPulseAt = 0;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    sequence: ColorKey[],
    label: string,
  ) {
    super(scene, x, y, "guardian");
    scene.add.existing(this);
    scene.physics.add.existing(this);
    this.sequence = sequence;
    this.label = label;
    this.setDepth(24);
    this.setTint(COLORS.gray.hex);
    this.setScale(0.7);
    this.setBlendMode(Phaser.BlendModes.NORMAL);

    const body = this.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setImmovable(true);
    body.setCircle(90, 15, 15);

    this.pulses = scene.physics.add.group({ allowGravity: false });

    scene.tweens.add({
      targets: this,
      y: y - 26,
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });
  }

  get isAwake(): boolean {
    return this.awake;
  }

  get expected(): ColorKey | null {
    return this.sequence[this.progress] ?? null;
  }

  get progressRatio(): number {
    return this.progress / this.sequence.length;
  }

  /** Projection reçue : bonne couleur → progression, sinon reset partiel. */
  hit(color: ColorKey, particles: ParticlePool): "correct" | "wrong" | "done" {
    if (this.awake) return "done";
    if (color !== this.expected) {
      particles.burst(this.x, this.y, COLORS.gray.hex, 14, 180);
      this.progress = 0;
      this.setTint(COLORS.gray.hex);
      this.scene.cameras.main.shake(160, 0.006);
      return "wrong";
    }

    this.progress += 1;
    const hex = COLORS[color].hex;
    particles.burst(this.x, this.y, hex, 30, 300);
    particles.ring(this.x, this.y, hex, 220);
    this.setTint(desaturate(hex, 1 - this.progressRatio));

    if (this.progress >= this.sequence.length) {
      this.awake = true;
      this.setTint(COLORS.white.hex);
      particles.ring(this.x, this.y, COLORS.white.hex, 520);
      this.pulses.clear(true, true);
      this.scene.tweens.add({
        targets: this,
        scale: 1.25,
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
      return "done";
    }
    return "correct";
  }

  /** Éclats de Gris expulsés en rythme : ils drainent une couleur d'Iris. */
  tick(time: number, target: Phaser.Math.Vector2): void {
    this.setAngle(this.angle + 0.15);
    if (this.awake || time < this.nextPulseAt) return;
    this.nextPulseAt = time + 2100;

    const pulse = this.pulses.create(this.x, this.y, "beam") as
      Phaser.Physics.Arcade.Image;
    pulse.setTint(COLORS.gray.hex);
    pulse.setScale(1.4);
    pulse.setDepth(23);
    const angle = Phaser.Math.Angle.Between(this.x, this.y, target.x, target.y);
    const body = pulse.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setVelocity(Math.cos(angle) * 210, Math.sin(angle) * 210);
    this.scene.time.delayedCall(4200, () => pulse.destroy());
  }
}
