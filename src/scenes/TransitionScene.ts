import Phaser from "phaser";
import { DOMAINS } from "../world/DomainLoader";
import { StoryManager } from "../narrative/StoryManager";
import { DesaturatePostFX, isWebGL } from "../shaders/pipelines";
import { audio } from "../utils/AudioEngine";

interface TransitionData {
  domain?: string;
  /** Écran de fin (le Gris intégré) ou de mort. */
  outcome?: "ending" | "gameover";
  deadDomain?: string;
}

/** Transition entre domaines : le nom du domaine reprend ses couleurs. */
export class TransitionScene extends Phaser.Scene {
  constructor() {
    super("TransitionScene");
  }

  create(data: TransitionData): void {
    const { width, height } = this.scale;
    this.add.rectangle(0, 0, width, height, 0x07060a).setOrigin(0);
    this.cameras.main.fadeIn(400, 0, 0, 0);

    if (isWebGL(this)) this.cameras.main.setPostPipeline([DesaturatePostFX]);

    if (data.outcome === "ending") {
      this.showLines(StoryManager.endingLines(), "#f6f2ff", () =>
        this.scene.start("MenuScene"),
      );
      return;
    }

    if (data.outcome === "gameover") {
      audio.stopDomain();
      const pipeline = this.getDesaturate();
      if (pipeline) pipeline.globalFade = 1;
      this.showLines(StoryManager.gameOverLines(), "#b9b6c4", () =>
        this.scene.start("GameScene", { domain: data.deadDomain ?? "scarlet" }),
      );
      return;
    }

    const domainId = data.domain ?? "scarlet";
    const domain = DOMAINS[domainId];
    if (!domain) {
      this.scene.start("TransitionScene", { outcome: "ending" });
      return;
    }

    const name = this.add
      .text(width / 2, height / 2 - 30, domain.name, {
        fontFamily: "Georgia, serif",
        fontSize: "72px",
        color: domain.accent,
      })
      .setOrigin(0.5)
      .setShadow(0, 0, domain.accent, 30, true, true);

    const subtitle = this.add
      .text(width / 2, height / 2 + 46, domain.subtitle, {
        fontFamily: "Georgia, serif",
        fontSize: "24px",
        color: "#d8d3e6",
      })
      .setOrigin(0.5)
      .setAlpha(0);

    const pipeline = this.getDesaturate();
    if (pipeline) {
      pipeline.frontX = -600;
      pipeline.globalFade = 1;
      this.tweens.addCounter({
        from: 1,
        to: 0,
        duration: 1800,
        ease: "Cubic.easeOut",
        onUpdate: (tween) => {
          pipeline.globalFade = tween.getValue() ?? 0;
        },
      });
    }

    this.tweens.add({ targets: subtitle, alpha: 1, delay: 700, duration: 900 });
    this.tweens.add({
      targets: name,
      scale: 1.06,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: "Sine.easeInOut",
    });

    this.time.delayedCall(2600, () => {
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.time.delayedCall(420, () =>
        this.scene.start("GameScene", { domain: domainId }),
      );
    });
  }

  private getDesaturate(): DesaturatePostFX | null {
    if (!isWebGL(this)) return null;
    const found = this.cameras.main.getPostPipeline(DesaturatePostFX) as
      | DesaturatePostFX
      | DesaturatePostFX[];
    return Array.isArray(found) ? (found[0] ?? null) : found;
  }

  private showLines(
    lines: string[],
    color: string,
    onDone: () => void,
  ): void {
    const { width, height } = this.scale;
    lines.forEach((line, index) => {
      const text = this.add
        .text(width / 2, height / 2 - 60 + index * 46, line, {
          fontFamily: "Georgia, serif",
          fontSize: "26px",
          color,
          align: "center",
          wordWrap: { width: width - 240 },
        })
        .setOrigin(0.5)
        .setAlpha(0);
      this.tweens.add({
        targets: text,
        alpha: 1,
        delay: 600 + index * 1300,
        duration: 900,
      });
    });

    const total = 2200 + lines.length * 1300;
    const prompt = this.add
      .text(width / 2, height - 90, "ENTRÉE / CLIC pour continuer", {
        fontFamily: "Georgia, serif",
        fontSize: "20px",
        color: "#8f89a3",
      })
      .setOrigin(0.5)
      .setAlpha(0);
    this.tweens.add({ targets: prompt, alpha: 1, delay: total, duration: 600 });

    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      this.cameras.main.fadeOut(360, 0, 0, 0);
      this.time.delayedCall(380, onDone);
    };
    this.time.delayedCall(total + 2600, go);
    this.input.keyboard?.once("keydown-ENTER", go);
    this.input.once("pointerdown", go);
  }
}
