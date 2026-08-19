import Phaser from "phaser";
import { COLORS } from "../utils/ColorMath";

export interface IrisInput {
  left: boolean;
  right: boolean;
  jump: boolean;
}

const SPEED = 300;
const JUMP_VELOCITY = -720;
const COYOTE_MS = 110;
const JUMP_BUFFER_MS = 120;

/**
 * IRIS — dernière Tisseuse de Couleurs.
 * Silhouette translucide qui prend la teinte des couleurs qu'elle porte.
 */
export class Iris extends Phaser.Physics.Arcade.Sprite {
  readonly aura: Phaser.GameObjects.Sprite;
  private readonly ring: Phaser.GameObjects.Graphics;
  private lastGroundedAt = 0;
  private jumpQueuedAt = -1;
  private facing = 1;
  private invincibleUntil = 0;
  /** Iris vidée de toute couleur : invisible, mais totalement vulnérable. */
  public grayMode = false;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, "iris-body");
    scene.add.existing(this);
    scene.physics.add.existing(this);

    this.setDepth(30);
    this.setOrigin(0.5);
    this.setScale(0.5);
    this.setBounce(0);
    this.setCollideWorldBounds(true);
    this.body?.setSize(48, 88);
    (this.body as Phaser.Physics.Arcade.Body).setOffset(8, 4);

    this.aura = scene.add
      .sprite(x, y, "aura")
      .setDepth(20)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(0.7)
      .setAlpha(0.55);

    this.ring = scene.add.graphics().setDepth(31);
  }

  get isInvincible(): boolean {
    return this.scene.time.now < this.invincibleUntil;
  }

  grantInvincibility(durationMs: number): void {
    this.invincibleUntil = this.scene.time.now + durationMs;
  }

  teleportTo(x: number, y: number): void {
    this.setPosition(x, y);
    this.setVelocity(0, 0);
  }

  queueJump(): void {
    this.jumpQueuedAt = this.scene.time.now;
  }

  /** Direction du regard (utilisée pour les projections sans souris). */
  get facingSign(): number {
    return this.facing;
  }

  tick(
    delta: number,
    input: IrisInput,
    auraColor: number,
    saturation: number,
  ): void {
    const body = this.body as Phaser.Physics.Arcade.Body;
    const now = this.scene.time.now;

    if (input.left) {
      body.setVelocityX(-SPEED);
      this.facing = -1;
    } else if (input.right) {
      body.setVelocityX(SPEED);
      this.facing = 1;
    } else {
      body.setVelocityX(body.velocity.x * 0.72);
    }

    if (body.blocked.down || body.touching.down) this.lastGroundedAt = now;

    const canJump = now - this.lastGroundedAt < COYOTE_MS;
    const wants = this.jumpQueuedAt >= 0 && now - this.jumpQueuedAt < JUMP_BUFFER_MS;
    if (canJump && wants) {
      body.setVelocityY(JUMP_VELOCITY);
      this.jumpQueuedAt = -1;
      this.lastGroundedAt = -9999;
    }
    // saut à hauteur variable : relâcher coupe l'élan
    if (!input.jump && body.velocity.y < -220) {
      body.setVelocityY(body.velocity.y * 0.82);
    }

    this.setScale(1 + Math.min(0.12, Math.abs(body.velocity.y) / 6000), 1);
    this.setTint(this.grayMode ? COLORS.gray.hex : auraColor);
    this.setAlpha(this.grayMode ? 0.42 : 0.9);
    if (this.isInvincible) this.setTint(COLORS.white.hex);

    const pulse = 0.62 + Math.sin(now / 260) * 0.05 + saturation * 0.5;
    this.aura.setPosition(this.x, this.y);
    this.aura.setTint(auraColor);
    this.aura.setScale(pulse);
    this.aura.setAlpha(this.grayMode ? 0.12 : 0.45 + saturation * 0.4);

    this.drawSaturationRing(saturation, auraColor, delta);
  }

  /** Anneau de saturation : le compte à rebours de la chrono-dégradation. */
  private drawSaturationRing(
    saturation: number,
    color: number,
    _delta: number,
  ): void {
    this.ring.clear();
    if (saturation <= 0.001) return;
    this.ring.lineStyle(3, color, 0.85);
    this.ring.beginPath();
    this.ring.arc(
      this.x,
      this.y,
      34,
      Phaser.Math.DegToRad(-90),
      Phaser.Math.DegToRad(-90 + 360 * Math.min(1, saturation)),
      false,
    );
    this.ring.strokePath();
  }

  override destroy(fromScene?: boolean): void {
    this.aura.destroy();
    this.ring.destroy();
    super.destroy(fromScene);
  }
}
