import Phaser from "phaser";
import { GrayFront } from "../entities/GrayFront";
import type { DesaturatePostFX } from "../shaders/pipelines";
import { audio } from "../utils/AudioEngine";

export interface GrayConfig {
  startX: number;
  speed: number;
  pressure: number;
}

/**
 * L'avancée du Gris : horloge narrative permanente.
 * Elle progresse en temps réel, désature le monde derrière elle
 * (uniforme du shader) et arrache une couleur à Iris quand elle la touche.
 * Émet : "touch" | "safe".
 */
export class GrayContamination extends Phaser.Events.EventEmitter {
  readonly front: GrayFront;
  frontX: number;
  speed: number;

  private readonly worldWidth: number;
  private nextTouchAt = 0;
  private wasInside = false;

  constructor(
    scene: Phaser.Scene,
    config: GrayConfig,
    worldWidth: number,
    worldHeight: number,
  ) {
    super();
    this.frontX = config.startX;
    this.speed = config.speed;
    this.worldWidth = worldWidth;
    this.front = new GrayFront(scene, worldWidth, worldHeight);
  }

  /** 0 → 1 : proportion du domaine déjà avalée. */
  get progress(): number {
    return Phaser.Math.Clamp(this.frontX / this.worldWidth, 0, 1);
  }

  /** Le souffle d'Ambre repousse la frontière. */
  pushBack(pixels: number): void {
    this.frontX -= pixels;
  }

  update(
    deltaMs: number,
    irisX: number,
    time: number,
    irisProtected: boolean,
  ): void {
    this.frontX += (this.speed * deltaMs) / 1000;
    this.front.setX(this.frontX);
    audio.setGrayDecay(this.progress);

    const inside = irisX < this.frontX;
    if (inside && !irisProtected && time >= this.nextTouchAt) {
      this.nextTouchAt = time + 1300;
      this.emit("touch");
    }
    if (inside !== this.wasInside) {
      this.wasInside = inside;
      if (!inside) this.emit("safe");
    }
  }

  /** Reporte la position du front dans l'uniforme du shader (espace écran). */
  applyToShader(
    pipeline: DesaturatePostFX,
    camera: Phaser.Cameras.Scene2D.Camera,
  ): void {
    pipeline.frontX = (this.frontX - camera.scrollX) * camera.zoom;
  }
}
