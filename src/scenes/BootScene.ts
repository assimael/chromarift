import Phaser from "phaser";
import { buildTextures } from "../utils/Textures";
import { POST_PIPELINES, isWebGL } from "../shaders/pipelines";

/** Génère tous les assets procéduraux et enregistre les shaders. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super("BootScene");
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
