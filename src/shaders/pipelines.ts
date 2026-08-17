import Phaser from "phaser";
import desaturateFrag from "./desaturate.frag.glsl?raw";
import glowFrag from "./glow.frag.glsl?raw";
import refractionFrag from "./refraction.frag.glsl?raw";

const PostFXPipeline = Phaser.Renderer.WebGL.Pipelines.PostFXPipeline;

/** Désaturation progressive pilotée par l'avancée du Gris. */
export class DesaturatePostFX extends PostFXPipeline {
  public frontX = 100000;
  public feather = 220;
  public globalFade = 0;

  constructor(game: Phaser.Game) {
    super({ game, fragShader: desaturateFrag, name: "DesaturatePostFX" });
  }

  override onPreRender(): void {
    this.set2f("uResolution", this.renderer.width, this.renderer.height);
    this.set1f("uTime", this.game.loop.time / 1000);
    this.set1f("uFrontX", this.frontX);
    this.set1f("uFeather", this.feather);
    this.set1f("uGlobalFade", this.globalFade);
  }
}

/** Bloom : l'aura de lumière d'Iris et des couleurs saturées. */
export class GlowPostFX extends PostFXPipeline {
  public strength = 1.15;
  public threshold = 0.62;

  constructor(game: Phaser.Game) {
    super({ game, fragShader: glowFrag, name: "GlowPostFX" });
  }

  override onPreRender(): void {
    this.set2f("uResolution", this.renderer.width, this.renderer.height);
    this.set1f("uStrength", this.strength);
    this.set1f("uThreshold", this.threshold);
  }
}

/** Dispersion prismatique appliquée aux cristaux réfracteurs. */
export class RefractionPostFX extends PostFXPipeline {
  public amount = 1;

  constructor(game: Phaser.Game) {
    super({ game, fragShader: refractionFrag, name: "RefractionPostFX" });
  }

  override onPreRender(): void {
    this.set2f("uResolution", this.renderer.width, this.renderer.height);
    this.set1f("uTime", this.game.loop.time / 1000);
    this.set1f("uAmount", this.amount);
  }
}

export const POST_PIPELINES = {
  DesaturatePostFX,
  GlowPostFX,
  RefractionPostFX,
};

/** `?nofx` désactive les shaders : mode de secours pour machines sans GPU. */
const FX_DISABLED =
  typeof window !== "undefined" &&
  new URLSearchParams(window.location.search).has("nofx");

export function isWebGL(scene: Phaser.Scene): boolean {
  return !FX_DISABLED && scene.game.renderer.type === Phaser.WEBGL;
}
