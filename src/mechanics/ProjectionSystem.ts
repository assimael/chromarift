import Phaser from "phaser";
import { COLORS, EFFECT_OF, type ColorKey, type MixEffect } from "../utils/ColorMath";
import type { ParticlePool } from "../utils/ParticlePool";

const BEAM_SPEED = 720;
const BEAM_LIFESPAN = 2400;

/**
 * Projection de couleur : Iris expulse une couleur stockée sous forme de
 * faisceau. Le faisceau porte l'effet du mélange (faille, souffle,
 * croissance, invincibilité) et peut être dévié par les prismes.
 */
export class ProjectionSystem {
  readonly beams: Phaser.Physics.Arcade.Group;
  private readonly scene: Phaser.Scene;
  private readonly particles: ParticlePool;

  constructor(scene: Phaser.Scene, particles: ParticlePool) {
    this.scene = scene;
    this.particles = particles;
    this.beams = scene.physics.add.group({ allowGravity: false });
  }

  fire(
    x: number,
    y: number,
    angle: number,
    color: ColorKey,
  ): Phaser.Physics.Arcade.Image {
    const hex = COLORS[color].hex;
    const beam = this.beams.create(x, y, "beam") as Phaser.Physics.Arcade.Image;
    beam.setTint(hex);
    beam.setDepth(28);
    beam.setBlendMode(Phaser.BlendModes.ADD);
    beam.setData("color", color);
    beam.setData("effect", EFFECT_OF[color] ?? "none");
    beam.setData("bounces", 0);
    beam.setData("prismCooldown", 0);

    const body = beam.body as Phaser.Physics.Arcade.Body;
    body.setAllowGravity(false);
    body.setCircle(9, 2, 2);
    body.setVelocity(Math.cos(angle) * BEAM_SPEED, Math.sin(angle) * BEAM_SPEED);

    const trail = this.particles.trail(beam, hex);
    beam.setData("trail", trail);

    this.particles.burst(x, y, hex, 8, 140);
    this.scene.time.delayedCall(BEAM_LIFESPAN, () => {
      if (beam.active) this.extinguish(beam, false);
    });
    return beam;
  }

  static colorOf(beam: Phaser.Physics.Arcade.Image): ColorKey {
    return beam.getData("color") as ColorKey;
  }

  static effectOf(beam: Phaser.Physics.Arcade.Image): MixEffect {
    return beam.getData("effect") as MixEffect;
  }

  static bouncesOf(beam: Phaser.Physics.Arcade.Image): number {
    return beam.getData("bounces") as number;
  }

  /** Détruit le faisceau, avec ou sans gerbe d'impact. */
  extinguish(beam: Phaser.Physics.Arcade.Image, impact = true): void {
    if (!beam.active) return;
    const trail = beam.getData("trail") as
      | Phaser.GameObjects.Particles.ParticleEmitter
      | undefined;
    if (trail) {
      trail.stop();
      this.scene.time.delayedCall(500, () => trail.destroy());
    }
    if (impact) {
      const color = ProjectionSystem.colorOf(beam);
      this.particles.burst(beam.x, beam.y, COLORS[color].hex, 14, 190);
    }
    beam.destroy();
  }
}
