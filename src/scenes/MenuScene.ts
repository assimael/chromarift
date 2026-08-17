import Phaser from "phaser";
import { COLORS, cssColor, type ColorKey } from "../utils/ColorMath";
import { DesaturatePostFX, GlowPostFX, isWebGL } from "../shaders/pipelines";
import { audio } from "../utils/AudioEngine";

const SPECTRUM: ColorKey[] = [
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "indigo",
  "violet",
];

/** Menu vivant : le titre est aspiré par le Gris puis reprend ses couleurs. */
export class MenuScene extends Phaser.Scene {
  private desaturate: DesaturatePostFX | null = null;

  constructor() {
    super("MenuScene");
  }

  create(): void {
    const { width, height } = this.scale;

    this.add
      .rectangle(0, 0, width, height, 0x0a0713)
      .setOrigin(0)
      .setDepth(-10);

    // nébuleuse de couleurs en fond
    for (let i = 0; i < 26; i++) {
      const key = SPECTRUM[i % SPECTRUM.length];
      this.add
        .sprite(
          Phaser.Math.Between(0, width),
          Phaser.Math.Between(0, height),
          "haze",
        )
        .setTint(COLORS[key].hex)
        .setAlpha(Phaser.Math.FloatBetween(0.05, 0.16))
        .setScale(Phaser.Math.FloatBetween(0.6, 2.2))
        .setBlendMode(Phaser.BlendModes.ADD);
    }

    const title = "CHROMARIFT";
    const spacing = 62;
    const startX = width / 2 - ((title.length - 1) * spacing) / 2;
    title.split("").forEach((char, index) => {
      const color = SPECTRUM[index % SPECTRUM.length];
      const letter = this.add
        .text(startX + index * spacing, height * 0.34, char, {
          fontFamily: "Georgia, 'Iowan Old Style', serif",
          fontSize: "82px",
          color: cssColor(COLORS[color].hex),
        })
        .setOrigin(0.5)
        .setShadow(0, 0, cssColor(COLORS[color].hex), 28, true, true);

      this.tweens.add({
        targets: letter,
        y: letter.y - Phaser.Math.Between(8, 20),
        duration: 1600 + index * 90,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut",
      });
    });

    this.add
      .text(width / 2, height * 0.47, "Le Tisserand de Spectres", {
        fontFamily: "Georgia, serif",
        fontSize: "26px",
        color: "#e8e2f5",
      })
      .setOrigin(0.5)
      .setAlpha(0.85);

    this.add
      .text(
        width / 2,
        height * 0.57,
        "« Le monde ne meurt pas dans le noir.\nIl meurt quand toutes les couleurs se mélangent en beige. »",
        {
          fontFamily: "Georgia, serif",
          fontSize: "19px",
          color: "#bdb6cc",
          align: "center",
          lineSpacing: 8,
        },
      )
      .setOrigin(0.5);

    const prompt = this.add
      .text(width / 2, height * 0.72, "ENTRÉE  ou  CLIC  —  tisser la lumière", {
        fontFamily: "Georgia, serif",
        fontSize: "24px",
        color: "#ffffff",
      })
      .setOrigin(0.5);
    this.tweens.add({
      targets: prompt,
      alpha: 0.25,
      duration: 1100,
      yoyo: true,
      repeat: -1,
    });

    this.add
      .text(
        width / 2,
        height * 0.85,
        "← → déplacer    ESPACE sauter    CLIC projeter    E absorber    Q mélanger    R se vider (Gris)    1·2·3 sélectionner    M son",
        {
          fontFamily: "Georgia, serif",
          fontSize: "16px",
          color: "#8f89a3",
          align: "center",
        },
      )
      .setOrigin(0.5);

    if (isWebGL(this)) {
      this.cameras.main.setPostPipeline([DesaturatePostFX, GlowPostFX]);
      const pipelines = this.cameras.main.getPostPipeline(
        DesaturatePostFX,
      ) as DesaturatePostFX | DesaturatePostFX[];
      this.desaturate = Array.isArray(pipelines) ? pipelines[0] : pipelines;
      if (this.desaturate) {
        this.desaturate.frontX = -400;
        this.desaturate.globalFade = 0;
        // le Gris tente d'avaler le menu, la couleur résiste
        this.tweens.addCounter({
          from: 0,
          to: 0.85,
          duration: 4200,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
          onUpdate: (tween) => {
            if (this.desaturate) this.desaturate.globalFade = tween.getValue() ?? 0;
          },
        });
      }
    }

    const start = () => {
      audio.unlock();
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.time.delayedCall(520, () =>
        this.scene.start("TransitionScene", { domain: "scarlet" }),
      );
    };

    this.input.keyboard?.once("keydown-ENTER", start);
    this.input.keyboard?.once("keydown-SPACE", start);
    this.input.once("pointerdown", start);
  }
}
