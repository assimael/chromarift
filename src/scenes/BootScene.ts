import Phaser from "phaser";
import { buildTextures } from "../utils/Textures";
import { POST_PIPELINES, isWebGL } from "../shaders/pipelines";

/** Génère tous les assets procéduraux et enregistre les shaders. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
  }

  preload(): void {
    this.load.image("iris-body", "assets/sprites/iris.png");
    this.load.image("creature", "assets/sprites/creature.png");
    this.load.image("guardian", "assets/sprites/guardian.png");
    this.load.image("crystal", "assets/sprites/crystal.png");
  }

  create(): void {
    buildTextures(this);

    if (isWebGL(this)) {
      const renderer = this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer;
      for (const [name, Pipeline] of Object.entries(POST_PIPELINES)) {
        if (!renderer.pipelines.postPipelineClasses.has(name)) {
          renderer.pipelines.addPostPipeline(name, Pipeline);
        }
      }
    }

    this.scene.start("MenuScene");
  }
}
