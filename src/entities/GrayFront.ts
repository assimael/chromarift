import Phaser from "phaser";

/**
 * Représentation visuelle de la frontière du Gris : un mur de désaturation
 * qui grignote le monde, doublé d'un liseré de cendre lumineuse.
 */
export class GrayFront {
  private readonly scene: Phaser.Scene;
  private readonly veil: Phaser.GameObjects.Rectangle;
  private readonly edge: Phaser.GameObjects.Rectangle;
  private readonly ash: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly worldHeight: number;

  constructor(scene: Phaser.Scene, worldWidth: number, worldHeight: number) {
    this.scene = scene;
    this.worldHeight = worldHeight;

    this.veil = scene.add
      .rectangle(0, 0, worldWidth + 4000, worldHeight * 2, 0x0d0c11, 0.34)
      .setOrigin(1, 0.5)
      .setDepth(400);

    this.edge = scene.add
      .rectangle(0, 0, 6, worldHeight * 2, 0xd8d4e2, 0.75)
      .setOrigin(0.5, 0.5)
      .setDepth(401)
      .setBlendMode(Phaser.BlendModes.ADD);

    this.ash = scene.add.particles(0, 0, "spark", {
      lifespan: 1600,
      speedY: { min: -70, max: -20 },
      speedX: { min: -30, max: 30 },
      scale: { start: 0.5, end: 0 },
      alpha: { start: 0.5, end: 0 },
      quantity: 2,
      frequency: 90,
      tint: 0xb9b6c4,
      blendMode: Phaser.BlendModes.ADD,
      emitZone: {
        type: "random",
        source: new Phaser.Geom.Line(0, 0, 0, worldHeight),
        quantity: 1,
      },
    });
    this.ash.setDepth(402);
  }

  setX(x: number): void {
    this.veil.setPosition(x, this.worldHeight / 2);
    this.edge.setPosition(x, this.worldHeight / 2);
    this.edge.setAlpha(0.55 + Math.sin(this.scene.time.now / 180) * 0.2);
    this.ash.setPosition(x, 0);
  }

  destroy(): void {
    this.veil.destroy();
    this.edge.destroy();
    this.ash.destroy();
  }
}
