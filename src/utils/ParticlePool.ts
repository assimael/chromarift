import Phaser from "phaser";

/**
 * Petite fabrique d'effets de particules réutilisables.
 * Les émetteurs "one-shot" sont recyclés dans un pool pour éviter les allocations.
 */
export class ParticlePool {
  private readonly scene: Phaser.Scene;
  private readonly pool: Phaser.GameObjects.Particles.ParticleEmitter[] = [];

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  private obtain(): Phaser.GameObjects.Particles.ParticleEmitter {
    const recycled = this.pool.pop();
    if (recycled) return recycled;
    return this.scene.add.particles(0, 0, "spark", {
      lifespan: 600,
      speed: { min: 40, max: 220 },
      scale: { start: 0.9, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
  }

  private release(
    emitter: Phaser.GameObjects.Particles.ParticleEmitter,
    delay: number,
  ): void {
    this.scene.time.delayedCall(delay, () => {
      emitter.stop();
      if (this.pool.length < 12) this.pool.push(emitter);
      else emitter.destroy();
    });
  }

  /** Explosion de couleur (absorption, impact, éclatement). */
  burst(x: number, y: number, color: number, count = 22, power = 220): void {
    const emitter = this.obtain();
    emitter.setDepth(60);
    emitter.setParticleTint(color);
    emitter.setConfig({
      lifespan: 620,
      speed: { min: power * 0.25, max: power },
      scale: { start: 0.95, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      emitting: false,
    });
    emitter.setPosition(x, y);
    emitter.explode(count);
    this.release(emitter, 900);
  }

  /** Onde de choc annulaire. */
  ring(x: number, y: number, color: number, radius = 120): void {
    const circle = this.scene.add.circle(x, y, 8, color, 0.0);
    circle.setStrokeStyle(4, color, 0.9);
    circle.setDepth(60);
    circle.setBlendMode(Phaser.BlendModes.ADD);
    this.scene.tweens.add({
      targets: circle,
      radius,
      alpha: 0,
      duration: 420,
      ease: "Quad.easeOut",
      onUpdate: () => circle.setRadius(circle.radius),
      onComplete: () => circle.destroy(),
    });
  }

  /** Traînée continue attachée à un objet (aura d'Iris, faisceaux). */
  trail(
    target: Phaser.Types.Math.Vector2Like,
    color: number,
  ): Phaser.GameObjects.Particles.ParticleEmitter {
    const emitter = this.scene.add.particles(0, 0, "spark", {
      lifespan: 420,
      speed: { min: 4, max: 40 },
      scale: { start: 0.55, end: 0 },
      alpha: { start: 0.7, end: 0 },
      frequency: 28,
      blendMode: Phaser.BlendModes.ADD,
      follow: target,
    });
    emitter.setParticleTint(color);
    emitter.setDepth(18);
    return emitter;
  }
}
