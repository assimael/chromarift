import Phaser from "phaser";
import { COLORS } from "../utils/ColorMath";
import type { ParticlePool } from "../utils/ParticlePool";
import { ProjectionSystem } from "./ProjectionSystem";
import { RefractionPostFX } from "../shaders/pipelines";

/**
 * Prismes & réfraction : chaque prisme dévie un faisceau de 90°
 * dans son sens de rotation. Un clic fait pivoter le prisme.
 * Un faisceau dévié perd son pouvoir de faille (téléportation)
 * mais conserve sa couleur — c'est la clé des serrures chromatiques.
 */
export class RefractionSystem {
  readonly prisms: Phaser.Physics.Arcade.StaticGroup;
  private readonly scene: Phaser.Scene;
  private readonly particles: ParticlePool;
  private readonly useShader: boolean;

  constructor(scene: Phaser.Scene, particles: ParticlePool, useShader: boolean) {
    this.scene = scene;
    this.particles = particles;
    this.prisms = scene.physics.add.staticGroup();
    this.useShader = useShader;
  }

  addPrism(x: number, y: number, spin: 1 | -1): Phaser.Physics.Arcade.Image {
    const prism = this.prisms.create(x, y, "prism") as Phaser.Physics.Arcade.Image;
    prism.setOrigin(0.5, 1);
    prism.setDepth(21);
    prism.setTint(0xdff3ff);
    prism.setData("spin", spin);
    if (this.useShader) prism.setPostPipeline(RefractionPostFX);
    prism.refreshBody();
    this.applyVisual(prism);
    return prism;
  }

  /** Prisme sous le curseur (pour la rotation au clic). */
  prismAt(worldX: number, worldY: number): Phaser.Physics.Arcade.Image | null {
    for (const child of this.prisms.getChildren()) {
      const prism = child as Phaser.Physics.Arcade.Image;
      if (Phaser.Math.Distance.Between(worldX, worldY, prism.x, prism.y - 20) < 42) {
        return prism;
      }
    }
    return null;
  }

  /** Fait pivoter le prisme : inverse le sens de déviation. */
  rotate(prism: Phaser.Physics.Arcade.Image): void {
    const spin = (prism.getData("spin") as number) * -1;
    prism.setData("spin", spin);
    this.applyVisual(prism);
    this.particles.burst(prism.x, prism.y - 20, 0xffffff, 10, 120);
    this.scene.tweens.add({
      targets: prism,
      scaleX: spin > 0 ? 1 : -1,
      duration: 220,
      ease: "Back.easeOut",
    });
  }

  private applyVisual(prism: Phaser.Physics.Arcade.Image): void {
    prism.setScale((prism.getData("spin") as number) > 0 ? 1 : -1, 1);
  }

  /** Dévie un faisceau de 90° dans le sens du prisme. */
  deflect(
    beam: Phaser.Physics.Arcade.Image,
    prism: Phaser.Physics.Arcade.Image,
  ): void {
    const now = this.scene.time.now;
    if (now < (beam.getData("prismCooldown") as number)) return;
    beam.setData("prismCooldown", now + 140);

    const body = beam.body as Phaser.Physics.Arcade.Body;
    const spin = prism.getData("spin") as number;
    const theta = (Math.PI / 2) * spin;
    const vx = body.velocity.x;
    const vy = body.velocity.y;
    body.setVelocity(
      vx * Math.cos(theta) - vy * Math.sin(theta),
      vx * Math.sin(theta) + vy * Math.cos(theta),
    );

    // le faisceau entre dans le cristal : il perd son pouvoir de faille
    beam.setData("bounces", ProjectionSystem.bouncesOf(beam) + 1);
    if (ProjectionSystem.effectOf(beam) === "teleport") {
      beam.setData("effect", "none");
    }
    beam.setPosition(prism.x, prism.y - 22);

    const hex = COLORS[ProjectionSystem.colorOf(beam)].hex;
    this.particles.burst(prism.x, prism.y - 22, hex, 12, 150);
    this.particles.ring(prism.x, prism.y - 22, hex, 70);
  }
}
